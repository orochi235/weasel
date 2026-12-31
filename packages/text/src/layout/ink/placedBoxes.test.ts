import { afterEach, describe, expect, it } from 'vitest';
import { addBox, clearBoxes, overlapsAfter } from './placedBoxes';

type Box = readonly [number, number, number, number];

afterEach(clearBoxes);

/** The answer read off every box in turn. */
const slowly = (placed: readonly { box: Box; group: number }[], [x0, y0, x1, y1]: Box, after: number): boolean =>
  placed.some(({ box: b, group }) => group > after && b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0);

describe('placed boxes', () => {
  it('finds what comparing every box finds, at every count over three levels and in a second painting', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let painting = 0; painting < 2; painting++) {
      clearBoxes();
      const placed: { box: Box; group: number }[] = [];
      const answers = { true: 0, false: 0 };
      for (let i = 0; i < 600; i++) {
        // Lines of 40, some glyphs far larger than their neighbors.
        const x = (i % 40) * 10 + random(6), y = Math.floor(i / 40) * 20;
        const size = random(30) === 0 ? 60 : 4 + random(8);
        const box: Box = [x, y, x + size, y + size];
        for (const after of [0, random(8), 7]) {
          const found = overlapsAfter(...box, after);
          expect(found).toBe(slowly(placed, box, after));
          answers[`${found}`]++;
        }
        const group = 1 + random(8);
        addBox(...box, group);
        placed.push({ box, group });
      }
      expect(Math.min(answers.true, answers.false)).toBeGreaterThan(100);
    }
  });

  it('counts neither a box in the group asked about nor one that only touches', () => {
    addBox(0, 0, 10, 10, 2);
    expect(overlapsAfter(5, 5, 15, 15, 1)).toBe(true);
    expect(overlapsAfter(5, 5, 15, 15, 2)).toBe(false);
    expect(overlapsAfter(10, 0, 20, 10, 1)).toBe(false);
    clearBoxes();
    expect(overlapsAfter(5, 5, 15, 15, 1)).toBe(false);
  });
});
