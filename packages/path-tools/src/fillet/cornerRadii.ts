import { cornerFrames, withCorners, type CornerFrame, type CornerShape, type PolygonPath } from '@weasel-js/geom';

/** A corner to set: its flat anchor index, shape, and the radius asked of it. */
export interface CornerRadius {
  index: number;
  shape: CornerShape;
  radius: number;
}

/**
 * `path` with every corner in `targets` set, each radius clamped to the room
 * it has: an edge shared with a corner left alone gives up that corner's cut,
 * and two targets on one edge split it in proportion to what each can take.
 * So each radius stored is the one drawn.
 */
export function withCornerRadii(path: PolygonPath, targets: readonly CornerRadius[]): PolygonPath {
  const set = (radiusOf: (t: CornerRadius) => number) =>
    withCorners(path, targets.map((t) => ({ index: t.index, spec: { shape: t.shape, radius: radiusOf(t) } })));
  // With every target at zero, a frame's room is what the corners left alone leave it.
  const room = framesByIndex(cornerFrames(set(() => 0)));
  const capped = set((t) => Math.max(0, Math.min(t.radius, room.get(t.index)?.maxTrim ?? 0)));
  const drawn = framesByIndex(cornerFrames(capped));
  return set((t) => drawn.get(t.index)?.trim ?? 0);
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
