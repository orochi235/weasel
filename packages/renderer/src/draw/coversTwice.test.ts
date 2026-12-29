import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { tessellateStroke } from '@weasel-js/stroke';
import { coversTwice } from './coversTwice';

const ribbon = (d: string, stroke: Partial<Stroke> = {}) =>
  tessellateStroke(pathFromD(d), { width: 8, paint: { color: '#000' }, ...stroke } as Stroke);

describe('coversTwice', () => {
  for (const join of ['miter', 'bevel', 'round'] as const) {
    it.each([
      ['a line', 'M 0 0 L 100 37'],
      ['a zigzag', 'M 20 20 L 80 50 L 20 80 L 80 110'],
      ['a closed square', 'M 20 20 L 120 20 L 120 120 L 20 120 Z'],
      ['a circle far from the origin', 'M 1130 1080 C 1130 1108 1108 1130 1080 1130 C 1052 1130 1030 1108 1030 1080 C 1030 1052 1052 1030 1080 1030 C 1108 1030 1130 1052 1130 1080 Z'],
      ['lines apart', 'M 0 0 L 100 0 M 0 20 L 100 20'],
    ])(`is false of %s, its joins ${join}`, (_name, d) => {
      expect(coversTwice(ribbon(d, { join, cap: 'round' }))).toBe(false);
    });
  }

  it.each([
    ['a crossing', 'M 0 0 L 100 100 L 100 0 L 0 100', {}],
    ['coincident narrow subpaths beside a distant subpath',
      'M 0 0 L 10 0 M 0 0 L 10 0 M 1000000 0 L 1000010 0', { width: 0.5 }],
    ['subpaths that cross', 'M 0 50 L 100 50 M 50 0 L 50 100', {}],
    ['subpaths side by side', 'M 0 0 L 100 0 M 0 6 L 100 6', {}],
    ['a path run back over itself', 'M 0 0 L 100 0 L 0 1', {}],
    ['dashes whose caps meet', 'M 0 0 L 100 0', { cap: 'round', dash: [6, 4] }],
  ] as const)('is true of %s', (_name, d, stroke) => {
    expect(coversTwice(ribbon(d, stroke as Partial<Stroke>))).toBe(true);
  });
});
