import { describe, expect, it } from 'vitest';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, normalizeSmallCaps, runsToDom } from './domRuns';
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

describe('a caret holder after a lone CR', () => {
  /** `a\r` with the caret left after it by a rewrite, which adds the holder. */
  function afterLoneCr() {
    const overlay = document.createElement('div');
    overlay.setAttribute('contenteditable', 'true');
    const holder = seedOverlay(overlay, 'a\r', [{ text: 'a\r' }], DEFAULT_TEXT_STYLE);
    holder.edited(overlay);
    runsToDom([{ text: 'a\r' }], overlay);
    holder.wrote(overlay, 2);
    return { overlay, holder };
  }
  const standIn = (overlay: HTMLElement) => overlay.querySelector('[data-break]')!.textContent;

  it('keeps the CR its own line when typing elsewhere normalizes the overlay', () => {
    const { overlay, holder } = afterLoneCr();
    (overlay.querySelector('[data-run]')!.firstChild as Text).insertData(0, 'x');
    normalizeSmallCaps(overlay);
    holder.edited(overlay);
    expect(standIn(overlay)).toBe('\n');
    expect(holder.trim(domToRuns(overlay))).toEqual([{ text: 'xa\r' }]);
  });

  it('keeps the CR its own line when the runs are written again', () => {
    const { overlay, holder } = afterLoneCr();
    runsToDom(domToRuns(overlay), overlay);
    expect(standIn(overlay)).toBe('\n');
    expect(holder.trim(domToRuns(overlay))).toEqual([{ text: 'a\r' }]);
  });
});
