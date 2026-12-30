import { describe, it, expect } from 'vitest';
import { asPolygonPath, pathFromD, type Path } from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import { booleanOfPaths } from './booleanOfPaths';

const square: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };

describe('booleanOfPaths subtract', () => {
  it.each(['union', 'intersect', 'subtract', 'exclude'] as const)('preserves a lone operand for %s', (op) => {
    const open = pathFromD('M0 0 L20 0');
    const crossing = pathFromD('M0 0 L20 20 L0 20 L20 0 Z');
    for (const path of [open, square, crossing]) {
      expect(booleanOfPaths(op, [path])).toEqual(asPolygonPath(path));
    }
  });

  it('gives the empty result for no operands', () => {
    expect(booleanOfPaths('subtract', [])).toEqual(pathUnion());
  });
});
