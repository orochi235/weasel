import { ANY_MODS, defineAction, type OngoingOverlay } from '@weasel-js/core';
import { STENCIL_TYPE, insertStencil, stencilBoundsAt, stencilInsert, stencilNamed } from './stencils';

/** Lands a stencil carried in from the palette. A carry is a gesture, so the action is bound to one: a carry of the
 *  stencil type, with any modifiers held. It runs from the moment the pointer comes over a canvas until the release,
 *  showing where the box would land; a release makes the box, and leaving the canvas ends the action with nothing
 *  written. */
// --8<-- [start:drop-stencil-action]
export const dropStencilAction = defineAction({
  id: 'stoat.dropStencil',
  label: 'Drop stencil',
  requires: ['insert', 'operands'],
  // A spec naming no modifiers matches only a carry with none held, so this one says any may be.
  defaultBinding: [
    { spec: { kind: 'carry', types: [STENCIL_TYPE], mods: ANY_MODS }, opts: { id: 'stoat.dropStencil.carry' } },
  ],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const { insert, operands } = ctx.deps;
      // What the palette handed `startCarry`: the stencil's id.
      const stencil = stencilNamed(ctx.carry?.value);
      // An empty handle declines, and the carry is offered to the next binding that would take it.
      if (!insert || !stencil) return {};
      let at = ctx.world;
      let open = true;
      return {
        kind: 'stoat-stencil',
        onMove(move) {
          at = move.world;
        },
        // The drop target: the outline a box being drawn shows, centered on the pointer. Asked of the insert each frame
        // with what a release would commit, so where the release would be refused, a locked layer's among them, it
        // shows none, and it comes back once the layer is unlocked mid-carry.
        overlay: (): OngoingOverlay | null => {
          if (!open) return null;
          const bounds = stencilBoundsAt(at);
          const { extras, ends } = stencilInsert(stencil, bounds);
          if (!insert.peek?.(bounds, extras, ends)) return null;
          return { kind: 'insertPreview', shape: 'box', bounds, extras: null };
        },
        onEnd(end, reason) {
          open = false;
          // `cancel` is the carry leaving this canvas, or ending without a release.
          if (reason === 'commit') insertStencil(insert, operands, stencil, stencilBoundsAt(end.world));
        },
      };
    },
  },
});
// --8<-- [end:drop-stencil-action]
