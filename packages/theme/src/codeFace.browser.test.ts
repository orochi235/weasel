import './fonts.css';
import { afterEach, expect, test } from 'vitest';

const FACE = '"Noto Sans Mono ExtraCondensed"';

afterEach(() => document.body.replaceChildren());

function width(text: string, weight: number): number {
  const span = document.createElement('span');
  // Without geometricPrecision, Linux rounds each glyph's width to what its hints say.
  span.style.cssText = `font: ${weight} 100px ${FACE}, serif; white-space: pre; text-rendering: geometricPrecision`;
  span.textContent = text;
  document.body.append(span);
  return span.getBoundingClientRect().width;
}

// A character the face lacks comes from another one, at another width, and pushes its column out.
test.each([400, 700])('every character code is likely to hold is one column wide, at weight %i', async (weight) => {
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  const chars = [...ascii, ...'é×·…–—‘’“”−≤≥≠≈∞→←↑↓↔─│┌┐└┘├┤┬┴┼█░■●'];
  await document.fonts.load(`${weight} 100px ${FACE}`, chars.join(''));
  expect(chars.filter((c) => Math.abs(width(c, weight) - 50) > 0.01)).toEqual([]);
});
