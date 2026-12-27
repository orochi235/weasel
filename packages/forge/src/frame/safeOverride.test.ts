import { expect, it } from 'vitest';
import { isSafeOverride } from './safeOverride';

it('takes a value that closes everything it opens', () => {
  for (const value of ['#ff0000', 'rgb(1, 2, 3)', 'calc((1px + 2px) * 3)', '"a,b"', "url('x.png')", 'a /* note */ b', '[name]', 'var(--a, rgb(1 2 3 / 50%))',
    '"a;b!{c}"', 'a /* ;!{} */ b', 'url("data:image/png;base64,AA==")', 'url(data:image/png;base64,AA==)', 'url( "a;b" )', 'url(a/*b.png)', 'f(a;b!c)', 'a\\;b', 'a\\\\']) {
    expect([value, isSafeOverride('--a', value)]).toEqual([value, true]);
  }
});

it('refuses a value that could close the declaration, or reaches past its own end', () => {
  for (const value of ['#ff0000;', 'a}', '{accent}', 'rgb(1, 2, 3', 'calc(1px))', '"open', "'open", 'a /* open', '(]', 'a\\',
    'red !important', '"a" ; b', 'url(/*);x*/)', 'u\\72l(/*);x*/)', 'url(a"b")', '#url(a/*)', '"a\rb"', '(a})']) {
    expect([value, isSafeOverride('--a', value)]).toEqual([value, false]);
  }
});

it('takes a name with letters outside ASCII', () => {
  expect(isSafeOverride('--café', 'blue')).toBe(true);
  expect(isSafeOverride('--色-1', 'blue')).toBe(true);
});

it('refuses a name that is not a custom property', () => {
  expect(isSafeOverride('color', 'red')).toBe(false);
  expect(isSafeOverride('--a b', 'red')).toBe(false);
  expect(isSafeOverride('--a:x', 'red')).toBe(false);
});
