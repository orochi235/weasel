import { cornerFrames, withCorners, type CornerFrame, type CornerShape, type PolygonPath } from '@weasel-js/geom';

/** A corner to set: its flat anchor index, shape, and the radius asked of it. */
export interface CornerRadius {
  index: number;
  /** The shape to give it. Left out, it keeps its own, or takes the fallback when it has none; a corner with
   *  none that ends up cutting nothing is then left with none. */
  shape?: CornerShape;
  /** The radius asked of it, or `{ share }`: that share of the room it has with every target cleared. */
  radius: number | { share: number };
}

/**
 * `path` with every corner in `targets` set, each radius clamped to the room
 * it has: an edge shared with a corner left alone gives up that corner's cut,
 * and two targets on one edge split it in proportion to what each can take.
 * So each radius stored is the one drawn.
 */
export function withCornerRadii(path: PolygonPath, targets: readonly CornerRadius[], fallback: CornerShape): PolygonPath {
  const now = framesByIndex(cornerFrames(path));
  const shapeOf = (t: CornerRadius): CornerShape => t.shape ?? now.get(t.index)?.spec?.shape ?? fallback;
  const set = (radiusOf: (t: CornerRadius) => number) => withCorners(path, targets.map((t) => {
    const radius = radiusOf(t);
    const bare = radius <= 0 && t.shape === undefined && !now.get(t.index)?.spec;
    return { index: t.index, spec: bare ? null : { shape: shapeOf(t), radius } };
  }));
  // With every target at zero, a frame's room is what the corners left alone leave it.
  const room = framesByIndex(cornerFrames(set(() => 0)));
  const roomOf = (t: CornerRadius): number => room.get(t.index)?.maxTrim ?? 0;
  const capped = set((t) => {
    const want = typeof t.radius === 'number' ? t.radius : t.radius.share * roomOf(t);
    return Math.max(0, Math.min(want, roomOf(t)));
  });
  const drawn = framesByIndex(cornerFrames(capped));
  return set((t) => drawn.get(t.index)?.trim ?? 0);
}

/** Whether `a` and `b` store the same corner specs, a slot left empty and a null alike. */
export function sameCorners(a: PolygonPath, b: PolygonPath): boolean {
  const n = Math.max(a.corners?.length ?? 0, b.corners?.length ?? 0);
  for (let i = 0; i < n; i++) {
    const x = a.corners?.[i] ?? null, y = b.corners?.[i] ?? null;
    if (x === y) continue;
    if (!x || !y || x.radius !== y.radius || !Object.is(x.shape, y.shape)) return false;
  }
  return true;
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
