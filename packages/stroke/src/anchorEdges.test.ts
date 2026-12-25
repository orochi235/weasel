import { describe, expect, it } from 'vitest';
import { PathBuilder, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { strokeEdgesAtAnchors, type AnchorNormal } from './anchorEdges';

const R = Math.SQRT1_2;
const stroke: Stroke = { paint: { color: '#000' }, width: 20 };
/** Right along the top, then down: the corner at (100, 0) turns toward the right edge, its outside up and right. */
const CORNER = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build();
const AT: AnchorNormal = { at: { x: 100, y: 0 }, normal: { x: -R, y: R } };
const corner = (more: Partial<Stroke>, path: Path = CORNER) => strokeEdgesAtAnchors(path, { ...stroke, ...more }, [null, AT, null])[1]!;

describe('strokeEdgesAtAnchors', () => {
  it('reaches the outline as each join draws it, and where the inner edges meet', () => {
    expect(corner({ join: 'miter' }).left).toBeCloseTo(10 * Math.SQRT2, 5);
    expect(corner({ join: 'round' }).left).toBeCloseTo(10, 1);
    expect(corner({ join: 'bevel' }).left).toBeCloseTo(10 * R, 5);
    expect(corner({ join: 'miter', miterLimit: 1 }).left).toBeCloseTo(10 * R, 5);
    for (const join of ['miter', 'round', 'bevel'] as const) expect(corner({ join }).right).toBeCloseTo(10 * Math.SQRT2, 5);
  });

  it('bevels a mitered corner whose edges taper past the threshold, as the ribbon does', () => {
    expect(corner({ vertexWidths: [2, 20, 2] }).left).toBeCloseTo(10 * R, 5);
    expect(corner({ vertexWidths: [2, 20, 2], varyingWidthJoinThreshold: 100 }).left).toBeGreaterThan(13);
  });

  it('reads the anchor itself where a neighboring edge passes nearer it', () => {
    const line = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(20, 0).build();
    const at = (x: number): AnchorNormal => ({ at: { x, y: 0 }, normal: { x: 0, y: 1 } });
    const edges = strokeEdgesAtAnchors(line, { ...stroke, vertexWidths: [2, 40, 2] }, [at(0), at(10), at(20)]);
    expect(edges[1]!.left).toBeCloseTo(20, 5);
    expect(edges[0]).toEqual({ left: 1, right: 1 });
  });

  it('reads an anchor in a gap between dashes at its own widths', () => {
    const line = new PathBuilder().moveTo(0, 0).lineTo(15, 0).lineTo(100, 0).build();
    const at: AnchorNormal = { at: { x: 15, y: 0 }, normal: { x: 0, y: 1 } };
    const edges = strokeEdgesAtAnchors(line, { ...stroke, dash: [10, 10], vertexWidths: [4, 20, 4] }, [null, at, null]);
    expect(edges[1]!.left).toBeCloseTo(10, 5);
    expect(edges[1]!.right).toBeCloseTo(10, 5);
  });

  it('answers null for an anchor the trim leaves undrawn', () => {
    const ends: AnchorNormal[] = [0, 100].map((x) => ({ at: { x, y: 0 }, normal: { x: 0, y: 1 } }));
    const line = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
    expect(strokeEdgesAtAnchors(line, { ...stroke, trim: { start: 0.5 } }, ends)).toEqual([null, { left: 10, right: 10 }]);
  });

  it('gives an aligned stroke the side it inks', () => {
    const square = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
    const inner = strokeEdgesAtAnchors(square, { ...stroke, align: 'inner' }, [null, AT, null, null])[1]!;
    expect(inner.left).toBe(0);
    expect(inner.right).toBeCloseTo(20 * Math.SQRT2, 5);
  });

  it('ends an aligned stroke\'s side where the fill cuts its ribbon', () => {
    const thin = new PathBuilder().moveTo(0, 0).lineTo(50, 0).lineTo(100, 0).lineTo(100, 8).lineTo(0, 8).close().build();
    const mid: AnchorNormal = { at: { x: 50, y: 0 }, normal: { x: 0, y: 1 } };
    // A width of 12 doubles to 12 inward, which the fill ends 8 down at the far side.
    const edges = strokeEdgesAtAnchors(thin, { ...stroke, width: 12, align: 'inner' }, [null, mid, null, null, null])[1]!;
    expect(edges.left).toBe(0);
    expect(edges.right).toBeCloseTo(8, 5);
  });

  it('measures a cut corner to the ink of its cut, from a path with an origin too', () => {
    const cut = { ...CORNER, corners: [null, { shape: 'bevel', radius: 40 }, null] } as Path;
    // The bevel's middle is 20√2 in from the corner.
    const far = { ...cut, origin: { x: 1000, y: 0 } } as Path;
    for (const [path, x] of [[cut, 100], [far, 1100]] as const) {
      const { left, right } = strokeEdgesAtAnchors(path, { ...stroke, width: 4 }, [null, { ...AT, at: { x, y: 0 } }, null])[1]!;
      expect(right).toBeCloseTo(20 * Math.SQRT2 + 2, 4);
      expect(left).toBeCloseTo(2 - 20 * Math.SQRT2, 4);
    }
  });
});
