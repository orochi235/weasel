import '../generated/tokens.css';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { applyTheme } from './applyTheme';
import { defineTheme, weaselTheme } from '../model/theme';

afterEach(() => document.body.replaceChildren());

// The browser setup hides every scrollbar so layout is the same on every node; these tests read them.
const hiders = () =>
  [...document.querySelectorAll('style')].filter((s) => s.textContent?.includes('scrollbar-width: none !important'));
beforeAll(() => hiders().forEach((s) => (s.sheet!.disabled = true)));
afterAll(() => hiders().forEach((s) => (s.sheet!.disabled = false)));

const sheet = document.createElement('style');
sheet.textContent = '.mine { scrollbar-width: none; scrollbar-color: red blue }';
document.head.append(sheet);

const native = defineTheme({
  name: 'native-bars',
  extends: weaselTheme,
  pins: { 'scrollbar-color': { value: 'auto', type: 'string' }, 'scrollbar-width': { value: 'auto', type: 'string' } },
});

/** A scroller inside `parent`, under an element `theme` is applied to when one is given. */
function scroller(parent: ParentNode = document.body, theme?: Parameters<typeof applyTheme>[1]): CSSStyleDeclaration {
  const themed = document.createElement('div');
  const pane = document.createElement('div');
  themed.append(pane);
  parent.append(themed);
  if (theme) applyTheme(themed, theme);
  return getComputedStyle(pane);
}

describe('scrollbars', () => {
  test('are quiet by default: a thin thumb on a transparent track', () => {
    const style = scroller();
    expect(style.scrollbarWidth).toBe('thin');
    expect(style.scrollbarColor).toMatch(/ rgba\(0, 0, 0, 0\)$/);
  });

  test("are the platform's own under a theme pinning both tokens to auto", () => {
    const style = scroller(document.body, native);
    expect(style.scrollbarWidth).toBe('auto');
    expect(style.scrollbarColor).toBe('auto');
  });

  test('lose to a class on the scroller', () => {
    const pane = document.createElement('div');
    pane.className = 'mine';
    document.body.append(pane);
    expect(getComputedStyle(pane).scrollbarWidth).toBe('none');
    expect(getComputedStyle(pane).scrollbarColor).toBe('rgb(255, 0, 0) rgb(0, 0, 255)');
  });

  test.each([
    ["takes the theme root's scrollbar-color", weaselTheme, /rgba\(0, 0, 0, 0\)$/],
    ['leaves it to the platform without scrollbar tokens', defineTheme({ name: 'bare', extends: null }), /^auto$/],
  ])('a shadow root themed by applyTheme %s', (_, theme, expected) => {
    const host = document.createElement('div');
    document.body.append(host);
    // The host pins the platform's, so only the shadow root's own rule can make the color anything else.
    applyTheme(host, native);
    expect(scroller(host.attachShadow({ mode: 'open' }), theme).scrollbarColor).toMatch(expected);
  });

  test('lose to a class on the element applyTheme themes', () => {
    const el = document.createElement('div');
    el.className = 'mine';
    document.body.append(el);
    applyTheme(el, weaselTheme);
    expect(getComputedStyle(el).scrollbarWidth).toBe('none');
    expect(getComputedStyle(el).scrollbarColor).toBe('rgb(255, 0, 0) rgb(0, 0, 255)');
  });

  test("take a theme's scrollbar-width inside a shadow root, where tokens.css cannot reach", () => {
    const host = document.createElement('div');
    document.body.append(host);
    const hidden = defineTheme({ name: 'no-bars', extends: weaselTheme, pins: { 'scrollbar-width': { value: 'none', type: 'string' } } });
    expect(scroller(host.attachShadow({ mode: 'open' }), hidden).scrollbarWidth).toBe('none');
  });

  describe('a standalone theme in a shadow root declares only the scrollbar properties it has a token for', () => {
    /** A scroller under an element `theme` is applied to, in a shadow root whose host carries `hostStyle` and whose own sheet is `css`. */
    function shadowed(theme: Parameters<typeof applyTheme>[1], hostStyle: string, css: string): CSSStyleDeclaration {
      const host = document.createElement('div');
      host.setAttribute('style', hostStyle);
      document.body.append(host);
      const shadow = host.attachShadow({ mode: 'open' });
      const own = document.createElement('style');
      own.textContent = css;
      shadow.append(own);
      return scroller(shadow, theme);
    }
    const standalone = (name: string, pins: Record<string, { value: string; type: 'string' }>) => defineTheme({ name, extends: null, pins });

    test('a width-only theme leaves an inherited scrollbar-color alone', () => {
      const style = shadowed(standalone('width-only', { 'scrollbar-width': { value: 'thin', type: 'string' } }), 'scrollbar-color: red blue', '');
      expect(style.scrollbarWidth).toBe('thin');
      expect(style.scrollbarColor).toBe('rgb(255, 0, 0) rgb(0, 0, 255)');
    });

    test("a color-only theme leaves the author's scrollbar-width alone", () => {
      const style = shadowed(standalone('color-only', { 'scrollbar-color': { value: 'red blue', type: 'string' } }), '', '* { scrollbar-width: none }');
      expect(style.scrollbarColor).toBe('rgb(255, 0, 0) rgb(0, 0, 255)');
      expect(style.scrollbarWidth).toBe('none');
    });

    test("a mistyped width pin, left out of the rule, leaves the author's scrollbar-width alone", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const style = shadowed(standalone('mistyped', { 'scrollbar-width': { value: 'thin;', type: 'string' } }), '', '* { scrollbar-width: none }');
      expect(style.scrollbarWidth).toBe('none');
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
  });
});
