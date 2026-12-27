import { afterEach, expect, it } from 'vitest';
import { baselineOf } from './baselineOf';

afterEach(() => document.body.replaceChildren());

/** `baselineOf(el)` measured from `el`'s top. */
function fromTop(text: string, style: string): number {
  const el = document.body.appendChild(document.createElement('p'));
  el.setAttribute('style', `margin: 0; font: 16px/20px sans-serif; ${style}`);
  el.textContent = text;
  return baselineOf(el) - el.getBoundingClientRect().top;
}

it('measures the first line of a text that wraps onto several', () => {
  const one = fromTop('one', '');
  expect(fromTop('one two three four five six', 'width: 3em')).toBeCloseTo(one, 0);
});

it('measures the first line of a text ending in a line break, and of one starting with one, under pre-wrap', () => {
  const one = fromTop('one', '');
  expect(fromTop('one\n', 'white-space: pre-wrap')).toBeCloseTo(one, 0);
  expect(fromTop('\none', 'white-space: pre-wrap')).toBeCloseTo(one + 20, 0);
});

it('measures the text shown after a hidden label', () => {
  const el = document.body.appendChild(document.createElement('p'));
  el.setAttribute('style', 'margin: 0; font: 16px/20px sans-serif');
  el.innerHTML = '<span style="display: none">hidden</span><span>shown</span>';
  expect(baselineOf(el) - el.getBoundingClientRect().top).toBeCloseTo(fromTop('shown', ''), 0);
});

it('measures the line a nonbreaking space takes, ahead of other text or alone', () => {
  const one = fromTop('one', '');
  expect(fromTop('\u00a0\none', 'white-space: pre-wrap')).toBeCloseTo(one, 0);
  expect(fromTop('\u00a0\u00a0', '')).toBeCloseTo(one, 0);
});

it('throws for an element that shows no text', () => {
  expect(() => fromTop(' \n ', '')).toThrow('shows no text');
});

it('puts the text back as it found it', () => {
  const el = document.body.appendChild(document.createElement('p'));
  el.textContent = '  spaced text';
  baselineOf(el);
  expect(el.childNodes).toHaveLength(1);
  expect(el.textContent).toBe('  spaced text');
});
