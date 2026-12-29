/**
 * A group's `transform` carried down onto what it holds, the way `parseSvg`
 * collapses one at parse time: a path's geometry and paints go through it, a
 * text or image box is placed by it, or hidden by one with no inverse, and a clip moves with its group. A
 * path under a skew or an uneven scale that stretches its stroke, a rounded
 * corner, or a radial gradient keeps it as its `frame` (`framedPath`).
 */
import { boundsOfPath, poseFrameOf, transformPath } from '@weasel-js/core';
import { poseMovedBy, poseOfBox } from './placeBox';
import { placeBoxNode } from './placeBoxNode';
import type { SvgDraftPose } from '../unpack/draftPose';
import { heldIn, heldStrokeIn, needsBox, paintThroughMatrix, strokeThroughMatrix } from './paintThroughMatrix';
import { framedContentOf, withFrame } from './framedPath';
import { isIdentity, multiply } from './transform';
import { corePaint, coreStroke } from '../paint/readPaint';
import { sceneMetaOf } from '../meta/sceneMeta';
import { getOwn } from '@weasel-js/registry';
import { IDENTITY_MATRIX, type Matrix, type SvgGroupNode, type SvgNode, type SvgImageNode, type SvgPaint, type SvgPathNode, type SvgStroke, type SvgTextNode } from '../types';

/** What is in force around a node once every group above it is baked: the paint one that sets none of its own takes, and
 *  whether a transform has moved anything on the way, without which every paint a node inherits is the one it holds. */
interface InForce { fill?: SvgPaint; stroke?: SvgStroke; moved: boolean }

/** `n` under `m`, the transforms above it, with `around` in force. */
function bake(n: SvgNode, m: Matrix, around: InForce): SvgNode {
  if (n.kind !== 'group') return inheriting(isIdentity(m) ? n : bakeLeaf(n, m), around);
  const { transform, ...kept } = n;
  const own = transform ? multiply(m, transform) : m;
  const moves = !isIdentity(own);
  const group = moves ? throughGroup(kept, own) : kept;
  const moved = around.moved || moves;
  const within: InForce = { fill: group.fill ?? around.fill, stroke: group.stroke ?? around.stroke, moved };
  return { ...inheriting(group, { ...around, moved }), children: n.children.map((c) => bake(c, own, within)) };
}

/** What group `n` holds of its own through `m`. A box-relative paint `m` turns or skews lands differently in each child's
 *  box, so the group states none and each child keeps the one it mapped. */
function throughGroup({ fill, stroke, clip, ...rest }: SvgGroupNode, m: Matrix): SvgGroupNode {
  return {
    ...rest,
    ...(sceneMetaOf(rest)?.box !== undefined ? { boxFrame: rest.boxFrame ? multiply(m, rest.boxFrame) : m } : {}),
    ...(clip ? { clip: transformPath(clip, m, { expandCorners: true }) } : {}),
    ...(fill && !boxBound(fill, m) ? { fill: paintThroughMatrix(fill, m) } : {}),
    ...(stroke && !boxBound(stroke.paint, m) ? { stroke: strokeThroughMatrix(stroke, m) } : {}),
  };
}

function bakeLeaf(n: Exclude<SvgNode, SvgGroupNode>, m: Matrix): SvgNode {
  if (n.kind === 'path') return bakePath(n, m);
  if (n.unbaked) return bakeCollapsed(n, n.unbaked, m);
  const { rotation: _r, transform: _t, ...placed } = n;
  const frame = poseFrameOf(n);
  return placeBoxNode(placed, frame ? multiply(m, frame) : m) ? placed : { ...n, hidden: true };
}

/** `n`, collapsed by an animated transform, under `m`, with the `unbaked` pose its samples start from. */
function bakeCollapsed(n: SvgTextNode | SvgImageNode, unbaked: SvgDraftPose, m: Matrix): SvgNode {
  const { rotation: _r, transform: _t, ...rest } = n;
  const frame = poseFrameOf(unbaked);
  const grown: SvgTextNode | SvgImageNode = { ...rest, x: unbaked.x, y: unbaked.y, width: unbaked.width, height: unbaked.height };
  if (!placeBoxNode(grown, frame ? multiply(m, frame) : m)) return { ...n, hidden: true };
  const { rotation: _gr, transform: _gt, ...placed } = grown;
  const at = poseMovedBy(poseOfBox(n), m);
  const { width, height } = grown;
  return {
    ...placed, ...at, width, height, x: at.x + (at.width - width) / 2, y: at.y + (at.height - height) / 2, unbaked: poseOfBox(grown),
  };
}

const boxBound = (paint: SvgPaint, m: Matrix): boolean => paint.kind === 'gradient' && needsBox(paint.paint, m);

/** `n` still inheriting only a paint that `around` gives it as it holds it, and any other its own. */
function inheriting<N extends SvgNode>(n: N, around: InForce): N {
  if (n.kind === 'image' || !n.inherits || !around.moved) return n;
  const { inherits, ...rest } = n;
  const kept = {
    ...(inherits.fill && takesFill(n, around.fill) ? { fill: true as const } : {}),
    ...(inherits.stroke && takesStroke(n, around.stroke) ? { stroke: true as const } : {}),
  };
  return (kept.fill || kept.stroke ? { ...rest, inherits: kept } : rest) as N;
}

type Painted = Exclude<SvgNode, { kind: 'image' }>;

/** Whether `n` holds the fill `around`, or none. A frame is not its group's, so a gradient drawn under one is its own. */
function takesFill(n: Painted, around: SvgPaint | undefined): boolean {
  if (n.fill === undefined) return true;
  if (!around || (n.kind === 'path' && n.frame && n.fill.kind === 'gradient')) return false;
  return n.kind === 'text' ? near(n.fill?.paint ?? null, corePaint(around)) : near(n.fill, around);
}

/** As {@link takesFill}, for the stroke, which a frame always stretches. */
function takesStroke(n: Painted, around: SvgStroke | undefined): boolean {
  if (n.stroke === undefined) return true;
  if (!around || (n.kind === 'path' && n.frame)) return false;
  return near(n.stroke, n.kind === 'text' ? coreStroke(around) : around);
}

/** Deep equality, two numbers alike to what composing the same transforms another way rounds. An absent key is one held `undefined`. */
function near(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Object.is(a, b) || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => near(getOwn(x, k), getOwn(y, k)));
}

/** Path `n` under `m`: its frame's content under `m` and that frame, or its own under `m` and its
 *  rotation, framed where it needs it (`withFrame`). */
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
      unbaked: transformPath(n.unbaked, m, { expandCorners: true }),
      fill: heldIn(paintThroughMatrix(n.fill, whole, undefined, () => box), false),
      ...(n.stroke ? { stroke: heldStrokeIn(strokeThroughMatrix(n.stroke, whole, undefined, () => box), false) } : {}),
    };
  }
  return withFrame(local ? { ...rest, ...local } : rest, whole);
}

/** `nodes` with every group `transform` baked into what lies under it. */
export function withTransformsBaked(nodes: readonly SvgNode[]): SvgNode[] {
  return nodes.map((n) => bake(n, IDENTITY_MATRIX, { moved: false }));
}
