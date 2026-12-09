import { describe, expect, it } from 'vitest';
import { arcRun } from './arcRun';

describe('arcRun headings beside a zero-length segment', () => {
  it('keeps the heading at an end doubled by a duplicate point', () => {
    const run = arcRun([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 0 }], 0, 2);
    expect(run.headingAt(20)).toEqual({ x: 1, y: 0 });
    expect(run.headingAt(20, true)).toEqual({ x: 1, y: 0 });
  });

  it('keeps the heading at a start doubled by a duplicate point', () => {
    const run = arcRun([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 20, y: 0 }], 0, 2);
    expect(run.headingAt(0, true)).toEqual({ x: 1, y: 0 });
    expect(run.headingAt(0)).toEqual({ x: 1, y: 0 });
  });
});

describe('arcRun headings at a segment end', () => {
  it('arrives along a curve whose last handle sits on its end', () => {
    const run = arcRun([{ x: -100, y: 0 }, { x: 0, y: 0, outHandle: { x: 0.05, y: 0 } }, { x: 0.1, y: 0 }], 0, 2);
    const { x, y } = run.headingAt(run.length, true);
    expect({ x, y: y + 0 }).toEqual({ x: 1, y: 0 });
  });
});
