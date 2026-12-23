import { boundsOfPath, poseFrameOf, strokedBounds, type Path } from '@weasel-js/core';
import { kitStroke } from './strokeOutlineSvg';
import { framedContentOf } from './framedPath';
import { type Matrix, type SvgNode, type SvgPathNode, type SvgStroke, IDENTITY_MATRIX } from './types';
import { grown, textInkBox, type Box, type TextLayoutOf } from './textBounds';
import { multiply } from './transform';
import { transformPath, type Rect } from '@weasel-js/geom';

/**
 * Tight bounding box around everything the tree draws, in the root's
 * coordinates — the fallback `viewBox` when the caller supplies none. A
 * node's `rotation` and a group's `transform` both move ink, so both are
 * applied here, and a path's `frame` is what its stroke is drawn in; a box
 * taken from unrotated geometry crops the document, and a group's `clip` cuts what its children add. A `hidden` node draws nothing
 * and is left out. Live text is its box, grown by its stroke, and given
 * `layoutOf` (`@weasel-js/text`'s `layoutTextPose`), by the lines it lays out into, which
 * an unwrapped line can run past the box.
 */
export function svgBoundsOf(nodes: SvgNode[], layoutOf?: TextLayoutOf): Rect {
  let all: Box | null = null;
  const visit = (n: SvgNode, ctm: Matrix, clip: Box | undefined): void => {
    if (n.hidden) return;
    if (n.kind === 'group') {
      const childCtm = n.transform ? multiply(ctm, n.transform) : ctm;
      const inner = n.clip ? intersect(clip, mapped(pathBounds(n.clip), childCtm)) : clip;
      if (inner !== null) for (const c of n.children) visit(c, childCtm, inner);
      return;
    }
    const ink = intersect(clip, leafBox(n, ctm, layoutOf));
    if (ink) all = all ? union(all, ink) : ink;
  };
  for (const n of nodes) visit(n, IDENTITY_MATRIX, undefined);
  const b = all as Box | null;
  if (!b) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: b.minX, y: b.minY, width: b.maxX - b.minX, height: b.maxY - b.minY };
}

/** The root-space box of what leaf `n` draws under `ctm`. A non-scaling stroke
 *  grows the path after `ctm` moves it, at its own width in root units. */
function leafBox(n: Exclude<SvgNode, { kind: 'group' }>, ctm: Matrix, layoutOf?: TextLayoutOf): Box {
  // A framed path's stroke is drawn in its frame.
  const content = n.kind === 'path' && n.frame ? framedContentOf(n) : null;
  if (content) return leafBox({ kind: 'path', ...content }, multiply(ctm, (n as SvgPathNode).frame!));
  const ink = n.kind === 'text' ? textInkBox(n, layoutOf) : null;
  const b = n.kind === 'path' ? pathBounds(n.path)
    : ink ? ink.box
    : { minX: n.x, minY: n.y, maxX: n.x + n.width, maxY: n.y + n.height };
  const frame = n.kind === 'path' ? null : poseFrameOf(n);
  const local = frame ? multiply(ctm, frame)
    : n.rotation ? rotateAboutCenter(ctm, b, n.rotation) : ctm;
  if (n.kind !== 'path') return grown(mapped(b, local), ink?.pxReach ?? 0);
  if (n.stroke && typeof n.stroke.width !== 'number') {
    const path = transformPath(n.path, local);
    return inked(path, pathBounds(path), n.stroke);
  }
  return mapped(inked(n.path, b, n.stroke), local);
}

/** The axis-aligned box around `b`'s corners through `m`. */
function mapped(b: Box, m: Matrix): Box {
  const out: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const [x, y] of corners(b)) {
    const px = m[0] * x + m[2] * y + m[4];
    const py = m[1] * x + m[3] * y + m[5];
    out.minX = Math.min(out.minX, px);
    out.minY = Math.min(out.minY, py);
    out.maxX = Math.max(out.maxX, px);
    out.maxY = Math.max(out.maxY, py);
  }
  return out;
}

/** `b` cut to `clip`, `b` itself with no clip, or null where nothing of it is left. */
function intersect(clip: Box | undefined, b: Box): Box | null {
  if (!clip) return b;
  const out = { minX: Math.max(clip.minX, b.minX), minY: Math.max(clip.minY, b.minY), maxX: Math.min(clip.maxX, b.maxX), maxY: Math.min(clip.maxY, b.maxY) };
  return out.minX <= out.maxX && out.minY <= out.maxY ? out : null;
}

const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
});

/** `b` grown by what `stroke` paints along `path`: width, joins, caps,
 *  alignment, per-vertex widths and marker heads. A `{ px }` length is taken
 *  at one document unit per pixel, the scale the root draws at without a `width`. */
function inked(path: Path, b: Box, stroke: SvgStroke | undefined): Box {
  if (!stroke) return b;
  // SVG draws markers under `stroke="none"` too; a stroke with no paint boxes only the heads with their own.
  const ink = strokedBounds(path, kitStroke(stroke), 1);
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
