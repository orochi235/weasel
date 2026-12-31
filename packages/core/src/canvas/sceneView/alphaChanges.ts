/**
 * Which nodes a view's `alphaFor` dims differently than when it was last asked: what a tiled layer, whose
 * tiles hold the alphas they were baked with, has to bake again.
 */

/** Remembers the alphas a view last painted with, holding only the nodes it dims. */
export interface AlphaChanges {
  /** The ids of `nodes` whose alpha moved since the last call. */
  next(nodes: Iterable<string>, alphaFor: ((id: string) => number) | undefined): string[];
}

export function createAlphaChanges(): AlphaChanges {
  let last = new Map<string, number>();
  return {
    next(nodes, alphaFor) {
      const now = new Map<string, number>();
      if (alphaFor) {
        for (const id of nodes) {
          const a = alphaFor(id);
          if (a !== 1) now.set(id, a);
        }
      }
      const moved = [...now].filter(([id, a]) => last.get(id) !== a).map(([id]) => id);
      for (const id of last.keys()) if (!now.has(id)) moved.push(id);
      last = now;
      return moved;
    },
  };
}
