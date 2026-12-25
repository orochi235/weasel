import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { placedRects } from './placedRects.fixture';

const rect: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } } as DrawCommand;
const under = (a: readonly [number, number, number, number, number, number]): DrawCommand[] =>
  [{ kind: 'group', transform: mat3.fromAffine(a), children: [rect] } as unknown as DrawCommand];

describe('placedRects', () => {
  it('spans every corner of a rect under a rotation, not one diagonal', () => {
    const c = Math.SQRT1_2;
    const [box] = placedRects(under([c, c, -c, c, 0, 0]));
    expect(box!.x1 - box!.x0).toBeCloseTo(10 * Math.SQRT2, 9);
    expect(box!.y1 - box!.y0).toBeCloseTo(10 * Math.SQRT2, 9);
    expect(box!.x0).toBeCloseTo(-10 * c, 9);
  });

  it('spans every corner of a rect under a shear', () => {
    const [box] = placedRects(under([1, 0, -1, 1, 0, 0]));
    expect([box!.x0, box!.x1, box!.y0, box!.y1]).toEqual([-10, 10, 0, 10]);
  });
});
