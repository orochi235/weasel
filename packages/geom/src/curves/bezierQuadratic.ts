import type { CurveRepresentation, Discriminator, SharedAnchor } from './types';
import { polygonPathFrom } from '../paths/pathOrigin';
import { PATH_M, PATH_Q } from '../commands';
import { smoothInHandle, smoothOutHandle, segmentsThroughAnchors } from './anchorHandles';
import { curvatureFromDerivatives, tangentFromDerivative } from '../paths/curvature';
import { piecewiseSource } from './curvatureSource';

function quadControl(anchors: SharedAnchor[], i: number): { x: number; y: number } {
  const c1 = smoothOutHandle(anchors, i);
  const c2 = smoothInHandle(anchors, i);
  return { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
}

function quadEval(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function quadDeriv1(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    y: 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
  };
}

function quadDeriv2(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: 2 * (p2.x - 2 * p1.x + p0.x),
    y: 2 * (p2.y - 2 * p1.y + p0.y),
  };
}

/** Quadratic bezier: one control point per segment. Cheaper than cubic and what TrueType glyph outlines use, at the cost of expressiveness. */
export const bezierQuadratic: CurveRepresentation = {
  kind: 'bezierQuadratic',
  label: 'Quadratic Bezier',
  prepare(anchors) {
    const pieces = anchors.slice(1).map((end, i) => {
      const a = { ...anchors[i] }, b = { ...end }, p1 = quadControl(anchors, i);
      const reach = Math.hypot(p1.x - a.x, p1.y - a.y) + Math.hypot(b.x - p1.x, b.y - p1.y);
      const d2 = quadDeriv2(a, p1, b);
      return {
        pointAt: (t: number) => quadEval(a, p1, b, t),
        tangentAt: (t: number) => tangentFromDerivative(quadDeriv1(a, p1, b, t), reach),
        curvatureAt: (t: number) => curvatureFromDerivatives(quadDeriv1(a, p1, b, t), d2, reach),
      };
    });
    return piecewiseSource(anchors, pieces);
  },
  evaluate(anchors, t) {
    return bezierQuadratic.prepare(anchors).pointAt(t);
  },
  segmentCount: segmentsThroughAnchors,
  toPath(anchors) {
    if (anchors.length < 2) {
      return { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
    }
    const cmds: number[] = [PATH_M];
    const xs: number[] = [anchors[0].x, anchors[0].y];
    for (let i = 0; i + 1 < anchors.length; i++) {
      const b = anchors[i + 1];
      const q = quadControl(anchors, i);
      cmds.push(PATH_Q);
      xs.push(q.x, q.y, b.x, b.y);
    }
    return polygonPathFrom(cmds, xs, 'nonzero');
  },
  curvatureAt(anchors, t) {
    return bezierQuadratic.prepare(anchors).curvatureAt(t);
  },
  discriminators(_anchors): Discriminator[] {
    return [];
  },
};
