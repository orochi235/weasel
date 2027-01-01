import type { LoupePoint } from '../lens/lensTypes';
import type { LensCorner } from './insideLens';
import type { LitePlacement } from './useLitePlacement';

function radiusParts(value: string): readonly [string, string] {
  const css = value.trim();
  let depth = 0;
  for (const [i, char] of [...css].entries()) {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (depth === 0 && /\s/.test(char)) return [css.slice(0, i), css.slice(i).trim()];
  }
  return [css, css];
}

function resolveLength(doc: Document, part: string, side: number): number {
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:%|px)?$/.test(part)) {
    const amount = Number.parseFloat(part);
    return part.endsWith('%') ? (amount * side) / 100 : amount;
  }
  if (!part.includes('(') || !doc.body || !doc.defaultView) return NaN;
  const box = doc.createElement('div');
  const measure = doc.createElement('div');
  box.style.cssText = `all: initial !important; position: fixed !important; visibility: hidden !important; width: ${side}px !important`;
  measure.style.cssText = 'all: initial !important; display: block !important';
  measure.style.setProperty('width', part, 'important');
  if (!measure.style.width) return NaN;
  box.append(measure);
  doc.body.append(box);
  try {
    return Number.parseFloat(doc.defaultView.getComputedStyle(measure).width);
  } finally {
    box.remove();
  }
}

/** Computed radii are length-percentages of the border box on their respective axes. */
function radiiOf(
  doc: Document,
  value: string,
  width: number,
  height: number,
): [number, number] | null {
  const [x, y] = radiusParts(value);
  const radii: [number, number] = [resolveLength(doc, x, width), resolveLength(doc, y, height)];
  return radii.every(Number.isFinite) ? radii : null;
}

/**
 * The radii `bubble` clips its content to at `corner`, in its own px: its drawn corner, shrunk as the browser shrinks
 * corners that would overlap, less the border the content lies inside. Null where the browser computes none.
 */
function innerRadius(bubble: HTMLElement, corner: LensCorner): LoupePoint | null {
  const doc = bubble.ownerDocument;
  const view = doc.defaultView;
  if (!view) return null;
  const style = view.getComputedStyle(bubble);
  const { offsetWidth: width, offsetHeight: height } = bubble;
  const at = (y: number, x: number) => {
    const name = `border-${y < 0 ? 'top' : 'bottom'}-${x < 0 ? 'left' : 'right'}-radius`;
    return radiiOf(doc, style.getPropertyValue(name), width, height);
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
