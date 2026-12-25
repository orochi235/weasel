/**
 * Tiles meeting at a shared CSS edge meet at one device edge: a tile's far edge, summed from its origin and size, rounds
 * where a tile placed at the shared coordinate on its own begins, whatever the origin's sign or the dpr.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { deviceRectFor } from './targetRect';

const hundredths = (min: number, max: number) => fc.integer({ min, max }).map((n) => n / 100);

describe('deviceRectFor, over random tiles', () => {
  it('ends each tile on the device edge the next one, placed independently, starts at', async () => {
    await fc.assert(fc.property(
      hundredths(-500_000, 500_000), hundredths(1, 400_000), fc.constantFrom(1, 1.25, 1.5, 1.75, 2, 3),
      (origin, size, dpr) => {
        const shared = Math.round((origin + size) * 100) / 100;
        const a = deviceRectFor({ origin: { x: origin, y: origin } }, size, size, dpr);
        const b = deviceRectFor({ origin: { x: shared, y: shared } }, 1, 1, dpr);
        expect(a.x + a.width).toBe(b.x);
        expect(a.y + a.height).toBe(b.y);
      },
    ));
  });
});
