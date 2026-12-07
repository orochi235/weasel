import { expect, it } from 'vitest';
import { runsToDom } from './domRuns';

it('keeps a combining mark in the small-caps piece of the letter it sits on', () => {
  const parent = document.createElement('div');
  runsToDom([{ text: 'café', fontVariantCaps: 'small-caps' }], parent);
  const pieces = Array.from(parent.querySelectorAll('[data-small-caps]'), (p) => p.textContent);
  expect(pieces).toEqual(['café']);
});
