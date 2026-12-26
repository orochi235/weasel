/**
 * Whatever `declarableValue` keeps, the browser reads as authored and cuts nothing after it short: a theme's rule
 * holding it computes the value an inline declaration of it computes, and the next theme's rule in the sheet survives.
 */
import * as fc from 'fast-check';
import { afterEach, expect, test, vi } from 'vitest';
import { applyTheme, __resetThemeSheet } from './applyTheme';
import { declarableValue } from './declarationValue';
import { refTarget } from '../model/dtcg/resolve';
import { defineTheme } from '../model/theme';

afterEach(() => {
  document.body.replaceChildren();
  document.adoptedStyleSheets = [];
  __resetThemeSheet();
  vi.restoreAllMocks();
});

/** What the browser computes for `value` declared as `--probe` inline, where nothing follows it to cut short. */
function inline(value: string): string {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.setProperty('--probe', value);
  const v = getComputedStyle(probe).getPropertyValue('--probe');
  probe.remove();
  return v;
}

/** The value as the sheet held it, and whether the rule after its own survived. */
function held(value: string, n: number): { computed: string; after: string } {
  const el = document.body.appendChild(document.createElement('div'));
  const next = document.body.appendChild(document.createElement('div'));
  applyTheme(el, defineTheme({ name: `probe${n}`, extends: null, pins: { 'font-ui': value } }), {});
  applyTheme(next, defineTheme({ name: `after${n}`, extends: null, pins: { 'font-mono': 'sentinel' } }), {});
  return {
    computed: getComputedStyle(el).getPropertyValue('--wzl-font-ui'),
    after: getComputedStyle(next).getPropertyValue('--wzl-font-mono').trim(),
  };
}

const TOKENS = [
  'serif', ' ', '\r\n', '\r', '\f', '\t', ',', '1px', '#a1', '/* c */', '/*', '*/', "'s;t'", '"q"', "'\\\r\n'", '\\', '\\;',
  'url(', 'url(data:a;b)', 'url( x.png )', 'f(', '(', ')', '[', ']', '{', '}', ';', '"', "'", 'a b', '-x', '!',
];
const value = fc.array(fc.constantFrom(...TOKENS), { minLength: 1, maxLength: 8 }).map((t) => t.join(''))
  .filter((v) => v.trim() !== '' && refTarget(v) === null);

test('a kept value computes as authored, and the next rule survives it', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  let n = 0;
  let kept = 0;
  await fc.assert(fc.property(value, (v) => {
    n++;
    const { computed, after } = held(v, n);
    expect(after).toBe('sentinel');
    if (declarableValue(v)) {
      kept++;
      expect(computed).toBe(inline(v));
    } else expect(computed).toBe('');
  }), { numRuns: 150 });
  expect(kept).toBeGreaterThan(20);
});

test.each([
  ['a closed comment', 'Oswald, /* fallback */ sans-serif'],
  ['a data URL', 'url(data:image/png;base64,iVBORw0KGgo=)'],
  ['an escaped CRLF in a string', '"a\\\r\nb"'],
  ['a semicolon in a block', 'f(a; b)'],
])('keeps %s as the browser reads it', (_, v) => {
  const { computed, after } = held(v, 0);
  expect(after).toBe('sentinel');
  expect(computed).not.toBe('');
  expect(computed).toBe(inline(v));
});
