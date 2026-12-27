/** The scale a dropped file is placed at, where some of its ink keeps its size on screen however far the file shrinks. */

interface Size {
  readonly width: number;
  readonly height: number;
}

/** Past any stroke's worth of zoom: ink sized in pixels measures as nothing here. */
const GEOMETRY_ALONE = 1e6;
/** The least of the geometry's own scale that room is made for pixel ink at. */
const LEAST = 1e-3;
const CLOSE = 1e-4;
const MAX_STEPS = 24;

/**
 * The largest scale, at most 1, at which a file fits `room`. `sizeAt(s)` is its size in its own units as it measures
 * drawn at scale `s`, where a `{ px }` length covers more of them the smaller `s` is. Where the pixel ink cannot fit by
 * itself, the scale the rest fits at.
 */
export function fitScale(sizeAt: (scale: number) => Size, room: Size): number {
  /** How much of the room it takes at `s`, on the axis it takes more of. */
  const taken = (s: number): number => {
    const { width, height } = sizeAt(s);
    return Math.max(width > 0 ? (width * s) / room.width : 0, height > 0 ? (height * s) / room.height : 0);
  };
  if (taken(1) <= 1) return 1;
  const geometry = sizeAt(GEOMETRY_ALONE);
  const alone = Math.min(1, geometry.width > 0 ? room.width / geometry.width : 1, geometry.height > 0 ? room.height / geometry.height : 1);
  let high = alone;
  let over = taken(high);
  if (!(over > 1 + 1e-9)) return alone;
  let low = alone * LEAST;
  let under = taken(low);
  if (!(under <= 1)) return alone;
  // The room taken is close to linear in the scale, so the line through the two ends lands on or near the answer.
  for (let i = 0; i < MAX_STEPS && 1 - under > CLOSE; i++) {
    const s = low + ((high - low) * (1 - under)) / (over - under);
    const t = taken(s);
    if (t > 1) [high, over] = [s, t];
    else [low, under] = [s, t];
  }
  return low;
}
