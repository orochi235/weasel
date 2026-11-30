import { layoutBoxOf } from '@weasel-js/core';
import type { CanvasStackContextValue } from '../../canvas/CanvasStackContext';
import { drawCanvasLens } from '../canvasLens';
import type { LensSource } from '../lens/lensSource';
import { attachFrameCell } from './frameCell';

/** Options for {@link createStackSource}. */
export interface StackSourceOptions {
  /** Runs a function on the next visible frame, once however many arrive before then: `useFrameSchedule`'s. */
  onFrame: (run: () => void) => void;
  /** The stack, read live: a stack can mount, resize or re-layer while a lens is up. */
  stack: () => CanvasStackContextValue | null;
  /** `vector` re-runs the layers through `lensCamera`; `pixel` enlarges what the stack presented. */
  mode: 'vector' | 'pixel';
}

/** Why a stack source cannot answer: nothing has registered a stack with it. */
export const NO_STACK = 'no canvas stack here';

/**
 * A `<CanvasStack>` as a lens source: `vector` is a Live source re-rendering its layers sharp at any factor, `pixel`
 * a Pixels source enlarging what it presented, at the density it presented it.
 */
export function createStackSource<C>({ onFrame, stack, mode }: StackSourceOptions): LensSource<C> {
  const vector = mode === 'vector';
  return {
    kind: vector ? 'live' : 'pixels',
    produces: vector ? 'dom' : 'pixels',
    label: () => (vector ? 'Live' : `Pixels ${stack()?.surface?.size.dpr ?? 1}×`),
    status: () => (stack()?.surface ? true : NO_STACK),
    subscribe: () => () => {},
    attach(slot, request) {
      return attachFrameCell(
        slot,
        request,
        onFrame,
        (ctx, r) => {
          const s = stack();
          const surface = s?.surface;
          const el = surface?.element.current;
          const canvases = surface?.canvases.current;
          if (!s || !surface || !el || !canvases) return;
          const box = layoutBoxOf(el);
          const aim = {
            x: (r.reticle.x - box.left) / box.scale.x,
            y: (r.reticle.y - box.top) / box.scale.y,
          };
          drawCanvasLens(ctx, {
            aim,
            factor: r.factor,
            diameter: r.size,
            dpr: r.dpr,
            sourceDpr: surface.size.dpr,
            mode,
            outer: s.view,
            outerFrame: s.frame,
            worldSpec: surface.worldSpec,
            layers: surface.layers,
            canvases,
          });
        },
        () => true,
      );
    },
  };
}
