/**
 * A path stroke aligned inside or outside its edge at a width in screen pixels, which an outline would bake at the
 * document's scale, written as SVG can draw it at screen width: the path at `stroke-width="0"`, as an outlined
 * stroke is, then a copy stroked at twice the width with `vector-effect="non-scaling-stroke"`, clipped to the path
 * for an inner stroke and masked to outside it for an outer one, as `alignedTextStroke` writes text. The copy and
 * its clip or mask are marked so the parser drops them.
 */
import { boundsOfPath, dashPattern, type Path } from '@weasel-js/core';
import { fillsOpenSubpaths, pathToD, splitByClosure } from '@weasel-js/geom';
import { WEASEL_NS_PREFIX } from '../read/svgTag';
import { trimNumber } from '../geometry/transform';
import type { SvgStroke } from '../types';

const ROLE = `${WEASEL_NS_PREFIX}:role="stroke-outline"`;

/** Whether `stroke` is a uniform `{ px }` stroke aligned off its edge that a non-scaling copy draws: no per-vertex
 *  widths, nib, trim, marker, or non-finite dash, each of which only an outline draws. */
export function drawsAlignedCopy(stroke: SvgStroke | undefined): boolean {
  if (!stroke || typeof stroke.width !== 'object' || (stroke.align !== 'inner' && stroke.align !== 'outer')) return false;
  if ((stroke.vertexWidths?.length ?? 0) > 0 || stroke.nib !== undefined || stroke.trim !== undefined) return false;
  if (stroke.markerStart !== undefined || stroke.markerMid !== undefined || stroke.markerEnd !== undefined) return false;
  return stroke.dash === undefined || dashPattern(stroke.dash) !== 'non-finite';
}

/**
 * The copy drawing `stroke` along `path` on its side of the edge, and the clip or mask it is cut by, named `id`.
 * `strokeAttrs` are the stroke's own as written for a centered stroke, `transform` the path's, and `evenOdd` whether
 * the path fills by the even-odd rule, which its clip follows.
 */
export function alignedPathCopyXml(
  path: Path, stroke: SvgStroke, strokeAttrs: readonly string[], transform: string | null, evenOdd: boolean, id: string,
): string {
  const px = typeof stroke.width === 'object' ? stroke.width.px : stroke.width;
  const d = pathToD(path);
  const doubled = strokeAttrs.map((a) => (a.startsWith('stroke-width=') ? `stroke-width="${trimNumber(2 * px)}"` : a));
  const copy = (cut: string): string =>
    `<path d="${d}" fill="none" ${doubled.join(' ')} ${cut}${transform ? ` ${transform}` : ''} ${ROLE}/>`;
  const filled = path.kind === 'polygon' && !fillsOpenSubpaths(path) ? splitByClosure(path).closed : path;
  if (!filled) return stroke.align === 'inner' ? '' : copy('');
  const cutD = filled === path ? d : pathToD(filled);
  if (stroke.align === 'inner') {
    const rule = evenOdd ? ' clip-rule="evenodd"' : '';
    return `<clipPath id="${id}" ${ROLE}><path d="${cutD}"${rule}/></clipPath>${copy(`clip-path="url(#${id})"`)}`;
  }
  // Past the path and its stroke at any scale a viewer is likely to draw it at.
  const b = boundsOfPath(path);
  const pad = b.width + b.height + 2 * px;
  const box = `x="${trimNumber(b.x - pad)}" y="${trimNumber(b.y - pad)}"`
    + ` width="${trimNumber(b.width + 2 * pad)}" height="${trimNumber(b.height + 2 * pad)}"`;
  const rule = evenOdd ? ' fill-rule="evenodd"' : '';
  return `<mask id="${id}" maskUnits="userSpaceOnUse" ${box} ${ROLE}>`
    + `<rect ${box} fill="#ffffff" stroke="none"/><path d="${cutD}" fill="#000000"${rule}/></mask>${copy(`mask="url(#${id})"`)}`;
}
