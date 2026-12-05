import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { pathToCubicContours } from './cubicContours';
import { pathFromD } from './pathFromD';
import { puckerBloatPath } from './puckerBloatPath';

describe('pathToCubicContours with keepDots', () => {
  it('keeps a subpath that draws only at its start as one segment of no length', () => {
    for (const d of ['M5 5 L5 5', 'M5 5 Z']) {
      expect(pathToCubicContours(pathFromD(d))).toEqual([]);
      const [dot] = pathToCubicContours(pathFromD(d), { keepDots: true });
      expect(dot!.segs).toHaveLength(1);
      expect(dot!.segs[0]!.c).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
    }
  });

  it('still leaves out a lone moveto', () => {
    expect(pathToCubicContours(pathFromD('M5 5 M10 10 L20 10'), { keepDots: true })).toHaveLength(1);
  });

  it('lets pucker and bloat keep a dot', () => {
    const out = puckerBloatPath(pathFromD('M5 5 L5 5'), { amount: 0.5 }) as PolygonPath;
    expect(out.commands.length).toBeGreaterThan(0);
  });
});
