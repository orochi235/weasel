import type { CurveRepresentation, Discriminator } from './types';
import { polygonPathFrom } from '../paths/pathOrigin';
import { defaultInHandle, defaultOutHandle, segmentsThroughAnchors } from './anchorHandles';
import { PATH_C, PATH_M } from '../commands';
import { cubicCurvatureSource } from '../paths/curvature';
import { piecewiseSource } from './curvatureSource';

/** Cubic bezier: each segment takes two control handles. The familiar pen-tool curve, and what SVG path data stores natively. */
export const bezierCubic: CurveRepresentation = {
  kind: 'bezierCubic',
  label: 'Cubic Bezier',
  prepare(anchors) {
    const pieces = anchors.slice(1).map((b, i) => {
      const a = anchors[i], c1 = defaultOutHandle(anchors, i), c2 = defaultInHandle(anchors, i);
      return cubicCurvatureSource({ ...a }, { ...c1 }, { ...c2 }, { ...b });
    });
    return piecewiseSource(anchors, pieces);
  },
  evaluate(anchors, t) {
    return bezierCubic.prepare(anchors).pointAt(t);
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
      const c1 = defaultOutHandle(anchors, i);
      const c2 = defaultInHandle(anchors, i);
      cmds.push(PATH_C);
      xs.push(c1.x, c1.y, c2.x, c2.y, b.x, b.y);
    }
    return polygonPathFrom(cmds, xs, 'nonzero');
  },
  curvatureAt(anchors, t) {
    return bezierCubic.prepare(anchors).curvatureAt(t);
  },
  discriminators(anchors) {
    const out: Discriminator[] = [];
    for (let i = 0; i < anchors.length; i++) {
      if (i + 1 < anchors.length) {
        out.push({ kind: 'handle', anchorIndex: i, which: 'out' });
      }
      if (i > 0) {
        out.push({ kind: 'handle', anchorIndex: i, which: 'in' });
      }
    }
    return out;
  },
};
