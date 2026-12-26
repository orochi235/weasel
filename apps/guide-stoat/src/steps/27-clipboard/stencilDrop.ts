import { ANY_MODS, defineAction, type OngoingOverlay } from '@weasel-js/core';

/** What the drop reads of the scene: its layers, to show no landing on a locked one. */
type LayeredScene = { readonly layers: readonly { readonly id: string; readonly locked?: boolean }[] };
import { STENCIL_TYPE, insertStencil, stencilBoundsAt, stencilNamed } from './stencils';

/** Lands a stencil carried in from the palette. A carry is a gesture, so the action is bound to one: a carry of the
 *  stencil type, with any modifiers held. It runs from the moment the pointer comes over a canvas until the release,
 *  showing where the box would land, or nothing where the layer it would land on is locked; a release makes the box,
 *  and leaving the canvas ends the action with nothing written. */
// --8<-- [start:drop-stencil-action]
export const dropStencilAction = defineAction({
  id: 'stoat.dropStencil',
  label: 'Drop stencil',
  requires: ['insert', 'operands', 'scene'],
  // A spec naming no modifiers matches only a carry with none held, so this one says any may be.
  defaultBinding: [
    { spec: { kind: 'carry', types: [STENCIL_TYPE], mods: ANY_MODS }, opts: { id: 'stoat.dropStencil.carry' } },
  ],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const { insert, operands } = ctx.deps;
      const scene = ctx.deps.scene as LayeredScene | undefined;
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
        // The drop target: the outline a box being drawn shows, centered on the pointer. None while the layer the box
        // would land on is locked, read every frame so a lock taken or lifted mid-carry shows: the release makes nothing
        // there.
        overlay: (): OngoingOverlay | null => {
          if (!open) return null;
          const layer = insert.layer?.(at);
          if (layer !== undefined && scene?.layers.find((l) => l.id === layer)?.locked) return null;
          return { kind: 'insertPreview', shape: 'box', bounds: stencilBoundsAt(at), extras: null };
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
