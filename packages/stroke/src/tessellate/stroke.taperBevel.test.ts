import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { Stroke, StrokeTrim } from '@weasel-js/paint';
import { type StrokeOptions, tessellateStroke } from './stroke';

/** Whether some triangle of `mesh` covers (x, y). */
function covers({ vertices: v, indices: ix }: Mesh, x: number, y: number): boolean {
  for (let t = 0; t < ix.length; t += 3) {
    const [p, q, r] = [ix[t] * 2, ix[t + 1] * 2, ix[t + 2] * 2];
    const d = (v[q + 1] - v[r + 1]) * (v[p] - v[r]) + (v[r] - v[q]) * (v[p + 1] - v[r + 1]);
    if (d === 0) continue;
    const w0 = ((v[q + 1] - v[r + 1]) * (x - v[r]) + (v[r] - v[q]) * (y - v[r + 1])) / d;
    const w1 = ((v[r + 1] - v[p + 1]) * (x - v[r]) + (v[p] - v[r]) * (y - v[r + 1])) / d;
    if (w0 >= 0 && w1 >= 0 && 1 - w0 - w1 >= 0) return true;
  }
  return false;
}

describe('a join that bevels for its taper', () => {
  // The first segment tapers from 2 to 6, past the 1.5 threshold, so the corner at (100, 0) bevels. Its miter would
  // reach (103, -3); (102.5, -2.5) lies past the bevel and inside that miter.
  const path = pathFromD('M0 0 L100 0 L100 100');
  const stroke: Stroke = { width: 1, join: 'miter', cap: 'butt', vertexWidths: [2, 6, 6] };
  const mitered = (extra: Partial<Stroke>, opts?: StrokeOptions) => covers(tessellateStroke(path, { ...stroke, ...extra }, opts), 102.5, -2.5);

  it('bevels on the whole line', () => {
    expect(mitered({})).toBe(false);
    expect(mitered({ varyingWidthJoinThreshold: Infinity })).toBe(true);
  });

  it('keeps its bevel on a dash cut just before it', () => {
    expect(mitered({ dash: [20, 75] })).toBe(false);
    expect(covers(tessellateStroke(path, { ...stroke, dash: [20, 75] }), 100, -1)).toBe(true);
  });

  it.each<[string, StrokeTrim]>([
    ['just before and after it', { start: { length: 95 }, end: { length: 105 } }],
    ['just before it', { start: { length: 99 } }],
  ])('keeps its bevel on a trim %s', (_label, trim) => {
    expect(mitered({ trim })).toBe(false);
  });

  it('keeps its bevel under an inset just before it', () => {
    expect(mitered({}, { startInset: 95 })).toBe(false);
    expect(mitered({}, { startInset: 95, endInset: 95 })).toBe(false);
  });

  it('keeps its bevel at a closed path\'s seam, under a dash joined across it', () => {
    // The closing edge tapers 6 to 2 into (0, 0), and [20, 20] shifted by 10 puts a dash over 390–400 and 0–10,
    // whose own pieces taper by 1.2 only. The miter would reach (-1, -1); (-0.8, -0.8) lies past the bevel.
    const square = pathFromD('M0 0 L100 0 L100 100 L0 100 Z');
    const closed: Stroke = { width: 1, join: 'miter', cap: 'butt', vertexWidths: [2, 6, 6, 6] };
    const whole = tessellateStroke(square, closed);
    const dashed = tessellateStroke(square, { ...closed, dash: [20, 20], dashOffset: 10 });
    expect(covers(whole, -0.8, -0.8)).toBe(false);
    expect(covers(dashed, -0.8, -0.8)).toBe(false);
    expect(covers(dashed, 0.5, -0.5)).toBe(true);
  });
});
