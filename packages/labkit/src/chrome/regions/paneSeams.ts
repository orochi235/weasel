/** One pane of a sidebar stack, as a seam movement reads it. */
export interface StackPane {
  id: string;
  folded: boolean;
}

/** What a seam movement reads of the stack as it is drawn. */
export interface StackState {
  /** Every pane, in order: the seam under pane `i` lies between `i` and `i + 1`. */
  panes: readonly StackPane[];
  /** The pane that takes whatever height the others leave. Its own stored height is not laid out. */
  filler: string | undefined;
  /** Each pane's height as last laid out. */
  rendered: (id: string) => number | undefined;
  /** A folded pane's height: its bar. */
  bar: number;
  /** How short an open pane may be. */
  floor: number;
  /** How far past its bar a seam drags a folded pane before it opens. */
  slop: number;
}

/** What one proposal from the strip comes to: heights to store, and folded panes to open. */
export interface SeamWrites {
  heights: Map<string, number>;
  unfold: string[];
}

/** The pane whose seam an affordance id names (windease's `resize-y-<node id>`), less the node id's `prefix`. */
export function seamOwnerOf(affordanceId: string, prefix: string): string | undefined {
  const head = `resize-y-${prefix}`;
  return affordanceId.startsWith(head) ? affordanceId.slice(head.length) : undefined;
}

/**
 * What the strip's proposal of `proposed` for pane `id`, made by moving the seam under pane `seam`, stores.
 *
 * - A folded pane opens only when the seam moved is one of its own two (its own, or the one above it) and drags it
 *   past its bar by more than the slop. Any other proposal to it is a redistribution and leaves it folded.
 * - The filler's own seam moves by the opposite change in the panes below it, since the filler's stored height is not
 *   laid out: the pane directly below takes it all, floored at its minimum, and what a floor refuses goes on down past
 *   any folded pane. A folded pane directly below opens to take a growth past the slop, and refuses a smaller one.
 * - Every other proposal is stored as it stands.
 */
export function seamWrites(
  stack: StackState,
  id: string,
  proposed: number,
  seam: string | undefined,
): SeamWrites {
  const { panes, filler, rendered, bar, floor, slop } = stack;
  const out: SeamWrites = { heights: new Map(), unfold: [] };
  const at = panes.findIndex((p) => p.id === id);
  const pane = panes[at];
  if (!pane) return out;
  const seamAt = seam === undefined ? -1 : panes.findIndex((p) => p.id === seam);
  if (pane.folded) {
    const touches = seamAt >= 0 && (at === seamAt || at === seamAt + 1);
    if (touches && proposed > bar + slop) {
      out.unfold.push(id);
      out.heights.set(id, proposed);
    }
    return out;
  }
  out.heights.set(id, proposed);
  if (id !== filler || at !== seamAt) return out;
  let give = (rendered(id) ?? proposed) - proposed;
  for (let j = at + 1; j < panes.length && Math.abs(give) > 1e-6; j++) {
    const below = panes[j] as StackPane;
    if (below.folded) {
      // A folded pane gives nothing up, so a shrink passes over it; a growth is its to take or to refuse.
      if (give < 0) continue;
      if (j === at + 1 && give > slop) {
        out.unfold.push(below.id);
        out.heights.set(below.id, bar + give);
      }
      break;
    }
    const was = rendered(below.id) ?? floor;
    const next = Math.max(floor, was + give);
    out.heights.set(below.id, next);
    give -= next - was;
  }
  return out;
}
