import type { Action, DragSample, InvocationCtx, OngoingOverlay } from '@weasel-js/routing';
import { defineAction, resolveParams } from '@weasel-js/routing';
import type { ModSpec } from '@weasel-js/gestures';
import { shapeKindInfo, runBehaviorSettled, inPlane, insertLayer, copiesWithin, scenePaintedPoseOf, finiteFrame } from '@weasel-js/core';
import { SNAP_ROLE_MODS, SNAP_ROLES, poseDescriptorOf } from '@weasel-js/core/engine';
import { cancelInsert, commitInsert } from './commit';
import { carryStart, nextFrame } from './frame';
import type { InsertLiveGesture } from './live';
import { insertParams } from './params';
import { beginInsert, restoreSelection } from './session';
import { insertKind, insertShape } from './shape';
import { insertLanding } from './lands';
import type { NodeId } from '@weasel-js/core';
import type { InsertPoint } from '@weasel-js/core/engine';
import { INSERT_GROUP } from '../../actionGroups';

/** How far, in CSS pixels, a drag travels before it draws a shape: past the wobble of a click, so a
 *  press that drifts a few pixels draws nothing rather than a shape a few pixels wide. */
export const INSERT_DRAG_THRESHOLD_PX = 8;

/** The modifiers an `insert` drag binding lets be held from the press: Alt, which draws from the
 *  center, and the snap roles' keys ({@link SNAP_ROLE_MODS}). */
export const INSERT_DRAG_MODS: ModSpec = { ...SNAP_ROLE_MODS, alt: 'optional' };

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
  eligible: { capability: 'creates-shapes' },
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
      const live = ctx.deps.insertLive;
      if (live) live.gesture = gesture;
      // Where the shape will land decides the copies it will be drawn in.
      const scene = ctx.deps.scene;
      let copiesOf: { parent: NodeId | null; copies: ReturnType<typeof copiesWithin> } | null = null;
      const copiesNow = () => {
        const { parent } = session.place;
        if (!scene) return [];
        if (copiesOf?.parent !== parent) copiesOf = { parent, copies: copiesWithin(scene, parent, scenePaintedPoseOf(scene)) };
        return copiesOf.copies;
      };

      const step = (moveCtx: InvocationCtx): void => {
        const carried = { to: null as InsertPoint | null };
        const next = finiteFrame(frame, moveCtx, () => {
          if (gesture.repositioning) {
            carryStart(session, frame.pointer, moveCtx.world, moveCtx);
            carried.to = { x: moveCtx.world.x, y: moveCtx.world.y };
          }
          return nextFrame(session, readers, frame, moveCtx);
        }, (f) => f.shaped);
        // The carry has moved the start even when the frame is dropped, so the pointer it carried to stands.
        frame = next === frame && carried.to ? { ...frame, pointer: carried.to } : next;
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
          const { bounds, extras, start, ends } = insertShape(
            resolved, frame, frame.points, gesture.userRotation, session.snap.landingAt, session.place.site,
          );
          const copies = copiesNow();
          const lands = scene && insertLanding(
            scene, session.dep, bounds, extras, ends, session.place.parent, poseDescriptorOf(ctx.deps.poseDescriptor),
          );
          return {
            kind: 'insertPreview',
            shape: extras.kind,
            bounds,
            extras,
            ...(lands ? { lands } : {}),
            // Anchor dot at the click point: radial shapes have no vertex
            // there, and in center mode it marks the growth axis.
            anchorPoint: { x: start.x, y: start.y },
            ...(copies.length > 0 ? { copies } : {}),
          };
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          gesture.open = false;
          if (live?.gesture === gesture) live.gesture = null;
          let committed = false;
          try {
            if (reason === 'cancel') cancelInsert(session);
            else {
              // A release past the last move gets a frame of its own, so the shape lands where it let go.
              if (endCtx.drag && (endCtx.world.x !== frame.pointer.x || endCtx.world.y !== frame.pointer.y)) step(endCtx);
              trail = endCtx.drag?.points ?? frame.points;
              try {
                committed = commitInsert(session, frame, trail, gesture.userRotation);
              } finally {
                if (!committed) restoreSelection(session);
              }
            }
          } finally {
            session.snap.close();
            runBehaviorSettled(session.behaviors, session.gestureCtx, committed);
          }
        },
        // A behavior's answer is its own to make once, so only a plain insert replays.
        ...(session.behaviors.length === 0 ? {
          replay(params) {
            commitInsert({ ...session, opts: { ...session.opts, params } }, frame, trail, gesture.userRotation);
          },
        } : {}),
      };
    },
  },
  /** Insert needs no selection; anything but `true` blocks dispatcher-routed inserts. */
  enabled: () => true as const,
}), insertLayer);
