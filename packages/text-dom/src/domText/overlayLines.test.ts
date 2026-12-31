import { describe, it, expect } from 'vitest';
import { runsToPlainText } from '@weasel-js/text';
import { appendOverlayText, charOffsetToDomPosition, domPositionToCharOffset, domToRuns, normalizeSmallCaps, sourceText } from './domRuns';

function overlayOf(html: string): HTMLDivElement {
  const el = document.createElement('div');
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

const plain = (el: HTMLElement): string => runsToPlainText(domToRuns(el));

/** Every reader agrees on `el`'s text: the runs, `sourceText`, and the caret offsets, which round-trip. */
function expectReadersAgree(el: HTMLElement, text: string): void {
  expect(plain(el)).toBe(text);
  expect(sourceText(el)).toBe(text);
  expect(domPositionToCharOffset(el, el, el.childNodes.length)).toBe(text.length);
  for (let at = 0; at <= text.length; at++) {
    const pos = charOffsetToDomPosition(el, at)!;
    expect(domPositionToCharOffset(el, pos.node, pos.offset)).toBe(at);
  }
}

describe('block boundaries in the overlay', () => {
  it('reads a <br> that ends its line before a block as that line break alone', () => {
    expectReadersAgree(overlayOf('first<br><div>second</div>'), 'first\nsecond');
  });

  it('ends a block\'s line where the block closes', () => {
    expectReadersAgree(overlayOf('<div>first</div>second'), 'first\nsecond');
  });

  it('reads an empty block held open by its <br> as one blank line', () => {
    expectReadersAgree(overlayOf('<div>one</div><div><br></div><div>two</div>'), 'one\n\ntwo');
  });

  it('keeps reading a block after text, and blocks in a row, as one break each', () => {
    expectReadersAgree(overlayOf('ab<div>cd</div>'), 'ab\ncd');
    expectReadersAgree(overlayOf('<p>ab</p><p>cd</p>'), 'ab\ncd');
  });

  it('places a block in a break stand-in the same way for every reader', () => {
    expectReadersAgree(overlayOf('abc<span data-break="2028"><div>x</div>\n</span>'), 'abc\nx\n ');
  });
});

describe('break stand-ins an edit changed', () => {
  it('keeps the style of text an edit put in a stand-in', () => {
    const el = overlayOf('<span data-run="">a<span data-break="2028">\n<b>x</b></span></span>');
    expect(domToRuns(el)).toEqual([{ text: 'a ' }, { text: 'x', bold: true }]);
    normalizeSmallCaps(el);
    expect(domToRuns(el)).toEqual([{ text: 'a ' }, { text: 'x', bold: true }]);
  });

  it('restores the hard break a formatting command wrapped in an element', () => {
    const el = overlayOf('<span data-run="">a<span data-break="2028"><b>\n</b></span>b</span>');
    expect(plain(el)).toBe('a b');
    normalizeSmallCaps(el);
    expect(plain(el)).toBe('a b');
  });

  it('keeps a zero-width space typed ahead of a line separator\'s stand-in', () => {
    expectReadersAgree(overlayOf('<span data-break="2028">​\n</span>b'), '​ b');
  });
});

it('preserves a zero-width space inserted before a standalone carriage return', () => {
  const overlay = overlayOf('');
  appendOverlayText(overlay, '\rb');
  overlay.querySelector('[data-break]')!.prepend('\u200b');
  expectReadersAgree(overlay, '\u200b\rb');
});
