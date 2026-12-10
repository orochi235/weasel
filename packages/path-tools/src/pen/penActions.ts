/** The actions the pen tool owns: place an anchor, drag out a handle, finish, and discard. */
import { snapMods, type ModifierState, type PointSnap } from '@weasel-js/core';
import type { KitSettingsStore } from '@weasel-js/react';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import type { Action, ActionDeps, InvocationCtx } from '@weasel-js/routing';
import type { PathAnchorHit } from '@weasel-js/geom';
import { commitPen, type PenCommitSettings } from './penCommit';
import { pickUpEndpoint } from './penContinuation';
import { PEN_HANDLE_ROLES, pullHandle } from './penHandle';
import { commitJoin, joinable } from './penJoin';
import { penOptionValues } from './penOptions';
import { penReachOf } from './penPreviewLayer';
import { anchorCount, resetScratch, startSubpath } from './penScratch';
import { placeAt, withinCloseRadius, type PenPlacement } from './penTargets';
import type { PenTrail } from './penTrail';
import type { PenDraftAnchor, PenScratch, PenSubpath } from './usePenTool';

/** The tool's options as they stand when an action runs. */
export interface PenSettings extends PenCommitSettings {
  closeHitRadius?: number;
  kitSettings?: KitSettingsStore;
}

/** What the pen's actions share, fixed for the tool's life. */
export interface PenActionEnv {
  /** The tool's one scratch, changed in place. */
  scratch: PenScratch;
  snaps: PointSnap;
  trail: PenTrail;
  settings: () => PenSettings;
  repaint: () => void;
}

const NO_KEYS: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };

/** The pen's actions, registered by `useToolActions` from inside the
 *  ActionsProvider — see `ToolDef.actions`. */
export function createPenActions(env: PenActionEnv): Action[] {
  return [
    createPlaceAnchorAction(env),
    createFinishOpenAction(env),
    createDragHandleAction(env),
    createFinishAction(env),
    createCancelAction(env),
  ];
}

const closePxOf = (env: PenActionEnv): number => penReachOf(env.settings()).close;

function placementFor(env: PenActionEnv, deps: ActionDeps, x: number, y: number, mods: ModifierState): PenPlacement {
  const { scratch, snaps } = env;
  return placeAt(scratch, deps, x, y, closePxOf(env),
    (p) => snaps.place(deps.snap, p, snapMods({ modifiers: mods }), scratch.current?.anchors.at(-1)).point);
}

/** Close the current subpath. With `autoCommitOnClose` off it stays in
 *  scratch for compound-path builds. */
function closeCurrent(env: PenActionEnv, deps: ActionDeps): void {
  const { scratch } = env;
  scratch.current!.closed = true;
  scratch.finishedSubpaths.push(scratch.current!);
  scratch.current = null;
  scratch.closeHintActive = false;
  if (penOptionValues(env.settings().toolOptions, deps).autoCommitOnClose) { commitPen(scratch, deps, env.settings()); scratch.justClosed = true; }
}

function createPlaceAnchorAction(env: PenActionEnv): Action {
  const { scratch, trail } = env;
  return defineAction({
    id: 'pen.placeAnchor',
    label: 'Pen — place anchor',
    eligible: { capability: 'creates-paths' },
    requires: ['view', 'rootView', 'pointer', 'areaSelect', 'editAnchors', 'scene', 'applyOps', 'insert', 'operands', 'snap', 'toolOptionValues'],
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const press = p?.press;
        if (!press) return;
        // The press point, not the release: a click may drift up to the
        // drag threshold.
        if (pickUpEndpoint(scratch, deps, press.x, press.y, closePxOf(env))) {
          recordPress(scratch, 'pickedUp');
          trail.update(deps);
          return;
        }
        const { x: wx, y: wy, hit, closes } = placementFor(env, deps, press.x, press.y, p.mods ?? NO_KEYS);

        if (closes) {
          closeCurrent(env, deps);
          recordPress(scratch, 'closed');
          trail.update(deps);
          return;
        }

        const join = joinable(scratch, deps, hit);
        scratch.current ??= startSubpath(scratch);
        scratch.current.anchors.push({ x: wx, y: wy });
        const joined = join && commitJoin(scratch, deps, hit, env.settings());
        if (joined) scratch.justClosed = true;
        recordPress(scratch, joined ? 'joined' : 'appended');
        trail.update(deps);
      },
    },
  });
}

function createFinishOpenAction(env: PenActionEnv): Action {
  const { scratch, trail, settings } = env;
  return defineAction({
    id: 'pen.finishOpen',
    label: 'Pen — finish open path',
    eligible: { capability: 'creates-paths' },
    requires: ['view', 'editAnchors', 'insert', 'operands', 'toolOptionValues'],
    // Needs a path, or a double click's own lone anchor, to take back. Declining lets a
    // ⌘-click with fewer than two anchors reach the plain-click binding.
    enabled: () => (anchorCount(scratch) >= 2 || scratch.current?.followsClose ? true : ActionDisabledReason.NotApplicable),
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        if (!p?.viaDoubleClick && anchorCount(scratch) < 2) return 'pass';

        // A double click arrives AFTER both of its clicks, so its second click has
        // already acted: take that back first.
        if (p?.viaDoubleClick && scratch.lastPress === 'pickedUp') {
          // The first click finished a path and the second picked up an end, perhaps that path's own.
          resetScratch(scratch);
          trail.refresh();
          return undefined;
        }
        if (p?.viaDoubleClick && scratch.lastPress === 'appended' && scratch.current) {
          takeBackDoubleClick(scratch, scratch.current, deps, closePxOf(env));
          if (scratch.current.anchors.length === 0) scratch.current = null;
        }

        commitPen(scratch, deps, settings());
        trail.refresh();
        return undefined;
      },
    },
  });
}

function recordPress(s: PenScratch, what: NonNullable<PenScratch['lastPress']>): void {
  s.pressBefore = s.lastPress;
  s.lastPress = what;
}

/** Drop the anchor a double click's second click appended, and the one its
 *  first click appended too when that landed on the anchor already last. */
function takeBackDoubleClick(s: PenScratch, sub: PenSubpath, deps: ActionDeps, closePx: number): void {
  const { anchors } = sub;
  anchors.pop();
  if (s.pressBefore !== 'appended') return;
  const [before, last] = anchors.slice(-2);
  if (before && last && withinCloseRadius(deps, before.x, before.y, last.x, last.y, closePx)) anchors.pop();
}

function createDragHandleAction(env: PenActionEnv): Action {
  const { scratch, trail, repaint } = env;
  return {
    id: 'pen.dragHandle',
    label: 'Pen — drag out a bezier handle',
    eligible: { capability: 'creates-paths' },
    modifierRoles: PEN_HANDLE_ROLES,
    requires: ['view', 'rootView', 'pointer', 'areaSelect', 'editAnchors', 'scene', 'applyOps', 'insert', 'operands', 'snap', 'toolOptionValues'],
    invoker: {
      timing: 'ongoing' as const,
      start: (ctx: InvocationCtx) => {
        // `drag.start` is the pointerdown position, so the anchor lands
        // where the user pressed rather than where the drag threshold
        // happened to be crossed.
        const origin = ctx.drag?.start ?? ctx.world;
        // Dragging from an open path's end picks the path up and pulls
        // that end's own handle rather than placing a new anchor on it.
        const pickedUp = pickUpEndpoint(scratch, ctx.deps, origin.x, origin.y, closePxOf(env));
        // Dragging on another open path's endpoint joins onto it once
        // the handle is set.
        let joinHit: PathAnchorHit | null = null;
        // Dragging on the first anchor closes onto it, pulling its handles;
        // cancel puts them back.
        let closing: Pick<PenDraftAnchor, 'inHandle' | 'outHandle' | 'altBroken'> | null = null;
        if (!pickedUp) {
          const { x: ax, y: ay, hit, closes } = placementFor(env, ctx.deps, origin.x, origin.y, ctx.modifiers);
          if (closes) {
            const { inHandle, outHandle, altBroken } = scratch.current!.anchors[0];
            closing = { inHandle, outHandle, altBroken };
          } else {
            if (joinable(scratch, ctx.deps, hit)) joinHit = hit;
            scratch.current ??= startSubpath(scratch);
            scratch.current.anchors.push({ x: ax, y: ay });
          }
        }
        scratch.draggingHandleAt = closing ? 0 : scratch.current!.anchors.length - 1;
        scratch.closingDrag = closing !== null;
        // Before the handle snaps: this ends the rubber band's snap session, which clears the shared marks.
        trail.update(ctx.deps);
        // A picked-up endpoint's in-handle belongs to the existing
        // segment into it, which the pen does not reshape.
        const handle = pullHandle(scratch, ctx, !pickedUp);
        handle.to(ctx);

        return {
          onMove: (moveCtx: InvocationCtx) => {
            handle.to(moveCtx);
            repaint();
          },
          onEnd: (endCtx: InvocationCtx, reason: 'commit' | 'cancel') => {
            scratch.closingDrag = false;
            try {
              if (reason === 'cancel') {
                // `start` appended the anchor (or picked a path up); a
                // cancel has to take it back out.
                if (pickedUp) {
                  resetScratch(scratch);
                } else if (closing && scratch.current) {
                  Object.assign(scratch.current.anchors[0], closing);
                } else if (scratch.current && scratch.draggingHandleAt === scratch.current.anchors.length - 1) {
                  scratch.current.anchors.pop();
                  if (scratch.current.anchors.length === 0) scratch.current = null;
                }
                scratch.draggingHandleAt = null;
                return;
              }
              handle.to(endCtx);
              scratch.draggingHandleAt = null;
              if (closing && scratch.current) closeCurrent(env, ctx.deps);
              else if (joinHit && scratch.current) commitJoin(scratch, ctx.deps, joinHit, env.settings());
            } finally {
              handle.end();
              trail.refresh();
            }
          },
        };
      },
    },
  };
}

function createFinishAction({ scratch, trail, settings }: PenActionEnv): Action {
  return {
    id: 'pen.finish',
    label: 'Pen — finish path',
    eligible: { capability: 'creates-paths' },
    requires: ['editAnchors', 'insert', 'operands', 'toolOptionValues'],
    enabled: () => (anchorCount(scratch) > 0 ? true : ActionDisabledReason.NotApplicable),
    invoker: {
      timing: 'immediate' as const,
      run: (deps) => {
        commitPen(scratch, deps, settings());
        trail.refresh();
      },
    },
  };
}

function createCancelAction({ scratch, trail }: PenActionEnv): Action {
  return {
    id: 'pen.cancel',
    label: 'Pen — discard path',
    eligible: { capability: 'creates-paths' },
    // Declining with nothing drawn is what keeps Escape's first-match
    // ladder intact: an empty pen passes the key to `escape`, which goes
    // on to clear the selection / return to the default tool.
    enabled: () => (scratch.current !== null || scratch.finishedSubpaths.length > 0
      ? true
      : ActionDisabledReason.NotApplicable),
    invoker: {
      timing: 'immediate' as const,
      run: () => {
        resetScratch(scratch);
        trail.refresh();
      },
    },
  };
}
