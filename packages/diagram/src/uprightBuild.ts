/**
 * Building a node and the parts stored under it at a pose that may be turned: the parts are laid out on the upright
 * box, stored in the root's upright frame, and only then is the root given its turn, so under a scene that composes
 * frames they inherit it. Where poses do not compose, each part is stored where it draws, so the turn goes to every
 * part as the layout places it.
 */
import { composesFrames, localizeWorldPoses, type PlacedSpec, type PoseComposition, type RectPose } from '@weasel-js/core';
import { poseFrameOf, transformPoint, type Rect } from '@weasel-js/geom';

/** `pose`'s box, without its turn or anything else a `RectPose` carries. */
export const boxOf = ({ x, y, width, height }: Rect): Rect => ({ x, y, width, height });

/** `pose` with its box replaced by `box` and every other field kept. */
export const withBox = (pose: RectPose, box: Rect): RectPose => ({ ...pose, ...boxOf(box) });

/** Where a click at `at`'s center places a `size` box whose drawn figure has its center `offset` from the box's,
 *  upright: the box moved so the figure's center lands on the click once the pose turns it. Every field of `at` but
 *  its box is kept. */
export function clickedPose(at: RectPose, size: { width: number; height: number }, offset: { x: number; y: number } = { x: 0, y: 0 }): RectPose {
  const cx = at.x + at.width / 2;
  const cy = at.y + at.height / 2;
  const box = { x: cx - size.width / 2, y: cy - size.height / 2, ...size };
  const frame = poseFrameOf({ ...at, ...box });
  const [fx, fy] = frame === null ? [cx + offset.x, cy + offset.y] : transformPoint(frame, cx + offset.x, cy + offset.y);
  return withBox(at, { ...box, x: box.x - (fx - cx), y: box.y - (fy - cy) });
}

/**
 * The specs `build` lays out at `at`, stored each in its parent's frame under `composition`. Under one that composes
 * frames, `build` is handed `at`'s upright box and the root, `rootId`, gets `at`'s other fields after the parts are
 * stored, so they turn with it; otherwise `build` is handed `at` whole.
 */
export function buildTurned<TSpec extends PlacedSpec<RectPose> & { id?: string }>(
  at: RectPose,
  rootId: string,
  composition: PoseComposition<RectPose>,
  build: (at: RectPose) => readonly TSpec[],
): TSpec[] {
  if (!composesFrames(composition)) return localizeWorldPoses(build(at), composition);
  const stored = localizeWorldPoses(build(boxOf(at)), composition);
  const { x: _x, y: _y, width: _w, height: _h, ...turn } = at;
  return stored.map((spec) => (spec.id === rootId ? { ...spec, pose: { ...spec.pose, ...turn } } : spec));
}
