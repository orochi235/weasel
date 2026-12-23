/**
 * Picks read from what a canvas painted (`geometry.picking: 'pixels'`): the
 * nodes whose paint lands near a point, custom shaders and effects included,
 * from the canvas's id frames rather than node outlines.
 */
import type { IdBuffer } from '@weasel-js/renderer';
import type { CanvasIdReadOptions } from './canvasExtension';
import type { ScenePickIds } from './scenePickIds';
import type { Rect } from '@weasel-js/geom';

/** Id frames one reading of a pick draws at most. Each leaves out every node the ones
 *  before it found, so this bounds how deep a stack a pick can see. */
export const MAX_PIXEL_PICK_PASSES = 64;

type ReadIds = (
  rect: Rect,
  options?: CanvasIdReadOptions,
) => IdBuffer | null;

/**
 * Every node painted within `radius` CSS pixels (along each axis) of the
 * screen point, back-to-front, or `null` when the canvas has no
 * painted frame to read, or cannot read one at once (WebGPU). Each pass reads the square around the point with
 * every node found so far left out, until one finds nothing new, so nodes
 * covered by others are found as well: a caller can skip the topmost ones
 * and still get what is beneath them.
 *
 * The order is the one the passes saw: at one pixel, a node found before another was painted over it. Where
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
  const passes = peel(readIds, { x: screen.x - r, y: screen.y - r, width: 2 * r, height: 2 * r });
  if (passes === null) return null;
  const found = new Map<number, string>();
  for (const buf of passes) {
    for (const pickId of buf.data) {
      if (pickId === 0 || found.has(pickId)) continue;
      const node = ids.idOfPickId(pickId);
      if (node !== null) found.set(pickId, node);
    }
  }
  if (found.size < 2) return [...found.values()];
  // A pass leaves out what any earlier pixel showed, so only a read of the point alone sees its whole stack.
  const atPoint = r > 0 ? peel(readIds, { x: screen.x, y: screen.y, width: 0, height: 0 }) ?? [] : passes;
  const stacks = r > 0 ? [...stacksOf(atPoint, null), ...stacksOf(passes, atPoint[0] ?? null)] : stacksOf(passes, null);
  return backToFront(found, stacks, orderOf);
}

/** The id frames of `rect`, each without every node the ones before it showed, or null with none to read. */
function peel(readIds: ReadIds, rect: Rect): IdBuffer[] | null {
  const exclude = new Set<number>();
  const passes: IdBuffer[] = [];
  while (passes.length < MAX_PIXEL_PICK_PASSES) {
    const buf = readIds(rect, exclude.size > 0 ? { exclude } : undefined);
    if (!buf || buf.width === 0 || buf.height === 0) return passes.length === 0 ? null : passes;
    const before = exclude.size;
    for (const pickId of buf.data) if (pickId !== 0) exclude.add(pickId);
    if (exclude.size === before) break;
    passes.push(buf);
  }
  return passes;
}

/** What each pixel of `passes` showed, topmost first, the pixel nearest `point` (by default their middle) first. */
function stacksOf(passes: readonly IdBuffer[], point: { x: number; y: number } | null): number[][] {
  const first = passes[0];
  if (first === undefined) return [];
  const { width, height } = first;
  const cx = point ? point.x - first.x : (width - 1) / 2;
  const cy = point ? point.y - first.y : (height - 1) / 2;
  const seen = new Set<string>();
  const out: { stack: number[]; far: number }[] = [];
  for (let i = 0; i < width * height; i++) {
    const stack = passes.map((buf) => buf.data[i] ?? 0).filter((pickId) => pickId !== 0);
    if (stack.length > 1) out.push({ stack, far: ((i % width) - cx) ** 2 + (Math.floor(i / width) - cy) ** 2 });
  }
  out.sort((a, b) => a.far - b.far);
  return out.map((o) => o.stack).filter((stack) => {
    const key = stack.join();
    return !seen.has(key) && seen.add(key);
  });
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
