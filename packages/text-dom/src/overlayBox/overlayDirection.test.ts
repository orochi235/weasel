import { afterEach, beforeEach, expect, it } from 'vitest';
import { registerBidi, resolveTextStyle, type BidiEngine } from '@weasel-js/text';
import { appendOverlayText } from '../domText/domRuns';
import { overlayAlignEdge } from './overlayDirection';

/** Reads a paragraph RTL when its first letter is Hebrew, which is all these cases need. */
const engine = {
  analyze: (cps: readonly number[]) => ({ cps }),
  paragraphLevel: (a: { cps: readonly number[] }) => {
    const strong = a.cps.find((c) => (c >= 0x5d0 && c <= 0x5ea) || /\p{L}/u.test(String.fromCodePoint(c)));
    return strong !== undefined && strong >= 0x5d0 && strong <= 0x5ea ? 1 : 0;
  },
} as unknown as BidiEngine;

let unregister = () => {};
beforeEach(() => { unregister = registerBidi(engine); });
afterEach(() => unregister());

const style = resolveTextStyle({ direction: 'auto', align: 'start' });

it('takes a block the browser opened as the paragraph break the text reads back with', () => {
  const el = document.createElement('div');
  el.innerHTML = '123<div>אבג</div>';
  expect(overlayAlignEdge(el, style)).toBe('left');
});

it('reads a line separator\'s stand-in as the line separator, not a paragraph break', () => {
  const el = document.createElement('div');
  appendOverlayText(el, ' אבג');
  expect(overlayAlignEdge(el, style)).toBe('right');
});
