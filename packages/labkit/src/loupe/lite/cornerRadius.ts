import type { LoupePoint } from '../lens/lensTypes';
import type { LensCorner } from './insideLens';
import type { LitePlacement } from './useLitePlacement';

/** `[x, y]` radii in px from a computed `border-*-radius`, whose percentages are of the border box; null for none given. */
function radiiOf(value: string, width: number, height: number): [number, number] | null {
  const [x, y = x] = value.trim().split(/\s+/);
  const px = (part: string | undefined, side: number) =>
    part?.endsWith('%') ? (Number.parseFloat(part) / 100) * side : Number.parseFloat(part ?? '');
  const radii: [number, number] = [px(x, width), px(y, height)];
  return radii.every(Number.isFinite) ? radii : null;
}

/**
 * The radii `bubble` clips its content to at `corner`, in its own px: its drawn corner, shrunk as the browser shrinks
 * corners that would overlap, less the border the content lies inside. Null where the browser computes none.
 */
function innerRadius(bubble: HTMLElement, corner: LensCorner): LoupePoint | null {
  const view = bubble.ownerDocument.defaultView;
  if (!view) return null;
  const style = view.getComputedStyle(bubble);
  const { offsetWidth: width, offsetHeight: height } = bubble;
  const at = (y: number, x: number) => {
    const name = `border-${y < 0 ? 'top' : 'bottom'}-${x < 0 ? 'left' : 'right'}-radius`;
    return radiiOf(style.getPropertyValue(name), width, height);
  };
  const [tl, tr, bl, br] = [at(-1, -1), at(-1, 1), at(1, -1), at(1, 1)];
  if (!tl || !tr || !bl || !br) return null;
  const fits = (side: number, a: number, b: number) =>
    side > 0 && a + b > side ? side / (a + b) : 1;
  const shrink = Math.min(
    fits(width, tl[0], tr[0]),
    fits(width, bl[0], br[0]),
    fits(height, tl[1], bl[1]),
    fits(height, tr[1], br[1]),
  );
  const [rx, ry] = corner.y < 0 ? (corner.x < 0 ? tl : tr) : corner.x < 0 ? bl : br;
  const border = (side: string) =>
    Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0;
  return {
    x: Math.max(0, rx * shrink - border(corner.x < 0 ? 'left' : 'right')),
    y: Math.max(0, ry * shrink - border(corner.y < 0 ? 'top' : 'bottom')),
  };
}

/** The radii a lens drawn as `bubble` at `placement` is clipped to at `corner`, the corner and the radii both as its host
 *  sees them, in host px. Null where the browser computes none. */
export function hostCornerRadius(
  bubble: HTMLElement,
  { scale, mirrored }: Pick<LitePlacement, 'scale' | 'mirrored'>,
  corner: LensCorner,
): LoupePoint | null {
  const drawn: LensCorner = {
    x: mirrored.x ? (corner.x < 0 ? 1 : -1) : corner.x,
    y: mirrored.y ? (corner.y < 0 ? 1 : -1) : corner.y,
  };
  const r = innerRadius(bubble, drawn);
  return r && { x: r.x / scale.x, y: r.y / scale.y };
}
