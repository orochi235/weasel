import { expect, test } from 'vitest';
import { laidOutPx } from './captureBaseline';

const laidOut = (value: string) => Math.floor(parseFloat(value) * 64) / 64;

test('a computed size is written back so that it lays out at the 64th of a pixel it was read from', () => {
  expect(laidOutPx('30.5781px')).toBe('30.5782px');
  for (const held of [30.578125, 7.015625, 0.140625, 640.046875, 1234.578125, 30.5]) {
    const printed = `${Number(held.toPrecision(6))}px`;
    expect(laidOut(laidOutPx(printed)), printed).toBe(held);
  }
});

test('a size no 64th was rounded to is left as it is', () => {
  for (const value of ['30.1px', '30.12px', '20px', 'auto', '50%']) expect(laidOutPx(value)).toBe(value);
});
