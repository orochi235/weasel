import { rectBetween } from '@weasel-js/geom';
import type { Action, InvocationCtx, OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import type { AreaSelectDep, ViewApi } from '@weasel-js/core/engine';
import { targetsOf, selectionFromHits, finiteThroughout } from '@weasel-js/core';

interface AreaSelectScratch {
  dep: AreaSelectDep;
  /** The view the marquee started in: what it does not paint is not taken. */
  view: ViewApi | undefined;
  startX: number;
  startY: number;
  shiftHeld: boolean;
  currentX: number;
  currentY: number;
  /** Cleared once `onEnd` runs, so a consumer that retains the handle gets
   *  no marquee from `overlay()`. */
  open: boolean;
}

/**
 * Marquee selection: replace, or extend with shift held. Hit-testing and
 * selection writes are delegated to the `areaSelect` dep, each hit taken at
 * the depth a click selects (`AreaSelectDep.targetOf`), and the selection
 * write makes no undo entry.
 */
export const areaSelectAction: Action & { requires: string[] } = {
  id: 'areaSelect',
  label: 'Area Select',
  activeCursor: 'crosshair',
  eligible: { capability: 'creates-selection' },
  requires: ['areaSelect', 'editAnchors', 'view'],
  invoker: {
    timing: 'ongoing',
    start(ctx: InvocationCtx, _opts): OngoingHandle {
      const dep = ctx.deps.areaSelect;
      // A press that is no finite number lands nowhere, as a move that is not does below.
      if (!dep || !finiteThroughout(ctx.world)) return {};

      // Decline on anchor / control-handle affordances: the select tool's
      // `{ kind: 'drag', target: 'empty' }` binding also matches an anchor hit
      // on top of empty body, and would beat editAnchors via scope priority.
      const affordanceKind = ctx.drag?.affordance?.kind;
      if (
        typeof affordanceKind === 'string'
        && /^(anchor|controlIn|controlOut):/.test(affordanceKind)
      ) {
        return {};
      }

      // Decline while a path is in anchor-edit mode, where an empty-canvas
      // drag is `areaSelectAnchorsAction`'s. Capability eligibility filters this
      // only for consumers that wired a mode registry; without one
      // areaSelect's active scope would beat areaSelectAnchors' ambient scope.
      const editAnchors = ctx.deps.editAnchors;
      if (editAnchors?.editingId) return {};

      const scratch: AreaSelectScratch = {
        dep,
        view: ctx.deps.view,
        startX: ctx.world.x,
        startY: ctx.world.y,
        shiftHeld: ctx.modifiers.shift,
        currentX: ctx.world.x,
        currentY: ctx.world.y,
        open: true,
      };

      return {
        kind: 'marquee',
        autoPan: true,
        onMove(moveCtx: InvocationCtx): void {
          if (!finiteThroughout(moveCtx.world)) return;
          scratch.currentX = moveCtx.world.x;
          scratch.currentY = moveCtx.world.y;
        },
        overlay(): OngoingOverlay | null {
          if (!scratch.open) return null;
          return {
            kind: 'marquee',
            start: { x: scratch.startX, y: scratch.startY },
            current: { x: scratch.currentX, y: scratch.currentY },
            shiftHeld: scratch.shiftHeld,
          };
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          scratch.open = false;
          if (reason === 'cancel') return;
          // A release past the last move takes the rectangle to where it let go.
          if (endCtx.drag && finiteThroughout(endCtx.world)) {
            scratch.currentX = endCtx.world.x;
            scratch.currentY = endCtx.world.y;
          }

          const { dep: d, view, startX, startY, currentX, currentY, shiftHeld } = scratch;

          const area = rectBetween(startX, startY, currentX, currentY);

          // A marquee with no extent at all is a click: clear the selection (or no-op with
          // shift). One flat on a single axis still crosses what lies along it.
          if (area.width === 0 && area.height === 0) {
            if (!shiftHeld) d.setSelection([]);
            return;
          }

          const hits = targetsOf(d.hitTestArea(area, view), d.targetOf) as NodeId[];

          d.setSelection(selectionFromHits(d.getSelection(), hits, shiftHeld));
        },
      };
    },
  },
  /** Always enabled: the dispatcher treats anything `!== true` as "skip this
   *  match", so a disabled reason would let lower-specificity ambient bindings win. */
  enabled: () => true,
};
