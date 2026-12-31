import type { View } from 'core/viewport/view';
import type { NodeInkCtx } from '../shapeTrait/nodeShapeTypes';

interface Probe {
  view: View;
  exposed: View;
  context(ctx: NodeInkCtx, monotone: boolean | undefined): NodeInkCtx;
}

let active: Probe | undefined;

export function readingBounds(view: View): Probe | undefined {
  return active?.exposed === view ? active : undefined;
}

/** Detect which bounds cannot be reused for another view in the same octave. */
export function createBoundsProbe(monotone: boolean | undefined) {
  let unstable = false;
  const held = new Map<View, Probe>();
  let current: Probe | undefined;
  const note = (): void => { unstable = true; };
  return {
    start(view: View): View {
      unstable = false;
      let probe = held.get(view);
      if (probe === undefined) {
        probe = {
          view,
          exposed: {
            get x() { note(); return view.x; },
            get y() { note(); return view.y; },
            get scale() { if (!monotone) note(); return view.scale; },
          },
          context(ctx, declared) {
            if (declared) return ctx;
            const { scale, leastScale, screen } = ctx;
            return Object.defineProperties(ctx, {
              scale: { enumerable: true, get: () => { note(); return scale; } },
              leastScale: { enumerable: true, get: () => { note(); return leastScale; } },
              screen: { enumerable: true, get: () => { note(); return screen; } },
            });
          },
        };
        held.set(view, probe);
      }
      current = probe;
      return probe.exposed;
    },
    read<A, T>(fn: (arg: A) => T, arg: A): T {
      const previous = active;
      active = current;
      try {
        return fn(arg);
      } finally {
        active = previous;
      }
    },
    invalid(view: View): boolean {
      if (unstable) held.delete(view);
      return unstable;
    },
  };
}
