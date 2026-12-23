import { contentBoxOf } from '@weasel-js/core';
import { createSampler, type LoupePoint } from '@weasel-js/loupe';
import type { CanvasStackContextValue } from '../../canvas/CanvasStackContext';
import { backingScaleOf, drawCanvasLens, lensSourceRect, stackSources } from '../canvasLens';
import { captureRect, createCaptureSides, sideOf, wholePixels } from './captureRect';
import { attachFrameCell, clearCell, screenDensity } from './frameCell';
import type { LensCapture, LensSource, LensSourceRequest } from './lensSource';
import { createRelay } from './relay';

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

/** The reticle in `el`'s own px. */
function aimIn(el: HTMLElement, reticle: LoupePoint): LoupePoint {
  const box = contentBoxOf(el);
  return { x: (reticle.x - box.left) / box.scale.x, y: (reticle.y - box.top) / box.scale.y };
}

function readyStack(s: CanvasStackContextValue | null) {
  const surface = s?.surface;
  const el = surface?.element.current;
  const canvases = surface?.canvases.current;
  return s && surface && el && canvases ? { s, surface, el, canvases } : null;
}

/** The stack's presented pixels under a lens's patch, every visible layer composited, as a `LensCapture`. */
async function captureStack<C>(
  ready: ReturnType<typeof readyStack>,
  request: LensSourceRequest<C>,
  sides: ReturnType<typeof createCaptureSides>,
): Promise<LensCapture | { reason: string }> {
  if (!ready) return { reason: NO_STACK };
  const { surface, el, canvases } = ready;
  const aim = aimIn(el, request.reticle);
  const images = surface.layers
    .filter((l) => l.visible)
    .map((l) => canvases.get(l.id))
    .filter((c): c is HTMLCanvasElement => !!c && c.width > 0 && c.height > 0);
  // The layers share one backing size; its scale is what the eyedropper reads at, not the nominal DPR.
  const k = images[0]
    ? backingScaleOf(images[0], surface.size, surface.size.dpr)
    : { x: surface.size.dpr, y: surface.size.dpr };
  const rect = wholePixels(lensSourceRect(aim, request.factor, request.size, k));
  const bitmap = await captureRect(el.ownerDocument, images, rect);
  if (!bitmap) return { reason: 'the stack could not be read' };
  sides.keep(sideOf(request), bitmap);
  return {
    bitmap,
    dpr: k.x,
    box: { width: rect.sw / k.x, height: rect.sh / k.y },
    at: { x: aim.x - rect.sx / k.x, y: aim.y - rect.sy / k.y },
  };
}

/**
 * A `<CanvasStack>` as a lens source: `vector` is a Live source re-rendering its layers sharp at any factor, `pixel`
 * a Pixels source enlarging what it presented, at the density it presented it.
 */
export function createStackSource<C>({ onFrame, stack, mode }: StackSourceOptions): LensSource<C> {
  const vector = mode === 'vector';
  const sides = createCaptureSides();
  // A stack's repaints change the color under a still reticle. Read from the stack there is now, which can mount,
  // re-layer or gain a timed layer after a listener subscribed; a stack assembled by hand reports only its ticks.
  const repaints = createRelay(() => {
    const s = stack();
    const surface = s?.surface;
    if (!surface) return null;
    const feed =
      surface.paints ?? (surface.layers.some((l) => l.timed) ? surface.ticks : undefined);
    // Heard before the stack can draw, too: its first paint may be all that says it now can.
    const owner = readyStack(s)?.el ?? surface.element;
    return { owner, presentation: surface.layers, subscribe: feed };
  });
  const sampler = createSampler(() => {
    const surface = stack()?.surface;
    return surface ? stackSources(surface.layers, surface.canvases.current, surface.size) : [];
  });
  const source: Omit<LensSource<C>, 'produces' | 'capture'> = {
    kind: vector ? 'live' : 'pixels',
    label: () => (vector ? 'Live' : `Pixels ${stack()?.surface?.size.dpr ?? 1}×`),
    status: () => (readyStack(stack()) ? true : NO_STACK),
    subscribe: repaints.subscribe,
    refresh: repaints.refresh,
    sample(client) {
      repaints.refresh();
      const el = stack()?.surface?.element.current;
      if (!el) return null;
      const got = sampler.sample(aimIn(el, client));
      return typeof got === 'string' ? got : null;
    },
    attach(slot, request) {
      return attachFrameCell(
        slot,
        request,
        onFrame,
        (ctx, r, dpr) => {
          repaints.refresh();
          const ready = readyStack(stack());
          if (!ready) return clearCell(ctx);
          const { s, surface, el, canvases } = ready;
          drawCanvasLens(ctx, {
            aim: aimIn(el, r.reticle),
            factor: r.factor,
            diameter: r.size,
            dpr,
            sourceDpr: surface.size.dpr,
            sourceSize: surface.size,
            mode,
            outer: s.view,
            outerFrame: s.frame,
            worldSpec: surface.worldSpec,
            layers: surface.layers,
            canvases,
          });
        },
        () => true,
        undefined,
        vector ? undefined : screenDensity,
      );
    },
  };
  if (vector) return { ...source, produces: 'dom' };
  return {
    ...source,
    produces: 'pixels',
    capture(request) {
      repaints.refresh();
      return captureStack(readyStack(stack()), request, sides);
    },
  };
}
