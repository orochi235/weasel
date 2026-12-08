import type { LayoutArrival, LayoutChild, LayoutContainer, LayoutSnap, LayoutStrategy } from '@weasel-js/core';

/** `s`'s resting arrangement, with the bounds it needs when it sizes itself. */
function rest<TPose>(
  s: LayoutStrategy<TPose>, container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>,
): LayoutArrival<TPose> {
  return s.fit?.(container, children) ?? { poses: s.childPoses(container, children) };
}

/** Options for `createPerContainerStrategy`. */
export interface PerContainerOptions<TPose> {
  /** The snap every container shares: a strategy's `snap` is read with no
   *  container in hand, so it cannot come from the one the factory builds. */
  snap: LayoutSnap<TPose>;
  /** Shared for the same reason. Absent, a container's body is its bounds. */
  contains?: LayoutStrategy<TPose>['contains'];
  /** How many containers' strategies to keep. Past it, the one used longest
   *  ago is dropped and built again when next asked for. Default 256;
   *  `Infinity` keeps every one. `NaN` or a negative throws a `RangeError`. */
  max?: number;
}

/** A strategy `createPerContainerStrategy` built, and the way to drop one container's state. */
export type PerContainerStrategy<TPose> = LayoutStrategy<TPose> & {
  /** Drop what was built for `containerId`: for a container that is gone, or
   *  whose cached state no longer describes it. */
  forget(containerId: string): void;
};

/**
 * A layout strategy that keeps state, as one strategy value: `factory` runs
 * once for each container the layout is asked about, and what it returns
 * serves that container from then on, closing over whatever it caches — a
 * spatial index, the last arrangement, a solver's warm start.
 *
 * Declare the result on as many containers as you like. A method the built
 * strategy leaves out behaves as its absence would.
 */
export function createPerContainerStrategy<TPose>(
  factory: (container: LayoutContainer) => LayoutStrategy<TPose>,
  opts: PerContainerOptions<TPose>,
): PerContainerStrategy<TPose> {
  const max = opts.max ?? 256;
  if (!(max >= 0)) throw new RangeError(`createPerContainerStrategy: max must be zero or more, got ${max}`);
  const built = new Map<string, LayoutStrategy<TPose>>();

  const of = (container: LayoutContainer): LayoutStrategy<TPose> => {
    let strategy = built.get(container.id);
    if (strategy) built.delete(container.id);
    else strategy = factory(container);
    // Re-inserted on every use, so the map's first key is the one used longest ago.
    built.set(container.id, strategy);
    if (built.size > max) built.delete(built.keys().next().value!);
    return strategy;
  };

  return {
    snap: opts.snap,
    contains: opts.contains,
    forget: (containerId) => void built.delete(containerId),

    childPoses: (container, children) => of(container).childPoses(container, children),
    getDropTargets: (container, children, drop) => of(container).getDropTargets(container, children, drop),
    reflowPoses: (container, children, drop, target) => of(container).reflowPoses(container, children, drop, target),
    commitDrop: (container, children, drop, target) => of(container).commitDrop(container, children, drop, target),

    dropRegion: (container) => of(container).dropRegion?.(container) ?? null,
    acceptsDrop: (container, drop) => of(container).acceptsDrop?.(container, drop) ?? true,
    fit: (container, children) => rest(of(container), container, children),
    arrive(container, children, arrivals) {
      const s = of(container);
      return s.arrive ? s.arrive(container, children, arrivals) : rest(s, container, children);
    },
    depart(container, children, departed) {
      const s = of(container);
      return s.depart ? s.depart(container, children, departed) : rest(s, container, children);
    },
    contentExtent: (container, children) =>
      of(container).contentExtent?.(container, children) ?? container.bounds,
    releaseDrop: (container, children, dragged) =>
      of(container).releaseDrop?.(container, children, dragged) ?? null,
  };
}
