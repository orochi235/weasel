import type { ActiveAnimation } from './context';

/** What the composites above an animation leave it to play at. */
export interface Held {
  /** Whether any of them is paused. */
  readonly paused: boolean;
  /** Their time scales, multiplied. */
  readonly timeScale: number;
}

export const UNHELD: Held = { paused: false, timeScale: 1 };

/** Two time scales as one. Past the double range it stops at the largest double, so 0 still stops it. */
export function times(a: number, b: number): number {
  return Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, a * b));
}

/** Which animations play under which: each composite above the items or passes it has started. A ring
 *  of staggers and loops holds together: each member plays under every other, once. */
export interface Heirs {
  adopt(parent: number, child: number): void;
  /** Takes `child` out from under `parent`, and answers what it no longer plays under for it. */
  release(parent: number, child: number): Held;
  above(id: number): Held;
  /** `id`, and everything under it at any depth. */
  within(id: number): number[];
  /** What stands directly under `id`. */
  under(id: number): number[];
  /** Forgets `id`, which has left the table with nothing under it. */
  drop(id: number): void;
  clear(): void;
}

type Links = Map<number, Set<number>>;

const link = (links: Links, from: number, to: number): void => {
  const at = links.get(from);
  if (at) at.add(to);
  else links.set(from, new Set([to]));
};

const unlink = (links: Links, from: number, to: number): void => {
  const at = links.get(from);
  if (at?.delete(to) && at.size === 0) links.delete(from);
};

/** `id` and all that `links` lead to from it, each once. */
function reach(links: Links, id: number): Set<number> {
  const seen = new Set([id]);
  // Walking a set reaches what is added to it on the way.
  for (const at of seen) for (const next of links.get(at) ?? []) seen.add(next);
  return seen;
}

export function createHeirs(animations: ReadonlyMap<number, ActiveAnimation>): Heirs {
  const parents: Links = new Map();
  const children: Links = new Map();
  /** What `ids` ask for together: each its own pause and time scale once, however many ways lead to it. */
  const held = (ids: Iterable<number>): Held => {
    let paused = false;
    let timeScale = 1;
    for (const id of ids) {
      const a = animations.get(id);
      if (!a) continue;
      paused ||= a.paused;
      timeScale = times(timeScale, a.timeScale);
    }
    return { paused, timeScale };
  };
  const ancestors = (id: number): Set<number> => {
    const all = reach(parents, id);
    all.delete(id);
    return all;
  };
  return {
    adopt(parent, child) {
      link(parents, child, parent);
      link(children, parent, child);
    },
    release(parent, child) {
      const lost = ancestors(child);
      unlink(parents, child, parent);
      unlink(children, parent, child);
      for (const id of ancestors(child)) lost.delete(id);
      return held(lost);
    },
    above: (id) => (parents.has(id) ? held(ancestors(id)) : UNHELD),
    within: (id) => (children.has(id) ? [...reach(children, id)] : [id]),
    under: (id) => [...(children.get(id) ?? [])],
    drop(id) {
      for (const parent of parents.get(id) ?? []) unlink(children, parent, id);
      parents.delete(id);
    },
    clear() {
      parents.clear();
      children.clear();
    },
  };
}
