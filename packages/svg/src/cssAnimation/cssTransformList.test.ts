import { describe, expect, it } from 'vitest';
import { multiply, type Affine } from '@weasel-js/geom';
import { parseTransform } from '../geometry/transform';
import {
  accumulated, attributeTransformList, decoded, decomposed, encoded, matrixOfList, recomposed, schemaOf, transformListOf, turnedShort,
} from './cssTransformList';

const close = (a: readonly number[], b: readonly number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 9));

describe('transformListOf', () => {
  it('reads every 2D function into its primitive, percentages against the box', () => {
    expect(transformListOf('translate(10px, 50%) rotate(0.25turn) scaleX(2) skewY(10deg) translateY(5px)', { width: 8, height: 4 }))
      .toEqual([['t', 10, 2], ['r', 90], ['s', 2, 1], ['k', 0, 10], ['t', 0, 5]]);
    expect(transformListOf('none', null)).toEqual([]);
    expect(transformListOf('translate(50%)', null)).toBeNull();
    expect(transformListOf('rotateX(10deg)', null)).toBeNull();
  });

  it('reads a scale in percentages', () => {
    expect(transformListOf('scale(150%) scale(50%, 2) scaleX(25%) scaleY(-10%)', null)).toEqual([['s', 1.5, 1.5], ['s', 0.5, 2], ['s', 0.25, 1], ['s', 1, -0.1]]);
    expect(transformListOf('matrix(100%, 0, 0, 1, 0, 0)', null)).toBeNull();
  });
});

describe('attributeTransformList', () => {
  it('reads the attribute\'s syntax: bare numbers, and rotate about a point', () => {
    expect(attributeTransformList('translate(5 6) rotate(30 1 2)')).toEqual([['t', 5, 6], ['t', 1, 2], ['r', 30], ['t', -1, -2]]);
  });

  it('comes to the matrix the attribute\'s own reader makes, minified or not', () => {
    for (const attr of ['translate(10-5)', 'translate(.5.5)scale(2-1)', 'rotate(30-1-2)', 'matrix(1-.5.5 1 1e1-3)', 'skewX(10), skewY( -5 )', ' scale( 2 , 3 ) translate(4)', 'none', '']) {
      close(matrixOfList(attributeTransformList(attr)!), parseTransform(attr));
    }
    for (const attr of ['translate(10px)', 'skewx(4)', 'translate(1,,2)', 'rotate(1 2)']) expect(attributeTransformList(attr)).toBeNull();
  });
});

describe('decomposed', () => {
  it('recomposes every invertible matrix, a flipped one included', () => {
    const ms: Affine[] = [[1, 0, 0, 1, 3, 4], [0, 2, -3, 0, 0, 0], [-1, 0, 0, 1, 0, 0], [1, 0.2, 0.7, -1.5, 2, 1], [2, 1, 1, 1, 0, 0]];
    for (const m of ms) close(recomposed(decomposed(m)!), m);
    expect(decomposed([1, 2, 2, 4, 0, 0])).toBeNull();
  });
});

describe('schemaOf and encoded', () => {
  it('goes function by function where the primitives match, padding the shorter list', () => {
    expect(schemaOf([['t', 1, 0], ['r', 10]], [['t', 2, 0], ['r', 90], ['s', 2, 2]])).toBe('trs');
    expect(schemaOf([], [['r', 90]])).toBe('r');
    expect(encoded([['t', 1, 0]], 'trs')).toEqual([1, 0, 0, 1, 1]);
  });

  it('goes by one decomposed matrix from the first pair that differs', () => {
    const a = [['t', 1, 0], ['r', 90]] as const;
    const b = [['t', 2, 0], ['s', 2, 2]] as const;
    expect(schemaOf(a, b)).toBe('tM');
    const v = encoded(a, 'tM')!;
    close(decoded('tM', v), matrixOfList(a));
    close(decoded('tM', encoded(b, 'tM')!), multiply([1, 0, 0, 1, 2, 0], [2, 0, 0, 2, 0, 0]));
  });
});

describe('turnedShort', () => {
  it('moves a matrix\'s angle to within half a turn of the one before it, and no rotate', () => {
    const turn = (deg: number) => encoded([['r', 300], ['r', deg], ['t', 1, 0]], 'rM')!;
    expect(turnedShort('rM', turn(170), turn(-170))[3]).toBeCloseTo(190, 9);
    expect(turnedShort('rM', [0, 0, 0, 530, 0, 1, 1], turn(-170))[3]).toBeCloseTo(550, 9);
    expect(turnedShort('rM', turn(-90), turn(80))[3]).toBeCloseTo(80, 9);
    expect(turnedShort('r', [170], [-170])).toEqual([-170]);
  });
});

describe('accumulated', () => {
  it('sums each primitive, a scale by its excess over 1', () => {
    expect(accumulated([['t', 1, 2], ['s', 2, 2]], [['t', 3, 0], ['s', 1.5, 1]])).toEqual([['t', 4, 2], ['s', 2.5, 2]]);
    expect(accumulated([['r', 10]], [])).toEqual([['r', 10]]);
  });

  it('sums a matrix by its parts, and so the rest of two lists from where they differ', () => {
    const [scaled] = accumulated([['m', 2, 0, 0, 2, 0, 0]], [['m', 3, 0, 0, 3, 0, 0]])!;
    close(scaled.slice(1) as number[], [4, 0, 0, 4, 0, 0]);
    const mixed = accumulated([['t', 1, 0], ['r', 90]], [['t', 2, 0], ['s', 3, 3]])!;
    expect(mixed[0]).toEqual(['t', 3, 0]);
    close(mixed[1].slice(1) as number[], [0, 3, -3, 0, 0, 0]);
    expect(accumulated([['m', 0, 0, 0, 0, 0, 0]], [['m', 1, 0, 0, 1, 0, 0]])).toBeNull();
  });
});
