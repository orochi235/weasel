import type { CurveRepresentation, Discriminator, SharedAnchor } from './types';
import { segmentsThroughAnchors } from './anchorHandles';
import { eulerAngleAt, eulerCurvatureAt, eulerPointAt } from '../paths/eulerSpiral';
import { SPIRO_KINDS, solveSpiro, type SpiroPoint } from '../paths/spiro';
import { spiroToPath } from '../paths/spiroPath';
import { lerp } from '../scalar';
import { piecewiseSource } from './curvatureSource';

const pointsOf = (anchors: SharedAnchor[]): SpiroPoint[] =>
  anchors.map((a) => ({ x: a.x, y: a.y, kind: a.spiroType ?? 'smooth' }));

/** Spiro (κ-curves): curvature-continuous through each smooth anchor, so joins stay visually smooth without hand-tuned handles. Solved with `solveSpiro`, and written as cubics by `spiroToPath`. */
export const spiro: CurveRepresentation = {
  kind: 'spiro',
  label: 'Spiro (κ-curves)',
  prepare(anchors) {
    const solved = anchors.length < 2 ? [] : solveSpiro(pointsOf(anchors), false);
    const pieces = solved.map(({ from, to, spiral }) => ({
      pointAt: (t: number) => spiral ? eulerPointAt(spiral, t) : { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) },
      tangentAt: (t: number) => {
        if (!spiral) return { x: to.x - from.x, y: to.y - from.y };
        const angle = eulerAngleAt(spiral, t);
        return { x: Math.cos(angle), y: Math.sin(angle) };
      },
      curvatureAt: (t: number) => spiral ? eulerCurvatureAt(spiral, t) : 0,
    }));
    return piecewiseSource(anchors, pieces);
  },
  evaluate(anchors, t) {
    return spiro.prepare(anchors).pointAt(t);
  },
  segmentCount: segmentsThroughAnchors,
  toPath(anchors) {
    if (anchors.length < 2) {
      return { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
    }
    return spiroToPath([{ points: pointsOf(anchors), closed: false }]).path;
  },
  curvatureAt(anchors, t) {
    return spiro.prepare(anchors).curvatureAt(t);
  },
  discriminators(anchors) {
    const out: Discriminator[] = [];
    for (let i = 0; i < anchors.length; i++) {
      out.push({
        kind: 'enum',
        label: `t${i}`,
        anchorIndex: i,
        field: 'spiroType',
        options: SPIRO_KINDS,
        value: anchors[i].spiroType ?? 'smooth',
      });
    }
    return out;
  },
};
