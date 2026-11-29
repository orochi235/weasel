import { describe, it, expect } from 'vitest';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import { booleanOfPaths } from './booleanOfPaths';

const square: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };

describe('booleanOfPaths subtract', () => {
  it('gives back a lone operand, as the other ops do', () => {
    expect(boundsOfPath(booleanOfPaths('subtract', [square]))).toEqual(boundsOfPath(booleanOfPaths('union', [square])));
  });

  it('gives the empty result for no operands', () => {
    expect(booleanOfPaths('subtract', [])).toEqual(pathUnion());
  });
});
