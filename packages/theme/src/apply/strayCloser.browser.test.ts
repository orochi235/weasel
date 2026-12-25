import { afterEach, expect, test, vi } from 'vitest';
import { applyTheme, __resetThemeSheet } from './applyTheme';
import { defineTheme } from '../model/theme';

afterEach(() => { document.adoptedStyleSheets = []; __resetThemeSheet(); vi.restoreAllMocks(); });

/** What the sheet's rules, scrollbar rules among them, declare `--wzl-font-ui` as. */
const fontUi = (): string[] => document.adoptedStyleSheets
  .flatMap((s) => [...s.cssRules] as CSSStyleRule[])
  .map((r) => r.style.getPropertyValue('--wzl-font-ui').trim())
  .filter((v) => v !== '');

test.each(['serif)', 'serif ]'])('the browser drops a custom property holding %s, and applyTheme leaves it out', (value) => {
  expect(CSS.supports('--wzl-font-ui', value)).toBe(false);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  applyTheme(document.createElement('div'), defineTheme({ name: 'stray', pins: { 'font-ui': value } }), { mode: 'dark' });
  expect(document.adoptedStyleSheets[0].cssRules.length).toBeGreaterThan(0);
  expect(fontUi()).toEqual([]);
  expect(warn).toHaveBeenCalled();
});

test('the browser keeps a value whose brackets close, and so does applyTheme', () => {
  const value = "var(--a, [x] f(')'))";
  expect(CSS.supports('--wzl-font-ui', value)).toBe(true);
  applyTheme(document.createElement('div'), defineTheme({ name: 'closed', pins: { 'font-ui': value } }), { mode: 'dark' });
  expect(fontUi()).toEqual([value]);
});
