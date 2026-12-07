import { expect, it, vi } from 'vitest';
import { runsToDom } from './domRuns';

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
