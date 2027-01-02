import { expect, it } from 'vitest';
import { placeBands } from './bands';

it('shares surplus space between pins in proportion to the space above each minimum gap', () => {
  const bands = placeBands({
    natural: [30, 30, 30],
    gaps: [100, 200],
    minGaps: [25, 125],
    home: { rank: 0, lo: 0 },
  }, new Map([[0, { lo: 0, hi: 30 }], [2, { lo: 510, hi: 540 }]]));
  expect(bands?.los).toEqual([0, 205, 510]);
});
