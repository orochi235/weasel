/**
 * Property test of strict stops: a key, a drag, and what a thumb's aria limits say agree on which stops it can reach.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { sliderKey } from '@weasel-js/ui-input';
import { runs, timeoutFor } from '../../pbt.fixture';
import { draggedValue, reachOf, type DragSpan } from './thumbDragValues';

const RUNS = 400;
const value = fc.integer({ min: 0, max: 100 });
const toFraction = (v: number) => Math.min(1, Math.max(0, Math.log1p(v) / Math.log1p(100)));

describe('strict stops', () => {
  it('are reached alike by keys and drags, inside the bounds and strictly between ordered neighbors', async () => {
    await fc.assert(fc.property(
      fc.uniqueArray(value, { minLength: 1, maxLength: 8 }).map((s) => s.sort((a, b) => a - b)),
      fc.array(value, { minLength: 1, maxLength: 3 }).map((v) => v.sort((a, b) => a - b)),
      fc.nat(), fc.boolean(), fc.option(fc.tuple(value, value).map(([a, b]): [number, number] => (a <= b ? [a, b] : [b, a]))),
      fc.constantFrom(undefined, 5, 40), value,
      (stops, values, pick, ordered, bounds, step, to) => {
        const index = pick % values.length;
        const thumbs = values.map((v, i) => (i === index && bounds ? { value: v, bounds } : { value: v }));
        const span: DragSpan = { min: 0, max: 100, step, ordered, strict: { stops, toFraction } };
        const press = (key: string, keyStep?: (n: number) => number) =>
          sliderKey(key, false, { thumbs, index, min: 0, max: 100, step, stops, strict: true, toFraction, ordered, bounds: () => bounds ?? [0, 100], keyStep })!;

        const [lo, hi] = bounds ?? [0, 100];
        const reach = stops.filter((s) => s >= lo && s <= hi && (!ordered || ((index === 0 || s > values[index - 1]!) && (index === values.length - 1 || s < values[index + 1]!))));
        const ends = reach.length > 0 ? [reach[0], reach.at(-1)] : [values[index], values[index]];
        expect(reachOf(thumbs, index, span)).toEqual(ends);
        expect([press('Home'), press('End')]).toEqual(ends);
        expect([draggedValue(thumbs, index, 0, span), draggedValue(thumbs, index, 100, span)]).toEqual(ends);
        expect(press('ArrowUp', () => to)).toBe(draggedValue(thumbs, index, to, span));
        for (const key of ['ArrowUp', 'ArrowDown']) expect([...reach, values[index]]).toContain(press(key));
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 1));
});
