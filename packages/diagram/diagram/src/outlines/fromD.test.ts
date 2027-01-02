import { describe, expect, it } from 'vitest';
import { outlineFromD, parseUnitD } from './fromD';

const SQUARE = 'M0 0H1V1H0Z';

describe('parseUnitD', () => {
  it.each([
    'M0.5 0.5', 'M0 0M1 1', 'M0 0Z', 'M0.5 0.5ZM0.2 0.2Z',
    'M0.5 0.5L0.5 0.5Z', 'M0.1 0.2h0v0', 'M0.3 0.3C0.3 0.3 0.3 0.3 0.3 0.3', 'M0.3 0.3Q0.3 0.3 0.3 0.3Z',
    'M0.5 0.5A0.2 0.2 0 1 1 0.5 0.5', 'M0 0L0 0ZM1 1L1 1Z',
  ])('reports path data that never leaves where it starts, %s', (d) => {
    const problems: string[] = [];
    expect(parseUnitD(d, (m) => problems.push(m)).ok).toBe(false);
    expect(problems).toEqual(['it draws nothing']);
    expect(() => outlineFromD(d)).toThrow(/draws nothing/);
  });

  it('accepts path data that draws', () => {
    for (const d of [SQUARE, 'M0 0.5H1', 'M0.5 0.5C1 0 0 0 0.5 0.5', 'M0 0L0 0L1 1']) expect(parseUnitD(d).ok, d).toBe(true);
  });
});

describe('outlineFromD content', () => {
  it.each([
    { x: Number.NaN, y: 0, width: 0.5, height: 0.5 },
    { x: 0, y: Number.POSITIVE_INFINITY, width: 0.5, height: 0.5 },
    { x: 0.8, y: 0, width: 0.5, height: 1 },
    { x: -0.1, y: 0, width: 0.5, height: 0.5 },
    { x: 0, y: 0.6, width: 0.5, height: 0.5 },
  ])('refuses a box that is not inside the unit square, %o', (content) => {
    expect(() => outlineFromD(SQUARE, { content })).toThrow(RangeError);
  });

  it('accepts a box that fills the unit square', () => {
    expect(() => outlineFromD(SQUARE, { content: { x: 0, y: 0, width: 1, height: 1 } })).not.toThrow();
    expect(() => outlineFromD(SQUARE, { content: { x: 0.25, y: 0.5, width: 0.75, height: 0.5 } })).not.toThrow();
  });

  it('keeps the content box it was given when the caller later changes that object', () => {
    const content = { x: 0, y: 0, width: 0.5, height: 0.5 };
    const outline = outlineFromD(SQUARE, { content });
    content.width = 0;
    expect(outline.boxForContent!({ width: 10, height: 10 })).toEqual({ width: 20, height: 20 });
  });
});
