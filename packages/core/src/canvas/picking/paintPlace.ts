/**
 * Where each hit of a pick lies in paint order, for the picks tree order does not answer: under a container that
 * draws copies, which paint after all its children, and for what a container paints over its children.
 */
import type { PickCandidate } from './pickWalk';

/** Where one hit was painted. A hit with none is as authored, its own paint under its children's. */
export interface PaintPlace {
  /** For each container above the hit, outermost first, the pass it was painted in: 0 as authored, then its copies. */
  passes: readonly number[];
  /** The query landed on what the node paints over its children. */
  over: boolean;
}

interface Ranked<TPose> { node: PickCandidate<TPose>; at: number; chain: readonly string[]; place: PaintPlace | undefined }

/** Which pass of its `i`th container, itself included, `r` was painted in: its own paint is before every pass of its
 *  children's, or after them all. */
function passAt(r: Ranked<never>, i: number): number {
  if (i === r.chain.length - 1) return r.place?.over === true ? Infinity : -1;
  return r.place?.passes[i] ?? 0;
}

/** Negative when `a` was painted before `b`, both on one layer: by the first container above both that they were
 *  painted in different passes of, else by tree order, which is how siblings paint. */
function paintedBefore(a: Ranked<never>, b: Ranked<never>): number {
  for (let i = 0; i < a.chain.length && a.chain[i] === b.chain[i]; i++) {
    const p = passAt(a, i), q = passAt(b, i);
    if (p !== q) return p < q ? -1 : 1;
  }
  return a.at - b.at;
}

/**
 * `hits`, in the order of `walked` they came from, as they were painted, back to front. `walked` runs one layer after
 * another, each in tree order; `parentsOf` answers innermost first.
 */
export function inPaintOrder<TPose>(
  hits: readonly string[],
  walked: readonly PickCandidate<TPose>[],
  places: ReadonlyMap<string, PaintPlace>,
  parentsOf: (node: PickCandidate<TPose>) => readonly PickCandidate<TPose>[],
): string[] {
  const out: string[] = [];
  let layer: Ranked<TPose>[] = [];
  const flush = () => {
    layer.sort(paintedBefore as (a: Ranked<TPose>, b: Ranked<TPose>) => number);
    for (const r of layer) out.push(r.node.id);
    layer = [];
  };
  let next = 0;
  for (let i = 0; i < walked.length && next < hits.length; i++) {
    const node = walked[i]!;
    if (node.id !== hits[next]) continue;
    if (layer.length > 0 && layer[0]!.node.layer !== node.layer) flush();
    const chain = [node, ...parentsOf(node)].map((n) => n.id).reverse();
    layer.push({ node, at: next, chain, place: places.get(node.id) });
    next++;
  }
  flush();
  return out;
}

/** Whether `over` was painted after `self`, two places of one node. */
export function paintedLater(over: readonly number[], self: readonly number[]): boolean {
  for (let i = 0; i < Math.max(over.length, self.length); i++) {
    const d = (over[i] ?? 0) - (self[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return true;
}
