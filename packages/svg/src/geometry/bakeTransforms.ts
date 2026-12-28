/**
 * A group's `transform` carried down onto what it holds, the way `parseSvg`
 * collapses one at parse time: a path's geometry and paints go through it, a
 * text or image box is placed by it, and a clip moves with its group. A
 * path under a skew or an uneven scale that stretches its stroke, a rounded
 * corner, or a radial gradient keeps it as its `frame` (`framedPath`).
 */
import { boundsOfPath, poseFrameOf, transformPath } from '@weasel-js/core';
import { placeNode } from './placeBox';
import { placeTextNode } from '../textRead/readText';
import { heldIn, heldStrokeIn, needsBox, paintThroughMatrix, strokeThroughMatrix } from './paintThroughMatrix';
import { framedContentOf, withFrame } from './framedPath';
import { isIdentity, multiply } from './transform';
import { IDENTITY_MATRIX, type Matrix, type SvgNode, type SvgPaint, type SvgPathNode } from '../types';

const quiet = (): void => {};

function bake(n: SvgNode, m: Matrix): SvgNode {
  if (n.kind === 'group') {
    const { transform, ...kept } = n;
    const own = transform ? multiply(m, transform) : m;
    if (isIdentity(own)) return { ...kept, children: n.children.map((c) => bake(c, own)) };
    const { fill, stroke, ...rest } = kept;
    // A box-relative paint `own` turns or skews lands differently in each child's box, so each keeps the one it mapped.
    const ownFill = boxBound(fill, own);
    const ownStroke = boxBound(stroke?.paint, own);
    return {
      ...rest,
      children: n.children.map((c) => heldOwn(bake(c, own), ownFill, ownStroke)),
      ...(n.clip ? { clip: transformPath(n.clip, own, { expandCorners: true }) } : {}),
      ...(fill && !ownFill ? { fill: paintThroughMatrix(fill, own) } : {}),
      ...(stroke && !ownStroke ? { stroke: strokeThroughMatrix(stroke, own) } : {}),
    };
  }
  if (isIdentity(m)) return n;
  if (n.kind === 'path') return bakePath(n, m);
  const frame = poseFrameOf(n);
  const whole = frame ? multiply(m, frame) : m;
  if (n.kind === 'text') {
    const { rotation: _r, transform: _t, ...placed } = n;
    placeTextNode(placed, whole, quiet);
    return placed;
  }
  const { rotation: _r, transform: _t, ...placed } = n;
  placeNode(placed, 'image', whole, true, quiet);
  return placed;
}

const boxBound = (paint: SvgPaint | undefined, m: Matrix): boolean => paint?.kind === 'gradient' && needsBox(paint.paint, m);

/** `n` holding as its own the fill and the stroke it took from its group, where `fill` and `stroke` say. */
function heldOwn<N extends SvgNode>(n: N, fill: boolean, stroke: boolean): N {
  if (!('inherits' in n) || !n.inherits || (!fill && !stroke)) return n;
  const { inherits, ...rest } = n;
  const kept = { ...(inherits.fill && !fill ? { fill: true as const } : {}), ...(inherits.stroke && !stroke ? { stroke: true as const } : {}) };
  return (Object.keys(kept).length > 0 ? { ...rest, inherits: kept } : rest) as N;
}

/** Path `n` under `m`: its frame's content under `m` and that frame, or its own under `m` and its
 *  rotation, framed where its paints need it (`withFrame`). A stroke or gradient it took from its group
 *  is held as its own once it has a frame, since the group's is baked. */
function bakePath(n: SvgPathNode, m: Matrix): SvgPathNode {
  const local = framedContentOf(n);
  const { rotation, frame, ...rest } = n;
  const box = boundsOfPath(n.path);
  const turn = rotation ? poseFrameOf({ x: box.x, y: box.y, width: box.width, height: box.height, rotation }) : null;
  const whole = local ? multiply(m, frame!) : turn ? multiply(m, turn) : m;
  if (n.unbaked) {
    return {
      ...rest,
      path: transformPath(n.path, whole),
      fill: heldIn(paintThroughMatrix(n.fill, whole, undefined, () => box), false),
      ...(n.stroke ? { stroke: heldStrokeIn(strokeThroughMatrix(n.stroke, whole, undefined, () => box), false) } : {}),
    };
  }
  const out = withFrame(local ? { ...rest, ...local } : rest, whole);
  return out.frame ? heldOwn(out, out.fill.kind === 'gradient', true) : out;
}

/** `nodes` with every group `transform` baked into what lies under it. */
export function withTransformsBaked(nodes: readonly SvgNode[]): SvgNode[] {
  return nodes.map((n) => bake(n, IDENTITY_MATRIX));
}
