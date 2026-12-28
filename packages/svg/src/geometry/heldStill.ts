/**
 * Paints placed in the document's space, under a transform the export writes. The canvas samples such a paint in the
 * document's coordinates wherever its node is drawn, where SVG takes it through every transform around the element. So
 * whatever is put under a transform goes through `groupUnder`, which takes each of those paints back through it.
 */
import type { Paint } from '@weasel-js/core';
import { boundsOfPath, poseFrameOf } from '@weasel-js/core';
import { invert } from '@weasel-js/geom';
import type { Matrix, SvgGroupNode, SvgNode, SvgPaint, SvgTextNode } from '../types';
import { documentPaintThrough, holdsStill, inDocumentSpace, isNonUniform } from './paintThroughMatrix';
import { mapTextPaints, someTextPaint } from './textPaints';
import { isIdentity, multiply } from './transform';
import { carryUserScale } from './userScale';

type Warn = (message: string) => void;

/** `children` in a group drawn under `transform`, each paint of theirs in the document's space staying where it was. */
export function groupUnder(transform: Matrix, children: readonly SvgNode[], onWarn?: Warn): SvgGroupNode & { transform: Matrix } {
  const back = invert(transform);
  const still = back && !isIdentity(back) ? children.map((c) => documentPaintsThrough(c, back, onWarn)) : [...children];
  return { kind: 'group', transform, children: still };
}

/** `n` with each paint it draws that is placed in the document's space carried through `m`, a map of the coordinates `n`
 *  is written in, and nothing else of it moved. */
function documentPaintsThrough(n: SvgNode, m: Matrix, onWarn?: Warn): SvgNode {
  if (n.kind === 'image') return n;
  if (n.kind === 'text') {
    const at = within(poseFrameOf(n), m);
    return at ? textPaintsThrough(n, at, onWarn) : n;
  }
  const b = n.kind === 'path' && n.rotation ? boundsOfPath(n.path) : null;
  const at = within(n.kind === 'group' ? n.transform : b && poseFrameOf({ x: b.x, y: b.y, width: b.width, height: b.height, rotation: n.rotation }), m);
  if (!at) return n;
  const painted = {
    ...(n.fill ? { fill: paintThrough(n.fill, at, onWarn) } : {}),
    ...(n.stroke ? { stroke: carryUserScale(n.stroke, { ...n.stroke, paint: paintThrough(n.stroke.paint, at, onWarn) }) } : {}),
  };
  return n.kind === 'path' ? { ...n, ...painted }
    : { ...n, ...painted, children: n.children.map((c) => documentPaintsThrough(c, at, onWarn)) };
}

/** `m`, a map of the coordinates around `frame`, as one of those inside it; null where `frame` has no inverse. */
function within(frame: Matrix | null | undefined, m: Matrix): Matrix | null {
  if (!frame) return m;
  const back = invert(frame);
  return back && multiply(multiply(back, m), frame);
}

/** Whether `m` makes of `paint` what no paint of its kind is: an ellipse of a circle, or an uneven or reversed sweep. */
function bends(paint: Paint, m: Matrix): boolean {
  if (paint.kind === 'radial-gradient') return isNonUniform(m);
  return paint.kind === 'conic-gradient' && (isNonUniform(m) || m[0] * m[3] - m[1] * m[2] < 0);
}

function paintThrough(paint: SvgPaint, m: Matrix, onWarn?: Warn): SvgPaint {
  if (paint.kind !== 'gradient') return paint;
  if (paint.held) return { ...paint, held: multiply(m, paint.held) };
  if (!inDocumentSpace(paint.paint)) return paint;
  return bends(paint.paint, m) ? { ...paint, held: m } : { ...paint, paint: documentPaintThrough(paint.paint, m, onWarn) };
}

/** `node` with its paints placed in the document's space carried through `m`, a map of the element's own coordinates:
 *  held (`SvgTextNode.held`) where `m` bends one. */
export function textPaintsThrough(node: SvgTextNode, m: Matrix, onWarn?: Warn): SvgTextNode {
  const held = node.held ? multiply(m, node.held) : someTextPaint(node, (p) => inDocumentSpace(p) && bends(p, m)) ? m : undefined;
  const mapped = mapTextPaints(node, (p) => (held && holdsStill(p) ? p : documentPaintThrough(p, m, onWarn)));
  return held ? { ...mapped, held } : mapped;
}
