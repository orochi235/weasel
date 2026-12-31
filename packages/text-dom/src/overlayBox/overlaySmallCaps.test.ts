import { describe, expect, it, vi } from 'vitest';
import { htmlToRuns } from '../paste/pasteRuns';
import { charOffsetToDomPosition, domPositionToCharOffset, domToRuns, normalizeSmallCaps, runsToDom } from '../domText/domRuns';

it('keeps a combining mark in the small-caps piece of the letter it sits on', () => {
  const parent = document.createElement('div');
  runsToDom([{ text: 'café', fontVariantCaps: 'small-caps' }], parent);
  const pieces = Array.from(parent.querySelectorAll('[data-small-caps]'), (p) => p.textContent);
  expect(pieces).toEqual(['café']);
});

it('reads only the last word before each capitalized run, not the whole text before it', () => {
  const runs = Array.from({ length: 40 }, (_, i) => ({ text: `word${i} `, italic: i % 2 === 0, fontVariantCaps: 'small-caps' as const, textTransform: 'capitalize' as const }));
  const segment = vi.spyOn(Intl.Segmenter.prototype, 'segment');
  const parent = document.createElement('div');
  runsToDom(runs, parent);
  const longest = Math.max(...segment.mock.calls.map(([text]) => text.length));
  segment.mockRestore();
  expect(longest).toBeLessThan(20);
  // Each run opens a word, which capitalize keeps full size.
  expect(Array.from(parent.querySelectorAll('[data-run]'), (r) => r.firstChild?.textContent)).toEqual(runs.map(() => 'w'));
});

it('reads a word that runs across a run edge as one', () => {
  const parent = document.createElement('div');
  runsToDom([
    { text: 'ab', fontVariantCaps: 'small-caps', textTransform: 'capitalize' },
    { text: 'cd', italic: true, fontVariantCaps: 'small-caps', textTransform: 'capitalize' },
  ], parent);
  expect(parent.children[1].querySelector('[data-small-caps]')?.textContent).toBe('cd');
});

/** `parent`'s DOM text, hidden elements left out and each small-caps piece bracketed. */
function shown(parent: Element): string {
  let out = '';
  const walk = (n: Node): void => {
    if (n.nodeType === 3) { out += (n as Text).data; return; }
    const el = n as HTMLElement;
    if (el.hidden) return;
    const small = el.hasAttribute('data-small-caps');
    if (small) out += '[';
    el.childNodes.forEach(walk);
    if (small) out += ']';
  };
  parent.childNodes.forEach(walk);
  return out;
}

describe('a character the canvas draws as other text', () => {
  it('shows ẞ under lowercase as the two small capitals the canvas draws, and reads back as ẞ', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'aẞb', fontVariantCaps: 'small-caps', textTransform: 'lowercase' }], parent);
    expect(shown(parent)).toBe('[a][SS][b]');
    expect(domToRuns(parent).map((r) => r.text).join('')).toBe('aẞb');
    expect(normalizeSmallCaps(parent)).toBe(false);
  });

  it('shows ß and ﬁ under capitalize as a full capital and a small one', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ß ﬁ', fontVariantCaps: 'small-caps', textTransform: 'capitalize' }], parent);
    expect(shown(parent)).toBe('S[S] F[I]');
    expect(domToRuns(parent).map((r) => r.text).join('')).toBe('ß ﬁ');
    expect(normalizeSmallCaps(parent)).toBe(false);
  });

  it('puts a caret beside the stand-in, never in it', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ß', fontVariantCaps: 'small-caps', textTransform: 'capitalize' }], parent);
    const stand = parent.querySelector('[data-shows]')!;
    const after = charOffsetToDomPosition(parent, 1)!;
    expect(stand.contains(after.node)).toBe(false);
    expect(domPositionToCharOffset(parent, after.node, after.offset)).toBe(1);
    const before = charOffsetToDomPosition(parent, 0)!;
    expect(stand.contains(before.node)).toBe(false);
    expect(domPositionToCharOffset(parent, before.node, before.offset)).toBe(0);
  });

  it('pastes a copied stand-in as the character it stands in for', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ß', fontVariantCaps: 'small-caps', textTransform: 'capitalize' }], parent);
    expect(htmlToRuns(parent.innerHTML).map((r) => r.text).join('')).toBe('ß');
  });

  it('drops the stand-in once the text around it no longer expands it', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ß', fontVariantCaps: 'small-caps', textTransform: 'capitalize' }], parent);
    parent.querySelector('[data-run]')!.prepend('a');
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(shown(parent)).toBe('a[ß]');
    expect(parent.querySelector('[data-shows]')).toBeNull();
  });
});
