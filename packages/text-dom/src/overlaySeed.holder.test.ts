import { expect, it } from 'vitest';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, runsToDom } from './domRuns';
import { seedOverlay } from './overlaySeed';

function seeded(text: string) {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  return { overlay, holder: seedOverlay(overlay, text, undefined, DEFAULT_TEXT_STYLE) };
}

it('drops the holder a rewrite added even when the text with it reads as the seeded text', () => {
  const { overlay, holder } = seeded('a\n\n');
  // A paste of `a\n` over all of it: the rewrite leaves the caret after the break and adds a holder.
  runsToDom([{ text: 'a\n' }], overlay);
  holder.wrote(overlay, 2);
  holder.edited(overlay);
  expect(holder.trim(domToRuns(overlay))).toEqual([{ text: 'a\n' }]);
});

it("drops the holder a browser adds after a line break typed at the end of a seeded trailing break", () => {
  const { overlay, holder } = seeded('abc\n');
  overlay.firstChild!.textContent = 'abc\n\n\n';
  holder.edited(overlay);
  expect(holder.trim(domToRuns(overlay))).toEqual([{ text: 'abc\n\n' }]);
});

it('keeps the seeded trailing break through an edit before it', () => {
  const { overlay, holder } = seeded('abc\n');
  overlay.firstChild!.textContent = 'abxc\n';
  holder.edited(overlay);
  expect(holder.trim(domToRuns(overlay))).toEqual([{ text: 'abxc\n' }]);
});
