/**
 * labkit's camera as a weasel `View`, so core's viewport actions drive it.
 *
 * labkit places a world point on screen at
 * `originPx + pan + zoom * (x, yDir * y)`. A weasel `View` places one at
 * `(p - (x, y)) * scale`. Over *frame-local* coordinates — the world with `y`
 * multiplied by `yDir` — the two are the same affine map, which is all a pan
 * or a zoom about a screen point needs.
 */
import type { View } from '@weasel-js/core';
import type { Point, ViewTransform2D } from '../instrument/types';
import { normalize2DView } from '../state/view';
import { DEFAULT_FRAME, type WorldFrame } from './worldSpec';

/** The weasel `View` equal to `view` under `frame`. */
export function toCameraView(view: ViewTransform2D, frame: WorldFrame = DEFAULT_FRAME): View {
  const v = normalize2DView(view);
  return {
    x: -(frame.originPx.x + v.pan.x) / v.zoom,
    y: -(frame.originPx.y + v.pan.y) / v.zoom,
    scale: { x: v.zoom, y: v.zoom },
  };
}

/** The labkit camera equal to weasel `view` under `frame`. */
export function fromCameraView(view: View, frame: WorldFrame = DEFAULT_FRAME): ViewTransform2D {
  const zoom = view.scale.x;
  return {
    zoom,
    pan: { x: -view.x * zoom - frame.originPx.x, y: -view.y * zoom - frame.originPx.y },
  };
}

/** A frame-local point in the instrument's world, and back — the map is its
 *  own inverse. */
export function frameLocalToWorld(p: Point, frame: WorldFrame = DEFAULT_FRAME): Point {
  return { x: p.x, y: p.y * frame.yDir };
}

/** One axis of `clampZoomAbout`: its scale's magnitude held to [`min`, `max`], its sign kept, and its position moved
 *  so the screen point the step from `s0` to `s1` was anchored on stays put. */
function clampAxis(x0: number, s0: number, x1: number, s1: number, min: number, max: number) {
  const scale = Math.sign(s1) * Math.min(max, Math.max(min, Math.abs(s1)));
  if (scale === s1 || s0 === s1) return { at: x1, scale: s1 };
  // The screen point both views agree on: p / s0 + x0 = p / s1 + x1.
  const p = (x1 - x0) / (1 / s0 - 1 / s1);
  return { at: x0 + p / s0 - p / scale, scale };
}

/**
 * `next` with its zoom held to [`min`, `max`], about the screen point the step
 * from `prev` was anchored on, so a zoom that hits a bound stays anchored where
 * the pointer is. A flipped axis stays flipped. A pan (equal scales) passes through.
 */
export function clampZoomAbout(prev: View, next: View, min: number, max: number): View {
  // A pan has no anchor to rescale about, so it passes through even outside the range;
  // the next zoom brings the view back inside it.
  const x = clampAxis(prev.x, prev.scale.x, next.x, next.scale.x, min, max);
  const y = clampAxis(prev.y, prev.scale.y, next.y, next.scale.y, min, max);
  if (x.scale === next.scale.x && y.scale === next.scale.y) return next;
  return { ...next, x: x.at, y: y.at, scale: { x: x.scale, y: y.scale } };
}
