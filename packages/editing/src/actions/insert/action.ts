import type { Action, DragSample, InvocationCtx, OngoingOverlay } from '@weasel-js/routing';
import { defineAction, resolveParams } from '@weasel-js/routing';
import type { ModSpec } from '@weasel-js/gestures';
import { shapeKindInfo, runBehaviorCancel, inPlane, insertLayer, copiesWithin, scenePaintedPoseOf, finiteFrame } from '@weasel-js/core';
import { SNAP_ROLE_MODS, SNAP_ROLES, type CommitSelection } from '@weasel-js/core/engine';
import { cancelQuietly } from '../../cancelQuietly';
import { releaseFrameAt } from '../endRun';
import { closeInsert, commitInsert } from './commit';
import { carriesFrame, nextFrame, restoreFrame } from './frame';
import type { InsertLiveGesture } from './live';
import { insertParams } from './params';
import { beginInsert, frameInputs, sameInputs, viewPlaneOf, type InsertFrame } from './session';
import { insertKind, insertShape } from './shape';
import { landedBounds } from './lands';
import type { NodeId } from '@weasel-js/core';
import { INSERT_GROUP } from '../../actionGroups';

/** How far, in CSS pixels, a drag travels before it draws a shape: past the wobble of a click, so a
 *  press that drifts a few pixels draws nothing rather than a shape a few pixels wide. */
export const INSERT_DRAG_THRESHOLD_PX = 8;

/** The modifiers an `insert` drag binding lets be held from the press: Alt, which draws from the
 *  center, and the snap roles' keys ({@link SNAP_ROLE_MODS}). */
export const INSERT_DRAG_MODS: ModSpec = { ...SNAP_ROLE_MODS, alt: 'optional' };

/** What a frame draws and carries, which must stay finite for it to be accepted. */
const shownBy = (f: InsertFrame): unknown => [f.shaped, f.site, f.rawStart, f.carried, f.offset];

/**
 * Drag-to-insert. The node `kind` is read from `opts.params.kind`.
 *
 * The drag's start and current point snap through the `snap` dep's `point`
 * sessions (never freehand pencil samples). While `snap.constrain` (Shift) is
 * held, a line's end stays on the 15° line through the snapped start nearest
 * the pointer, and lands where that line meets a target. Behaviors from the
 * binding's `opts.behaviors` (`InsertBehavior[]`) run over the two points
 * after that; on release the first answer wins (`null` aborts, `Op[]` commits
 * in place of the insert).
 *
 * The new node has no scene id until commit, so the live preview is the
 * `overlay()` surface with `kind: 'insertPreview'`. A consumer-defined kind
 * previews as the outline of the box it will fill.
 *
 * A polygon's or a star's insert is the last operation once it commits, so a
 * panel can change its sides, or its points and inner radius, by replaying the
 * drag (`insertParams`); a drag that behaviors answered does not replay.
 */
export const insertAction: Action = inPlane(defineAction({
  id: 'insert',
  label: 'Insert',
  group: INSERT_GROUP,
  eligible: { capability: 'shape.create' },
  modifierRoles: SNAP_ROLES,
  requires: ['insert', 'insertLive', 'insertInto', 'canDropInto', 'operands', 'snap', 'scene', 'applyOps', 'view', 'kitSettings', 'poseDescriptor'],
  params: insertParams,
  invoker: {
    timing: 'ongoing',
    dragThresholdPx: INSERT_DRAG_THRESHOLD_PX,
    start(ctx, opts) {
      const begun = beginInsert(ctx, opts);
      if (!begun) return {};
      const { session, readers } = begun;
      let frame = begun.frame;
      const gesture: InsertLiveGesture = { open: true, userRotation: 0, repositioning: false };
      let trail: readonly DragSample[] | null = null;
      // The container the commit landed in, which a replay lands in again rather than picking one live.
      let landed: NodeId | null | undefined;
      let landingConversion: unknown;
      let committedSelection: CommitSelection | undefined;
      const live = ctx.deps.insertLive;
      if (live) live.gesture = gesture;
      const scene = ctx.deps.scene;
      // The press's view, whose `planeOf` maps the plane the insert is drawn in into each layer's.
      const planeLookup = viewPlaneOf(ctx.deps.view);

      // The move the last frame was shaped for, accepted or dropped (one that threw is not), and whether one came
      // since the press.
      let tried: InvocationCtx = ctx;
      let sampled = false;
      let accepted: InvocationCtx | null = null;
      // A move is a transaction: the frame holds everything it changes, and one dropped or thrown leaves the site,
      // the start, the snap, and the landings where the last accepted frame put them.
      const step = (moveCtx: InvocationCtx): void => {
        // Where the pointer came back after a release the page never saw is no point of the drag.
        if (moveCtx.unseenRelease === true) return;
        sampled = true;
        const carrying = carriesFrame(frame, moveCtx, gesture.repositioning);
        let next: InsertFrame;
        try {
          next = finiteFrame(frame, moveCtx, () => nextFrame(session, readers, frame, moveCtx, carrying, gesture.userRotation), shownBy);
        } catch (err) {
          try {
            restoreFrame(session, frame, carrying);
          } catch { /* Preserve the error from shaping the refused frame. */ }
          throw err;
        }
        tried = moveCtx;
        if (next === frame) restoreFrame(session, frame, carrying);
        else accepted = moveCtx;
        frame = next;
      };
      gesture.refresh = () => {
        if (sampled) step(tried);
      };

      return {
        kind: 'insert',
        autoPan: true,
        onMove: step,
        overlay(): OngoingOverlay | null {
          if (!gesture.open) return null;
          // Resolve params on every overlay() so thunked params (polygon
          // sides ticking via ArrowUp mid-drag) reflect in the live preview.
          const resolved = resolveParams(session.opts?.params);
          if (shapeKindInfo(insertKind(resolved))?.insertPreview === false) return null;
          const { bounds, extras, ends } = insertShape(resolved, frame, frame.points, gesture.userRotation, frame.site);
          // Where the shape will land decides the copies it will be drawn in, at the poses painted now.
          const parent = session.place.parent();
          // Each container makes its copies in its own plane, carried here into the one the insert is drawn in.
          const copies = scene ? copiesWithin(scene, parent, scenePaintedPoseOf(scene), planeLookup) : [];
          const { lands } = landedBounds(session, { bounds, extras, ends });
          return {
            kind: 'insertPreview',
            shape: extras.kind,
            bounds,
            extras,
            ...(lands ? { lands } : {}),
            // Anchor dot at the click point: radial shapes have no vertex
            // there, and in center mode it marks the growth axis.
            anchorPoint: { ...ends.start },
            ...(copies.length > 0 ? { copies } : {}),
          };
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          gesture.open = false;
          if (live?.gesture === gesture) live.gesture = null;
          let committed = false;
          // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
          let told = false;
          try {
            if (reason === 'commit') {
              // A frame is shaped again when what it was shaped with changed since, the container, the turn, or the
              // params, even with the pointer still: the end snaps in the container it commits into.
              const stale = !sameInputs(frame.inputs, frameInputs(session, gesture.userRotation));
              const last = releaseFrameAt({ press: ctx, tried: sampled ? tried : null, accepted }, endCtx)
                ?? (stale ? (endCtx.drag ? endCtx : tried) : null);
              if (last) step(last);
              trail = endCtx.drag?.points ?? frame.points;
              const parent = scene ? session.place.parent() : undefined;
              committed = commitInsert(session, frame, trail, gesture.userRotation, {
                told: () => { told = true; },
                replayLanding: { kind: 'record', record: (value) => { landingConversion = value; } },
                recordSelection: (selection) => { committedSelection = selection; },
              });
              if (committed) landed = parent;
            } else {
              told = true;
              runBehaviorCancel(session.behaviors, session.gestureCtx);
            }
          } catch (err) {
            // A release that threw before the behaviors heard of it cancels them, so their timers end with the gesture.
            if (!told) cancelQuietly(session.behaviors, session.gestureCtx);
            throw err;
          } finally {
            closeInsert(session, committed);
          }
        },
        // A behavior's answer is its own to make once, so only a plain insert replays.
        ...(session.behaviors.length === 0 ? {
          replay(params) {
            // A dep that declines the new params committed nothing, so the keeper brings the original back.
            const again = { ...session, opts: { ...session.opts, params } };
            return commitInsert(again, frame, trail, gesture.userRotation, {
              ...(landed === undefined ? {} : { parent: landed }),
              replay: { selection: committedSelection },
              ...(landingConversion !== undefined ? { replayLanding: { kind: 'pinned', value: landingConversion } } : {}),
            }) ? undefined : false;
          },
        } : {}),
      };
    },
  },
  /** Insert needs no selection; anything but `true` blocks dispatcher-routed inserts. */
  enabled: () => true as const,
}), insertLayer);
