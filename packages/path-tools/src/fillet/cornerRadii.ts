import { cornerFrames, withCorners, type CornerFrame, type CornerShape, type PolygonPath } from '@weasel-js/geom';

/** A corner to set: its flat anchor index, shape, and the radius asked of it. */
export interface CornerRadius {
  index: number;
  /** The shape to give it. Left out, it keeps its own, or takes the fallback when it has none; a corner with
   *  none that ends up cutting nothing is then left with none. */
  shape?: CornerShape;
  /** The radius asked of it; `{ share }`, that share of the room it has with every target cleared; or `'keep'`, the
   *  cut it draws now. */
  radius: number | { share: number } | 'keep';
}

/**
 * `path` with every corner in `targets` set. A corner no target names, and one that keeps its radius, goes on
 * drawing the cut it draws now, and a radius asked for is clamped to the room those cuts leave; two that share an
 * edge split it in proportion to what each can take. Only where the kept targets leave a corner given a share no
 * room at all do they give some up to it, in the same proportion.
 *
 * Each radius asked for is stored as it is drawn. A kept corner stores more than it draws where its neighbors clamp
 * it, and goes on storing that unless it would then draw a different cut. Where no corner would draw differently, the
 * answer is `path` itself.
 */
export function withCornerRadii(path: PolygonPath, targets: readonly CornerRadius[], fallback: CornerShape): PolygonPath {
  const frames = cornerFrames(path);
  const named = framesByIndex(frames);
  const asked = new Map<number, CornerRadius>();
  for (const t of targets) {
    const frame = named.get(t.index);
    if (frame) asked.set(frame.index, t);
  }
  const write = (radiusOf: (f: CornerFrame) => number): PolygonPath => writeRadii(path, frames, asked, radiusOf, fallback);
  const cuts = cutsAsked(frames, asked, write);
  const kept = frames.filter((f) => (asked.get(f.index)?.radius ?? 'keep') === 'keep');
  const next = holdCuts(kept, cuts, (stored) => write((f) => stored.get(f.index) ?? cuts.get(f.index)!));
  return drawsAlike(frames, cornerFrames(next)) ? path : next;
}

/** How far each corner is to cut, by its frame's index. `write` answers the path with the radii it is given. */
function cutsAsked(
  frames: readonly CornerFrame[], asked: ReadonlyMap<number, CornerRadius>,
  write: (radiusOf: (f: CornerFrame) => number) => PolygonPath,
): Map<number, number> {
  const roomWithout = (cleared: (f: CornerFrame) => boolean): Map<number, number> =>
    new Map(cornerFrames(write((f) => (cleared(f) ? 0 : f.trim))).map((f) => [f.index, f.maxTrim]));
  const radiusOf = (f: CornerFrame): CornerRadius['radius'] => asked.get(f.index)?.radius ?? 'keep';
  const beside = roomWithout((f) => radiusOf(f) !== 'keep');
  const open = roomWithout((f) => asked.has(f.index));
  const want = (f: CornerFrame): number => {
    const radius = radiusOf(f);
    if (radius === 'keep') return f.trim;
    const room = beside.get(f.index)!;
    if (typeof radius === 'number') return Math.max(0, Math.min(radius, room));
    const share = radius.share * open.get(f.index)!;
    return room <= ROUNDING * open.get(f.index)! ? share : Math.min(share, room);
  };
  const drawn = new Map(cornerFrames(write(want)).map((f) => [f.index, f.trim]));
  return new Map(frames.map((f) => {
    const wanted = want(f), trim = drawn.get(f.index)!;
    return [f.index, sameLength(wanted, trim) ? wanted : trim];
  }));
}

/** The path `write` makes of the radii the `kept` corners store, each lowered to its cut in `cuts` where it would draw
 *  another. Lowering one can give the next along the contour room to grow, so it asks again until none moves. */
function holdCuts(
  kept: readonly CornerFrame[], cuts: ReadonlyMap<number, number>,
  write: (stored: ReadonlyMap<number, number>) => PolygonPath,
): PolygonPath {
  const stored = new Map(kept.map((f) => [f.index, f.spec?.radius ?? 0]));
  for (;;) {
    const next = write(stored);
    const moved = cornerFrames(next).filter((f) => {
      const cut = cuts.get(f.index)!;
      return stored.has(f.index) && stored.get(f.index) !== cut && !sameLength(f.trim, cut);
    });
    if (moved.length === 0) return next;
    for (const f of moved) stored.set(f.index, cuts.get(f.index)!);
  }
}

/** `path` with the radius `radiusOf` answers for each corner, and the shape `asked` of it. */
function writeRadii(
  path: PolygonPath, frames: readonly CornerFrame[], asked: ReadonlyMap<number, CornerRadius>,
  radiusOf: (f: CornerFrame) => number, fallback: CornerShape,
): PolygonPath {
  return withCorners(path, frames.flatMap((f) => {
    const t = asked.get(f.index);
    const radius = radiusOf(f);
    if (!t && radius === (f.spec?.radius ?? 0)) return [];
    const bare = radius <= 0 && t?.shape === undefined && !f.spec;
    return [{ index: t?.index ?? f.index, spec: bare ? null : { shape: t?.shape ?? f.spec?.shape ?? fallback, radius } }];
  }));
}

/** How far apart, as a share of their size, two lengths worked out differently can land and be the same. */
const ROUNDING = 1e-9;

const sameLength = (a: number, b: number): boolean => Math.abs(a - b) <= ROUNDING * Math.max(Math.abs(a), Math.abs(b));

/** Whether two paths of the same anchors, given as their frames, cut every corner alike. The shape of a corner that cuts
 *  nothing counts, and the slot a corner two anchors name is stored in does not. */
function drawsAlike(a: readonly CornerFrame[], b: readonly CornerFrame[]): boolean {
  return a.every((f, i) => sameLength(f.trim, b[i].trim) && Object.is(f.spec?.shape, b[i].spec?.shape));
}

/** `frames` by every flat index that names one: its anchor's, and a closing line's end on it. */
export function framesByIndex(frames: readonly CornerFrame[]): Map<number, CornerFrame> {
  const out = new Map<number, CornerFrame>();
  for (const f of frames) {
    out.set(f.index, f);
    if (f.alias !== undefined) out.set(f.alias, f);
  }
  return out;
}

/** Whether `selected` holds an anchor that names the corner at `frame`. */
export function isFrameSelected(frame: CornerFrame, selected: ReadonlySet<number>): boolean {
  return selected.has(frame.index) || (frame.alias !== undefined && selected.has(frame.alias));
}
