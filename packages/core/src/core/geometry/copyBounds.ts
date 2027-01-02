import { multiply, poseFrameOf, type Affine } from '@weasel-js/geom';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { unionAabb } from './unionBounds';

/** The most placements measured individually. */
export const MAX_COPY_PLACES = 4096;

/** The axis-aligned box `b` covers once carried through `m`: where a copy drawn under `m` lands. */
export function carriedBounds(b: Bounds, m: Affine): Bounds | null {
  const frame = poseFrameOf(b);
  return carriedUpright(b, frame === null ? m : multiply(m, frame));
}

/** {@link carriedBounds} for a box already upright. A selection asks this for every copy of every node in it, so the
 *  corners are never put in an array; one that is not a number is passed over, as `boundsOfCoords` does. */
export function carriedUpright({ x, y, width, height }: Bounds, m: Affine): Bounds | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner & 1) === 0 ? x : x + width;
    const cy = (corner & 2) === 0 ? y : y + height;
    const px = m[0] * cx + m[2] * cy + m[4];
    const py = m[1] * cx + m[3] * cy + m[5];
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  return minX <= maxX && minY <= maxY ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : null;
}

/** Copy bounds, in paint order, with the authored box left out. Above the placement limit, returns one
 *  conservative box by carrying the inner extent through one level at a time. */
export function copyBoundsAtLevels(
  authored: Bounds,
  levels: readonly (readonly Affine[])[],
  exact: (copy: Affine) => Bounds | null = (copy) => carriedBounds(authored, copy),
): Bounds[] {
  const places = levels.reduce((count, copies) => count * (copies.length + 1), 1);
  if (places <= MAX_COPY_PLACES) {
    let transforms: Affine[] = [[1, 0, 0, 1, 0, 0]];
    for (const copies of levels) {
      transforms = transforms.flatMap((parent) => [parent, ...copies.map((copy) => multiply(parent, copy))]);
    }
    return transforms.slice(1).flatMap((copy) => exact(copy) ?? []);
  }
  let box = authored;
  for (let i = levels.length - 1; i >= 0; i--) {
    box = unionAabb([box, ...levels[i]!.map((copy) => carriedBounds(box, copy))]) ?? box;
  }
  return [box];
}
