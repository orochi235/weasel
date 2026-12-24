/**
 * Which anchor of a path before an edit each anchor after it is: the same object, a copy geom's
 * own edits recorded, or, for an edit that builds its anchors afresh, one put where an anchor was.
 */

import type { PenAnchor } from './anchors';
import { getThroughCopies } from './anchorCopies';
import type { Point } from './cubicMath';

/** The points of the path before the edit that one anchor held. */
export interface Held {
  point: number;
  in?: number;
  out?: number;
  /** Where the anchor sat before the edit: its subpath and its index there. */
  sub: number;
  idx: number;
  /** On a closed subpath's first anchor: the point its closing curve ended on, a second
   *  point at the same place that per-anchor arrays count as an anchor of its own. */
  closing?: number;
  /** On an anchor no command stores that a drawing command after a `Z` starts: the point the pen sat on, an earlier
   *  anchor's. Its `point` stays -1 so it aliases no stored anchor. */
  pen?: number;
}

/** What an anchor held, its `in` and `out` those of the sides it has now. */
export interface Found extends Held {
  /** Its handles sit where both of the old anchor's did, so they do not say which way it was turned. */
  either?: true;
}

/** An anchor before the edit, and where its handles were. */
interface Place { held: Held; inAt?: string; outAt?: string }

const keyOf = (p: Point): string => `${p.x},${p.y}`;

/** The anchors of a path before an edit, `held[s][i]` the points `anchors[s][i]` held. Made before the edit runs. */
export class AnchorSources {
  private readonly byAnchor = new Map<PenAnchor, Held>();
  private readonly byHandle = new Map<Point, number>();
  /** Per place, the first anchor there of each subpath with one. */
  private readonly byPlace = new Map<string, Place[]>();
  private readonly byPoint = new Map<number, Held>();
  private readonly byPen = new Map<PenAnchor, number>();

  constructor(anchors: readonly (readonly PenAnchor[])[], held: readonly (readonly Held[])[]) {
    held.forEach((sub, s) => sub.forEach((h, i) => {
      const { inHandle, outHandle, ...at } = anchors[s][i];
      if (inHandle && h.in !== undefined) this.byHandle.set(inHandle, h.in);
      if (outHandle && h.out !== undefined) this.byHandle.set(outHandle, h.out);
      // An anchor no point stores is one the edit makes, written as a blend of its neighbors.
      if (h.pen !== undefined) this.byPen.set(anchors[s][i], h.pen);
      if (h.point < 0) return;
      this.byPoint.set(h.point, h);
      this.byAnchor.set(anchors[s][i], h);
      const places = this.byPlace.get(keyOf(at)) ?? [];
      if (places.at(-1)?.held.sub === s) return;
      places.push({ held: h, inAt: inHandle && keyOf(inHandle), outAt: outHandle && keyOf(outHandle) });
      this.byPlace.set(keyOf(at), places);
    }));
  }

  /** The point handle `h` was, where the edit kept it or copied it. */
  handle(h: Point | undefined): number | undefined {
    return h && getThroughCopies(this.byHandle, h);
  }

  /** The point the pen sat on where anchor `a`, or the one it copies, started a subpath no command stored. */
  pen(a: PenAnchor): number | undefined {
    return getThroughCopies(this.byPen, a);
  }

  /**
   * What each anchor of `sub`, subpath `s` after the edit, held, `backward` saying which of them
   * the subpath now runs through the other way. An anchor known only by its place is looked for
   * in the old subpath others of `sub` came from, then in those holding the most of `sub`'s
   * places, the one at the same index first.
   */
  heldIn(sub: readonly PenAnchor[], s: number, backward?: readonly boolean[]): (Found | undefined)[] {
    const known = sub.map((a) => getThroughCopies(this.byAnchor, a));
    let share: Map<number, number> | undefined;
    return sub.map((a, i) => {
      const h = known[i];
      if (h) return backward?.[i] ? { ...h, in: h.out, out: h.in } : h;
      const places = this.byPlace.get(keyOf(a));
      if (!places) return undefined;
      share ??= this.shares(sub, s, known.find((k) => k !== undefined)?.sub);
      const best = places.reduce((x, y) => (share!.get(y.held.sub)! > share!.get(x.held.sub)! ? y : x));
      return placedAt(best, a, backward?.[i] === true);
    });
  }

  /** How strongly each old subpath with an anchor at one of `sub`'s places claims `sub`. */
  private shares(sub: readonly PenAnchor[], s: number, from: number | undefined): Map<number, number> {
    const out = new Map<number, number>();
    for (const a of sub) for (const { held } of this.byPlace.get(keyOf(a)) ?? []) out.set(held.sub, (out.get(held.sub) ?? 0) + 1);
    for (const [was, n] of out) out.set(was, was === from ? Infinity : was === s ? n + 0.5 : n);
    return out;
  }

  /** Whether `anchor`, holding `h`, now has the handle it had out on its in side, or the reverse; null when its
   *  handles do not say. */
  swapped(anchor: PenAnchor, h: Found | undefined): boolean | null {
    const was = h && this.byPoint.get(h.point);
    if (!h || !was || h.either || was.in === was.out) return null;
    const inNow = this.handle(anchor.inHandle) ?? h.in;
    const outNow = this.handle(anchor.outHandle) ?? h.out;
    return (inNow !== undefined && inNow === was.out) || (outNow !== undefined && outNow === was.in);
  }
}

/** What `anchor` holds as a copy of the one at `place`: each handle the point of the old one where it is, and where
 *  both were there, that of the same side, or the other for one run through `backward`. */
function placedAt({ held, inAt, outAt }: Place, anchor: PenAnchor, backward: boolean): Found {
  const find = (h: Point | undefined, isIn: boolean): number | undefined => {
    if (!h) return undefined;
    const key = keyOf(h);
    const preferIn = isIn !== backward;
    if (key === (preferIn ? inAt : outAt)) return preferIn ? held.in : held.out;
    return key === (preferIn ? outAt : inAt) ? (preferIn ? held.out : held.in) : undefined;
  };
  const found = { ...held, in: find(anchor.inHandle, true), out: find(anchor.outHandle, false) };
  return inAt !== undefined && inAt === outAt ? { ...found, either: true } : found;
}
