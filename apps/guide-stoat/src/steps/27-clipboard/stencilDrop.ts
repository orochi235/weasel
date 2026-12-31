import { ANY_MODS } from '@weasel-js/gestures';
import { defineAction, type OngoingOverlay } from '@weasel-js/routing';
import { STENCIL_TYPE, insertStencil, stencilBoundsAt, stencilInsert, stencilNamed } from './stencils';
import { stencilCarryOverlay } from './boxLanding';

/** Lands a stencil carried in from the palette. A carry is a gesture, so the action is bound to one: a carry of the
 *  stencil type, with any modifiers held. It runs from the moment the pointer comes over a canvas until the release,
 *  showing where the box would land, or that it would not and why; a release makes the box, and leaving the canvas
 *  ends the action with nothing written. */
// --8<-- [start:drop-stencil-action]
export const dropStencilAction = defineAction({
  id: 'stoat.dropStencil',
  label: 'Drop stencil',
  requires: ['insert', 'operands', 'stoat.boxLanding'],
  // A spec naming no modifiers matches only a carry with none held, so this one says any may be.
  defaultBinding: [
    { spec: { kind: 'carry', types: [STENCIL_TYPE], mods: ANY_MODS }, opts: { id: 'stoat.dropStencil.carry' } },
  ],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const { insert, operands } = ctx.deps;
      // Whether a box may land where the carry is, asked at every draw: the box insert's own answer.
      const landing = ctx.deps['stoat.boxLanding'];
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
        // The drop target: the outline a box being drawn shows, centered on the pointer, or, where the box insert would
        // refuse it, that outline refused and the reason, since the release would write nothing. A spot the landing
        // takes is asked of the insert too, if it can peek, with what a release would commit, so a refusal only the
        // commit makes shows no outline. Asked each frame, so a lock or unlock mid-carry shows at once.
        overlay: (): OngoingOverlay | OngoingOverlay[] | null => {
          if (!open) return null;
          const bounds = stencilBoundsAt(at);
          const shown = stencilCarryOverlay(landing, bounds, at);
          if (Array.isArray(shown)) return shown;
          const { extras, ends } = stencilInsert(stencil, bounds);
          return !insert.peek || insert.peek(bounds, extras, ends) ? shown : null;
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
