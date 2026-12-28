/**
 * A stroke's mid markers where the kit puts them, for a path whose line as written would put them elsewhere.
 *
 * SVG draws a mid marker on every interior vertex of the path data, pointing along the bisector of the
 * directions in and out of it. The kit draws one per authored vertex: on a vertex whose corner is cut, halfway
 * along the cut, where the cut's data has two vertices or more. So such a stroke's mid markers are drawn by a
 * path of their own, whose interior vertices are the kit's sites, each entered and left along the direction the
 * kit points its head.
 */

import { PathBuilder, resolveCornersWithSources, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { markerPlacements } from '@weasel-js/stroke';
import type { SvgStroke } from '../types';

const INK = { kind: 'solid', color: '#000' } as const;

/** Whether `stroke`'s mid markers on `path` fall where its written line would not put them: a corner is cut. */
export function midsNeedOwnPath(path: Path, stroke: SvgStroke | undefined): boolean {
  return stroke?.markerMid !== undefined && path.kind === 'polygon' && resolveCornersWithSources(path).anchorSources !== null;
}

/**
 * A path whose interior vertices are `stroke`'s mid sites on `path`, as the kit places them, each reached and
 * left along its head's direction, so SVG's marker-mid draws the kit's heads there. Null with no site.
 */
export function midSitesPath(path: Path, stroke: SvgStroke): Path | null {
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  const kit: Stroke = { paint: INK, width, markerMid: stroke.markerMid, trim: stroke.trim };
  const sites = markerPlacements(path, kit, width, undefined);
  if (sites.length === 0) return null;
  const o = path.kind === 'polygon' ? path.origin : undefined;
  const pts = sites.map(({ x, y, angle }) => ({
    x: x + (o?.x ?? 0), y: y + (o?.y ?? 0), ux: Math.cos(angle), uy: Math.sin(angle),
  }));
  const b = new PathBuilder();
  const first = pts[0]!;
  b.moveTo(first.x - first.ux, first.y - first.uy).lineTo(first.x, first.y);
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1]!, z = pts[k]!;
    // A curve's tangent at each end is along its control point there, wherever it goes between.
    const h = Math.max(1, Math.hypot(z.x - a.x, z.y - a.y) / 3);
    b.curveTo(a.x + a.ux * h, a.y + a.uy * h, z.x - z.ux * h, z.y - z.uy * h, z.x, z.y);
  }
  const last = pts[pts.length - 1]!;
  return b.lineTo(last.x + last.ux, last.y + last.uy).build();
}
