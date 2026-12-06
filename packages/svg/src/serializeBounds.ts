import { boundsOfPath, poseFrameOf, strokedBounds, type Path } from '@weasel-js/core';
import { kitStroke } from './strokeOutlineSvg';
import { corePaint } from './readPaint';
import { type Matrix, type SvgNode, type SvgStroke, IDENTITY_MATRIX } from './types';
import { textInkBox, type TextLayoutOf } from './textBounds';
import { multiply } from './transform';
import type { Rect } from '@weasel-js/geom';

/**
 * Tight bounding box around everything the tree draws, in the root's
 * coordinates — the fallback `viewBox` when the caller supplies none. A
 * node's `rotation` and a group's `transform` both move ink, so both are
 * applied here; a box taken from unrotated geometry crops the document. A
 * `hidden` node draws nothing and is left out. Live text is its box, grown
 * by its stroke, and given `layoutOf` (core's `layoutTextPose`), by the lines
 * it lays out into, which an unwrapped line can run past the box.
 */
export function svgBoundsOf(nodes: SvgNode[], layoutOf?: TextLayoutOf): Rect {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const visit = (n: SvgNode, ctm: Matrix): void => {
    if (n.hidden) return;
    if (n.kind === 'group') {
      const childCtm = n.transform ? multiply(ctm, n.transform) : ctm;
      n.children.forEach((c) => visit(c, childCtm));
      return;
    }
    const b = n.kind === 'text' ? textInkBox(n, layoutOf)
      : n.kind === 'image' ? { minX: n.x, minY: n.y, maxX: n.x + n.width, maxY: n.y + n.height }
      : pathBounds(n.path);
    const frame = n.kind === 'path' ? null : poseFrameOf(n);
    const local = frame ? multiply(ctm, frame)
      : n.rotation ? rotateAboutCenter(ctm, b, n.rotation) : ctm;
    for (const [x, y] of corners(n.kind === 'path' ? inked(n.path, b, n.stroke) : b)) {
      const px = local[0] * x + local[2] * y + local[4];
      const py = local[1] * x + local[3] * y + local[5];
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
  };
  nodes.forEach((n) => visit(n, IDENTITY_MATRIX));
  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

type Box = { minX: number; minY: number; maxX: number; maxY: number };

/** `b` grown by what `stroke` paints along `path`: width, joins, caps,
 *  alignment, per-vertex widths and marker heads. A `{ px }` length is taken
 *  at one document unit per pixel, the scale the root draws at without a `width`. */
function inked(path: Path, b: Box, stroke: SvgStroke | undefined): Box {
  if (!stroke) return b;
  // SVG draws markers under `stroke="none"` too; a stroke with no paint boxes only them.
  const paint = corePaint(stroke.paint);
  const ink = strokedBounds(path, paint ? { ...kitStroke(stroke), paint } : kitStroke(stroke), 1);
  if (!ink) return b;
  return {
    minX: Math.min(b.minX, ink.x),
    minY: Math.min(b.minY, ink.y),
    maxX: Math.max(b.maxX, ink.x + ink.width),
    maxY: Math.max(b.maxY, ink.y + ink.height),
  };
}

function corners(b: Box): [number, number][] {
  return [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]];
}

/** `ctm` composed with the same `rotate(angle cx cy)` the element emits. */
function rotateAboutCenter(
  ctm: Matrix,
  b: { minX: number; minY: number; maxX: number; maxY: number },
  angle: number,
): Matrix {
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return multiply(ctm, [c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c]);
}

export function pathBounds(path: Path): { minX: number; minY: number; maxX: number; maxY: number } {
  const b = boundsOfPath(path);
  return { minX: b.x, minY: b.y, maxX: b.x + b.width, maxY: b.y + b.height };
}
