/**
 * Picks read from what a canvas painted (`geometry.picking: 'pixels'`): the
 * nodes whose paint lands near a point, custom shaders and effects included,
 * from the canvas's id frames rather than node outlines.
 */
import type { IdBuffer } from '@weasel-js/renderer';
import type { CanvasIdReadOptions } from '../extension/canvasExtension';
import type { ScenePickIds } from './scenePickIds';
import type { Rect } from '@weasel-js/geom';

/** Id frames one pick reads at most. Each read leaves out what some pixels have shown so far, so this bounds how
 *  much of the stacks under the point a pick can see; what it leaves unordered `orderOf` places. */
export const MAX_PIXEL_PICK_PASSES = 64;

type ReadIds = (
  rect: Rect,
  options?: CanvasIdReadOptions,
) => IdBuffer | null;

/**
 * Every node painted within `radius` CSS pixels (along each axis) of the
 * screen point, back-to-front, or `null` when the canvas has no
 * painted frame to read, or cannot read one at once (WebGPU). Each pixel of the square around the point is peeled
 * on its own: a read leaves out what that pixel has shown so far, until it shows nothing more, so nodes covered by
 * others are found as well: a caller can skip the topmost ones and still get what is beneath them.
 *
 * The order is the one the pixels saw: at one pixel, a node found before another was painted over it. Where
 * two pixels disagree, the one nearer the point says; `orderOf` places only nodes no pixel orders.
 */
export function pixelPickEvery(
  readIds: ReadIds,
  ids: ScenePickIds,
  screen: { x: number; y: number },
  radius: number,
  orderOf: (id: string) => number,
): string[] | null {
  const r = Math.max(0, radius);
  const stacks = peelPixels(readIds, { x: screen.x - r, y: screen.y - r, width: 2 * r, height: 2 * r }, screen);
  if (stacks === null) return null;
  const found = new Map<number, string>();
  for (const stack of stacks) {
    for (const pickId of stack) {
      if (found.has(pickId)) continue;
      const node = ids.idOfPickId(pickId);
      if (node !== null) found.set(pickId, node);
    }
  }
  if (found.size < 2) return [...found.values()];
  return backToFront(found, distinctOrdering(stacks), orderOf);
}

/**
 * What each pixel of `rect` showed, topmost first, the pixel nearest the pointer first; null with no frame
 * to read. Pixels that have shown the same ids share one read with those left out, and each takes its own next id
 * from it; a pixel is finished when that read shows it nothing. The pixels nearest the point are peeled first, so the
 * cap on reads cuts the far ones short.
 */
function peelPixels(readIds: ReadIds, rect: Rect, screen: { x: number; y: number }): number[][] | null {
  const first = readIds(rect);
  if (!first || first.width === 0 || first.height === 0) return null;
  const { width, height } = first;
  const sx = first.scaleX ?? 1, sy = first.scaleY ?? 1;
  const cx = screen.x * sx - first.x - 0.5, cy = screen.y * sy - first.y - 0.5;
  const cssX = 1 / sx, cssY = 1 / sy;
  const order = [...Array(width * height).keys()]
    .map((i) => ({ i, far: (((i % width) - cx) * cssX) ** 2 + ((Math.floor(i / width) - cy) * cssY) ** 2 }))
    .sort((a, b) => a.far - b.far)
    .map((p) => p.i);
  const stacks: number[][] = order.map(() => []);
  /** Each unfinished pixel's place in `order`, by the key of the ids it has shown. */
  const open = new Map<string, number[]>();
  order.forEach((i, at) => {
    const id = first.data[i] ?? 0;
    if (id === 0) return;
    stacks[at]!.push(id);
    const key = String(id);
    const peers = open.get(key);
    if (peers === undefined) open.set(key, [at]);
    else peers.push(at);
  });
  let reads = 1;
  while (open.size > 0 && reads < MAX_PIXEL_PICK_PASSES) {
    // The group holding the unfinished pixel nearest the point.
    let key = '';
    let nearest = Infinity;
    for (const [k, ats] of open) if (ats[0]! < nearest) { nearest = ats[0]!; key = k; }
    const group = open.get(key)!;
    open.delete(key);
    const buf = readIds(rect, { exclude: new Set(stacks[group[0]!]) });
    reads++;
    if (!buf || buf.width !== width || buf.height !== height) break;
    for (const at of group) {
      const id = buf.data[order[at]!] ?? 0;
      const stack = stacks[at]!;
      if (id === 0 || stack.includes(id)) continue;
      stack.push(id);
      const next = keyOf(stack);
      const peers = open.get(next);
      if (peers === undefined) open.set(next, [at]);
      else peers.splice(sortedIndex(peers, at), 0, at);
    }
  }
  return stacks;
}

const keyOf = (stack: readonly number[]): string => [...stack].sort((a, b) => a - b).join();

/** Where `at` goes in the ascending `list`. */
function sortedIndex(list: readonly number[], at: number): number {
  let i = 0;
  while (i < list.length && list[i]! < at) i++;
  return i;
}

/** The stacks of two or more, each once, in the order given (nearest the point first). */
function distinctOrdering(stacks: readonly (readonly number[])[]): number[][] {
  const seen = new Set<string>();
  const out: number[][] = [];
  for (const stack of stacks) {
    if (stack.length < 2) continue;
    const key = stack.join();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([...stack]);
  }
  return out;
}

/** `found`, each node after every one a stack showed beneath it, an earlier stack over a later, and by `orderOf` else. */
function backToFront(
  found: ReadonlyMap<number, string>, stacks: readonly (readonly number[])[], orderOf: (id: string) => number,
): string[] {
  const under = new Map<number, Set<number>>([...found.keys()].map((id) => [id, new Set()]));
  const isOver = (a: number, b: number, tried = new Set<number>()): boolean => {
    if (tried.has(a)) return false;
    tried.add(a);
    return under.get(a)!.has(b) || [...under.get(a)!].some((next) => isOver(next, b, tried));
  };
  for (const all of stacks) {
    const stack = all.filter((id) => found.has(id));
    for (let i = 0; i < stack.length; i++) {
      for (let j = i + 1; j < stack.length; j++) {
        if (!isOver(stack[j]!, stack[i]!)) under.get(stack[i]!)!.add(stack[j]!);
      }
    }
  }
  const left = [...found.keys()].sort((a, b) => orderOf(found.get(a)!) - orderOf(found.get(b)!));
  const out: string[] = [];
  while (left.length > 0) {
    const [next] = left.splice(left.findIndex((id) => left.every((other) => !under.get(id)!.has(other))), 1);
    out.push(found.get(next!)!);
  }
  return out;
}
