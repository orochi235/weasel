import { strokeScale } from '../properties/lengths';
import { readProperty } from '../properties/properties';
/** A `<marker>`'s viewport: where `markerWidth` and `markerHeight` place its content, and what `overflow` clips of it. */
import { boundsOfPath, pathContainsRect, type PolygonPath, type Rect } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { strokedBounds } from '@weasel-js/core';
import type { MarkerDrawing, Stroke } from '@weasel-js/paint';
import { declaredOf, styleValue, type StyleContext } from '../cascade/cascade';
import { markerPaint } from './markerAttrs';
import { ownOf } from '../cascade/own';
import type { GradientTable } from '../paint/readGradients';
import type { Matrix } from '../types';
import type { BoxOf } from '../geometry/paintThroughMatrix';

/** How much a marker scales its content, and its viewport's rect in the content's coordinates. */
export interface MarkerFit {
  sx: number;
  sy: number;
  viewport: Rect;
}

/** Where a marker leaves the margin of a `preserveAspectRatio` alignment, as a fraction of it before the content. */
const ALIGNED = { Min: 0, Mid: 0.5, Max: 1 } as const;
type Align = keyof typeof ALIGNED;

/** `el`'s content fitted from its view box `vb`, which has an area, to a viewport `width` by `height`, by its `preserveAspectRatio`. */
export function fitMarker(el: Element, width: number, height: number, vb: Rect | undefined): MarkerFit {
  if (!vb) return { sx: 1, sy: 1, viewport: { x: 0, y: 0, width, height } };
  const par = el.getAttribute('preserveAspectRatio')?.trim() ?? '';
  let sx = width / vb.width;
  let sy = height / vb.height;
  if (par.startsWith('none')) return { sx, sy, viewport: vb };
  sx = sy = par.endsWith('slice') ? Math.max(sx, sy) : Math.min(sx, sy);
  const [alignX, alignY] = (/^x(Min|Mid|Max)Y(Min|Mid|Max)/.exec(par)?.slice(1) ?? ['Mid', 'Mid']) as [Align, Align];
  const w = width / sx;
  const h = height / sy;
  return { sx, sy, viewport: { x: vb.x - (w - vb.width) * ALIGNED[alignX], y: vb.y - (h - vb.height) * ALIGNED[alignY], width: w, height: h } };
}

/** The axes a marker clips its content to its viewport along. */
export interface ClippedAxes { readonly x: boolean; readonly y: boolean }

/** The axes marker `el` clips along: both where it says nothing, as a browser's own stylesheet has every marker do. */
export function clippedAxes(el: Element): ClippedAxes {
  if (declaredOf(el, 'overflow') === null) return { x: true, y: true };
  const own = ownOf(el, 'marker', 'overflow');
  return { x: own?.x === 'hidden', y: own?.y === 'hidden' };
}

/** One shape in a marker: its path in marker units, and its style, matrix, and opacity. */
export interface MarkerPart {
  element: Element;
  path: PolygonPath;
  style: StyleContext;
  m: Matrix;
  alpha: number;
  /** Its box in its own coordinates, before `m`. */
  box: BoxOf;
}

/** The outline a marker part is drawn with, in marker units: its own transforms scale it as they do its shape. */
export function partOutline(
  { element, style, m, alpha }: MarkerPart, gradients: GradientTable, onWarn: (m: string) => void,
): Required<NonNullable<MarkerDrawing['outline']>> | false {
  const paint = markerPaint(style, 'stroke', gradients, onWarn, alpha);
  const width = (readProperty('stroke-width', style['stroke-width'], onWarn, undefined, (unit) => strokeScale(element, unit)) ?? 1) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  return paint !== 'none' && width > 0 ? { width, paint } : false;
}

const grown = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by });

/** The box `part` inks, outlined `width` wide: its caps, joins, and miters as its own style draws them, SVG's
 *  initial butt caps, miter joins, and miter limit of 4 where it states none. */
function inkOf(part: MarkerPart, width: number): Rect {
  const box = boundsOfPath(part.path);
  if (!(width > 0)) return box;
  const stroke: Stroke = {
    paint: { kind: 'solid', color: '#000' }, width,
    cap: styleValue(part.style, 'stroke-linecap', quiet) ?? 'butt',
    join: styleValue(part.style, 'stroke-linejoin', quiet) ?? 'miter',
    miterLimit: styleValue(part.style, 'stroke-miterlimit', quiet) ?? 4,
  };
  return strokedBounds(part.path, stroke, 1) ?? box;
}
const quiet = (): void => {};

/** `viewport` with each axis `clips` leaves open run `by` past what `ink` covers. */
function openedTo(viewport: Rect, clips: ClippedAxes, ink: Rect, by: number): Rect {
  const open = grown(ink, by);
  return {
    ...(clips.x ? { x: viewport.x, width: viewport.width } : { x: open.x, width: open.width }),
    ...(clips.y ? { y: viewport.y, height: viewport.height } : { y: open.y, height: open.height }),
  };
}

/**
 * What shows of `parts` inside `viewport` along the axes `clips` names: a part inside it as it is, a filled one that reaches past it cut there, and
 * none of one wholly outside. `onOverrun` hears of an outlined part that reaches past, which is kept whole, as cutting
 * its path would draw the outline along the cut.
 */
export function partsWithin(
  parts: readonly MarkerPart[], viewport: Rect, clips: ClippedAxes, gradients: GradientTable, onOverrun: () => void,
): MarkerPart[] {
  const slack = 1e-4 * Math.max(viewport.width, viewport.height);
  return parts.flatMap((part): MarkerPart[] => {
    const outline = partOutline(part, gradients, quiet);
    const ink = inkOf(part, outline ? outline.width : 0);
    const shown = openedTo(viewport, clips, ink, slack);
    if (pathContainsRect({ kind: 'rect', ...grown(shown, slack) }, ink)) return [part];
    const apart = ink.x >= shown.x + shown.width || ink.y >= shown.y + shown.height
      || ink.x + ink.width <= shown.x || ink.y + ink.height <= shown.y;
    if (apart) return [];
    if (outline) {
      onOverrun();
      return [part];
    }
    const fillRule = styleValue(part.style, 'fill-rule') ?? part.path.fillRule;
    const path = pathIntersect({ ...part.path, fillRule }, { kind: 'rect', ...shown });
    return path.commands.length > 0 ? [{ ...part, path }] : [];
  });
}
