import { describe, it, expect } from 'vitest';
import { PATH_L, PATH_M, PathBuilder, type PolygonPath } from '@weasel-js/geom';
import { tessellateStroke } from './stroke';

// Out to (10, 0) and straight back: a turn of exactly 180°.
const BACK: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
  coords: new Float32Array([0, 0, 10, 0, 2, 0]),
  fillRule: 'nonzero',
};

function maxX(vertices: Float32Array): number {
  let m = -Infinity;
  for (let i = 0; i < vertices.length; i += 2) m = Math.max(m, vertices[i]);
  return m;
}

describe('tessellateStroke at a 180° turn', () => {
  it('rounds a round join around the tip, as a round cap would', () => {
    const mesh = tessellateStroke(BACK, { paint: { color: '#000' }, width: 4, join: 'round' });
    expect(maxX(mesh.vertices)).toBeCloseTo(12, 5);
  });

  it('leaves a miter join flat at the tip, its miter being unbounded', () => {
    const mesh = tessellateStroke(BACK, { paint: { color: '#000' }, width: 4, join: 'miter' });
    expect(maxX(mesh.vertices)).toBeCloseTo(10, 5);
  });
});

describe('tessellateStroke drawn either way along a path', () => {
  it('gives a corner between a nib\'s thin and thick sides the same join', () => {
    // Along the nib (thin), then sharply back across it (thicker).
    const stroke = { paint: { color: '#000' }, width: 10, join: 'miter' as const, nib: { angle: 0, ratio: 0.1 } };
    const tip = [100 + 100 * Math.cos(Math.PI - 0.5), 100 * Math.sin(Math.PI - 0.5)] as const;
    const forward = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(tip[0], tip[1]).build();
    const back = new PathBuilder().moveTo(tip[0], tip[1]).lineTo(100, 0).lineTo(0, 0).build();
    expect(maxX(tessellateStroke(forward, stroke).vertices)).toBeCloseTo(maxX(tessellateStroke(back, stroke).vertices), 5);
  });
});
