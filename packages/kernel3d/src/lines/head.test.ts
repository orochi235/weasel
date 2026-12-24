import { describe, expect, it } from 'vitest';
import { HEAD, HEAD_OVERDRAW, headFor, layoutLine } from './head';

describe('headFor', () => {
  it('gives a long line the head its shaft asks for', () => {
    expect(headFor(2, 400)).toEqual(headFor(2));
    expect(headFor(2)).toEqual({ headLen: 16, headHalf: 7, shaftHalf: 2 });
  });

  it('carries a wider shaft a head in proportion', () => {
    const wide = headFor(6);
    expect(wide.headLen).toBeCloseTo(48);
    expect(wide.headHalf).toBeCloseTo(21);
    expect(wide.headHalf).toBeGreaterThan(wide.shaftHalf);
  });

  it('caps the head at its share of a short line, and never past it', () => {
    const { headLen } = headFor(12, 60);
    expect(12 * HEAD.lenRatio).toBeGreaterThan(60);
    expect(headLen).toBeCloseTo(60 * HEAD.maxShare);
  });

  it('shortens a capped head without reshaping it', () => {
    for (const line of [40, 80, 160, 1000]) {
      const { headHalf, headLen } = headFor(12, line);
      expect(headHalf / headLen).toBeCloseTo(HEAD.aspect);
    }
  });

  it('narrows the shaft by the share the cap took', () => {
    const full = headFor(12);
    const capped = headFor(12, 60);
    expect(capped.shaftHalf / 12).toBeCloseTo(capped.headLen / full.headLen);
  });

  it('never lets the shaft outgrow the head it carries, where the shaft ends under it', () => {
    const blunt = { lenRatio: 1, maxShare: 0.5, aspect: 0.25 };
    const s = headFor(8, Number.POSITIVE_INFINITY, blunt);
    expect(s.shaftHalf).toBeLessThanOrEqual(s.headHalf * (1 - HEAD_OVERDRAW));
  });
});

describe('layoutLine', () => {
  it('stops the shaft under the head, by all but its overdraw', () => {
    const l = layoutLine(2, 200, HEAD);
    expect(l.headLen).toBeCloseTo(16);
    expect(l.cutPx).toBeCloseTo(16 * (1 - HEAD_OVERDRAW));
  });

  it('runs a headless line to its end at full width', () => {
    expect(layoutLine(3, 100, null)).toEqual({ headLen: 0, headHalf: 0, shaftHalf: 3, cutPx: 0 });
  });

  it('draws no head on a run with no length on screen', () => {
    expect(layoutLine(3, 0, HEAD).cutPx).toBe(0);
    expect(layoutLine(3, Number.NaN, HEAD).headLen).toBe(0);
  });

  it('draws no head under half a pixel, and runs the shaft to the end', () => {
    expect(layoutLine(2, 1e-3, HEAD)).toEqual({ headLen: 0, headHalf: 0, shaftHalf: 2, cutPx: 0 });
  });

  it('draws no head with no width to see, and runs the shaft to the end at its own', () => {
    for (const aspect of [0, 1e-3]) {
      expect(layoutLine(2, 100, { ...HEAD, aspect })).toEqual({ headLen: 0, headHalf: 0, shaftHalf: 2, cutPx: 0 });
    }
  });

  it('caps against the whole run on screen', () => {
    expect(layoutLine(6, 60, HEAD).headLen).toBeCloseTo(30);
  });
});
