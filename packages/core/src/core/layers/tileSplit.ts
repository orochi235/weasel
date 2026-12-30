/**
 * Baking a layer's tiles under a frame budget: a tile whose bake would pass what the frame has left
 * is baked in parts over several frames, each part culled and clipped to its own square of texels.
 */
import type { GlMat3 } from '@weasel-js/geom';
import { viewToMat3, type DrawCommand, type TileBake, type TileTexture } from '@weasel-js/renderer';
import type { PlaneTileKey, TileBox } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';

/** What a host bakes tiles with: a renderer's `tiles`. */
export interface TileBaker {
  canBake?(commands: readonly DrawCommand[]): boolean;
  canDrawClipped?(commands: readonly DrawCommand[]): boolean;
  bake(commands: readonly DrawCommand[], size: number, view?: GlMat3, dpr?: number): TileTexture | null;
  /** Start a tile baked over several calls, or null where the context is lost. */
  begin(size: number, view?: GlMat3, dpr?: number): TileBake | null;
  release(tile: TileTexture): void;
  idle(): void;
  readonly bytes: number;
  readonly generation: number;
}

/** Texels past each edge of a tile that it bakes, so bilinear sampling at a seam reads its neighbor's content. */
export const GUTTER = 1;
/** A part is never split below this share of its tile's side. */
const MIN_PART = 1 / 16;
/** At a level whose cost is not known yet, the first part baked is this share of the tile's side. */
const PROBE_PART = 1 / 4;
/** How far one part's measure lowers a level's cost, at most. */
const DECAY = 0.75;
/** What a part may cost even when the frame has nothing left, so a bake always moves. */
const FLOOR_MS = 2;

type Box = readonly [number, number, number, number];
type Draw = (view: View, dims: LayerDims) => DrawCommand[];
interface Scheme { boundsOf(k: PlaneTileKey): Float64Array; texelsPerUnit(k: PlaneTileKey): number; idOf(k: PlaneTileKey): string }

/** The camera `key` is baked through: world → its CSS pixels, gutter included. */
function viewOf(scheme: Scheme, key: PlaneTileKey, dpr: number): View {
  const b = scheme.boundsOf(key);
  const k = scheme.texelsPerUnit(key);
  return { x: b[0]! - GUTTER / k, y: b[1]! - GUTTER / k, scale: { x: k / dpr, y: k / dpr } };
}

/** What baking costs at a level, in milliseconds: `fixed` for any part, however small, and `rate` a texel past it. */
interface Cost {
  fixed: number;
  rate: number;
  /** The size of the part `rate` was measured on. */
  at: number;
  /** The last part baked: its texels, and what it cost. */
  last: { texels: number; ms: number };
}

/** `was` after a part of `texels` that cost `ms`. One size of part cannot tell the fixed cost from the rest, so it
 *  all counts as the rate until a part of another size says otherwise. */
function learn(was: Cost | undefined, texels: number, ms: number): Cost {
  const last = { texels, ms };
  if (!was) return { fixed: 0, rate: ms / texels, at: texels, last };
  let fixed = Math.min(was.fixed, ms);
  if (texels !== was.last.texels) {
    const [small, large] = texels < was.last.texels ? [last, was.last] : [was.last, last];
    const slope = Math.max(0, (large.ms - small.ms) / (large.texels - small.texels));
    fixed = Math.max(0, Math.min(small.ms - slope * small.texels, large.ms));
  }
  const rate = (ms - fixed) / texels;
  // A cheap part lowers the measure slowly: the next one may land where the layer is dense.
  const kept = Math.max(0, was.rate + (was.fixed - fixed) / was.at) * DECAY;
  return rate >= kept ? { fixed, rate, at: texels, last } : { fixed, rate: kept, at: was.at, last };
}

/** One layer's bakes: what each level has cost, and the tile being baked in parts. */
export interface TileBakes {
  /** Bake `key`, or more of it, until `deadline`: the tile once it is whole, else null. `frame` numbers
   *  the caller's frames: a tile part-baked and asked for in this frame or the one before keeps its
   *  place over `key`, which bakes only whole. */
  bake(key: PlaneTileKey, draw: Draw, deadline: number, frame: number, first?: boolean, dpr?: number): TileTexture | null;
  /** Close `frame`: throw away a part-baked tile asked for in neither it nor the one before. */
  prune(frame: number): void;
  /** Throw away a tile part-baked under any of `boxes`, in world units, or under anything for `'all'`:
   *  the key of the tile thrown away, whose next bake starts over from the edited content, or null. */
  damaged(boxes: 'all' | readonly TileBox[], reachTexels?: (box: TileBox) => number): PlaneTileKey | null;
  /** A tile is part-baked: another frame is owed. */
  readonly inFlight: boolean;
  dispose(): void;
}

/** `dropped` hears of each bake request that leaves no tile or part in flight: its next bake starts over. */
export function createTileBakes(
  baker: TileBaker, scheme: Scheme, tilePx: number, clock: () => number, dropped?: (key: PlaneTileKey) => void,
): TileBakes {
  const size = tilePx + 2 * GUTTER;
  const area = size * size;
  const costs = new Map<number, Cost>();
  /** What a part at level `z` is likely to cost: by its own level's measure, else the nearest level's, a texel
   *  a level coarser covering four times the world. */
  const costAt = (z: number): Pick<Cost, 'fixed' | 'rate'> | undefined => {
    const own = costs.get(z);
    if (own !== undefined) return own;
    let best: Pick<Cost, 'fixed' | 'rate'> | undefined, gap = Infinity;
    for (const [at, c] of costs) {
      if (Math.abs(at - z) < gap) [best, gap] = [{ fixed: c.fixed, rate: c.rate * 4 ** (at - z) }, Math.abs(at - z)];
    }
    return best;
  };
  let part: { id: string; key: PlaneTileKey; bake: TileBake | null; todo: Box[]; frame: number } | null = null;

  const timed = <T>(z: number, texels: number, run: () => T): T => {
    const t0 = clock();
    const out = run();
    costs.set(z, learn(costs.get(z), texels, clock() - t0));
    return out;
  };
  const cancel = () => {
    const was = part;
    part = null;
    if (!was) return;
    was.bake?.cancel();
    dropped?.(was.key);
  };

  return {
    bake(key, draw, deadline, frame, first = true, dpr = 1) {
      const id = scheme.idOf(key);
      const drop = () => {
        dropped?.(key);
        return null;
      };
      // A tile part-baked and still wanted keeps its place, though another is asked for first while a pan
      // uncovers it: that one may only bake whole.
      const yields = part !== null && part.id !== id && wanted(part, frame);
      if (part && part.id !== id && !yields) cancel();
      if (!part || yields) {
        const cost = costAt(key.z);
        const fits = cost !== undefined && cost.fixed + cost.rate * area <= Math.max(deadline - clock(), first && !yields ? FLOOR_MS : 0);
        if (cost !== undefined && (fits || (first && !yields && !worthCutting(cost, area)))) {
          return timed(key.z, area, () => baker.bake(drawn(scheme, size, key, draw, [0, 0, size, size], dpr), size, viewToMat3(viewOf(scheme, key, dpr)), dpr)) ?? drop();
        }
        if (yields) return drop();
        part = { id, key, bake: null, todo: [[0, 0, size, size]], frame };
      }
      const p = part!;
      p.frame = frame;
      let did = 0;
      while (p.todo.length > 0) {
        const box = nextPart(p.todo, size, costAt(key.z), () => Math.max(deadline - clock(), first && did === 0 ? FLOOR_MS : 0), first && did === 0);
        if (!box) break;
        const texels = (box[2] - box[0]) * (box[3] - box[1]);
        let ok: boolean;
        try {
          const bake = p.bake ??= baker.begin(size, viewToMat3(viewOf(scheme, key, dpr)), dpr);
          if (!bake) {
            cancel();
            return null;
          }
          const [x0, y0, x1, y1] = box;
          ok = timed(key.z, texels, () => bake.draw(drawn(scheme, size, key, draw, box, dpr),
            { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }));
        } catch (error) {
          cancel();
          throw error;
        }
        if (!ok) {
          cancel();
          return null;
        }
        did++;
        if (clock() >= deadline) break;
      }
      if (p.todo.length > 0) {
        if (!p.bake) cancel();
        return null;
      }
      part = null;
      try {
        return p.bake?.finish() ?? drop();
      } catch (error) {
        drop();
        throw error;
      }
    },
    damaged(boxes, reachTexels) {
      if (!part) return null;
      const { key } = part;
      // The bake covers the tile's gutter too, so damage there reaches it.
      const b = scheme.boundsOf(key);
      const unit = 1 / scheme.texelsPerUnit(key);
      const meets = (d: TileBox): boolean => {
        const g = (GUTTER + (reachTexels?.(d) ?? 0)) * unit;
        return d[0]! < b[2]! + g && d[2]! > b[0]! - g && d[1]! < b[3]! + g && d[3]! > b[1]! - g;
      };
      if (boxes !== 'all' && !boxes.some(meets)) return null;
      cancel();
      return key;
    },
    prune(frame) {
      if (part && !wanted(part, frame)) cancel();
    },
    get inFlight() { return part !== null; },
    dispose: cancel,
  };
}

function drawn(scheme: Scheme, size: number, key: PlaneTileKey, draw: Draw, box: Box, dpr: number): DrawCommand[] {
  const k = scheme.texelsPerUnit(key);
  const tileView = viewOf(scheme, key, dpr);
  const [x0, y0, x1, y1] = box;
  const whole = x0 === 0 && y0 === 0 && x1 === size && y1 === size;
  const view: View = whole ? tileView : { x: tileView.x + x0 / k, y: tileView.y + y0 / k, scale: tileView.scale };
  const cmds = draw(view, { width: (x1 - x0) / dpr, height: (y1 - y0) / dpr, dpr, bake: true });
  return [{ kind: 'group', transform: viewToMat3(tileView), children: cmds }];
}

function nextPart(
  todo: Box[], size: number, cost: Pick<Cost, 'fixed' | 'rate'> | undefined, remaining: () => number, first: boolean,
): Box | undefined {
  while (todo.length > 0) {
    const box = todo.pop()!;
    const w = box[2] - box[0], h = box[3] - box[1];
    const est = cost === undefined ? (w > size * PROBE_PART ? Infinity : 0) : cost.fixed + cost.rate * w * h;
    const left = remaining();
    if (est > left && w > size * MIN_PART && Math.min(w, h) > 1 && (cost === undefined || worthCutting(cost, w * h))) {
      todo.push(...quarters(box).reverse());
      continue;
    }
    if (first || est <= left) return box;
    todo.push(box);
    return undefined;
  }
  return undefined;
}

/** A part-baked tile asked for in `frame` or the one before it. */
function wanted(part: { frame: number }, frame: number): boolean {
  return part.frame >= frame - 1;
}

/** Whether cutting a part of `texels` makes its pieces much cheaper: not once the cost every piece pays again is most of it. */
function worthCutting(cost: Pick<Cost, 'fixed' | 'rate'>, texels: number): boolean {
  return cost.rate * texels > cost.fixed;
}

/** `box` cut into four at its middle, in reading order. */
function quarters([x0, y0, x1, y1]: Box): Box[] {
  const mx = Math.floor((x0 + x1) / 2), my = Math.floor((y0 + y1) / 2);
  return [[x0, y0, mx, my], [mx, y0, x1, my], [x0, my, mx, y1], [mx, my, x1, y1]];
}
