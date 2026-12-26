import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, __resetThemeSheet } from './applyTheme';
import { defineTheme } from '../model/theme';

const textOf = (root: Document | ShadowRoot): string => {
  const adopted = (root.adoptedStyleSheets ?? []).flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n');
  return adopted + (root.querySelector('#wzl-themes')?.textContent ?? '');
};
const themed = (name: string, accent: string) => defineTheme({ name, pins: { 'color-accent': accent } });
const div = (): HTMLDivElement => document.body.appendChild(document.createElement('div'));

describe('applyTheme: what it publishes, and for how long', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.adoptedStyleSheets = [];
    __resetThemeSheet();
  });

  it('takes a rule out of the sheet once the last element holding it lets go', () => {
    const theme = themed('one', '#111111');
    const a = applyTheme(div(), theme, { mode: 'light' });
    const b = applyTheme(div(), theme, { mode: 'light' });
    a();
    expect(textOf(document)).toContain('#111111');
    b();
    b();
    expect(textOf(document)).not.toContain('#111111');
  });

  it('takes its attributes off the element it let go of', () => {
    const el = div();
    applyTheme(el, themed('one', '#111111'), { mode: 'dark' })();
    expect(el.hasAttribute('data-wzl-theme')).toBe(false);
    expect(el.hasAttribute('data-wzl-mode')).toBe(false);
  });

  it('lets go of what an element held when the element is given another theme', () => {
    const el = div();
    const first = applyTheme(el, themed('one', '#111111'), { mode: 'light' });
    applyTheme(el, themed('two', '#222222'), { mode: 'light' });
    expect(textOf(document)).not.toContain('#111111');
    // The first release is spent: it must not strip what the element holds now.
    first();
    expect(el.getAttribute('data-wzl-theme')).toBe('two');
    expect(textOf(document)).toContain('#222222');
  });

  it('holds only the live themes of a page that mints one per instance', () => {
    for (let i = 0; i < 20; i++) applyTheme(div(), themed(`minted-${i}`, '#333333'), { mode: 'light' })();
    expect(textOf(document)).toBe('');
  });

  it('keeps two definitions sharing a name apart, each on its own subtree', () => {
    const a = div();
    const b = div();
    applyTheme(a, themed('app', '#aaaaaa'), { mode: 'light' });
    const releaseB = applyTheme(b, themed('app', '#bbbbbb'), { mode: 'light' });
    const css = textOf(document);
    expect(css).toContain('#aaaaaa');
    expect(css).toContain('#bbbbbb');
    expect(a.hasAttribute('data-wzl-variant')).toBe(false);
    expect(b.getAttribute('data-wzl-variant')).toBe('1');
    // The second rule is kept to its own elements, at the first's specificity.
    expect(css).toMatch(/\[data-wzl-theme=.app.\][^{]*:where\(\[data-wzl-variant=.1.\]\)\s*\{[^}]*#bbbbbb/);
    expect(css.indexOf('#aaaaaa')).toBeLessThan(css.indexOf('#bbbbbb'));
    releaseB();
    expect(b.hasAttribute('data-wzl-variant')).toBe(false);
    expect(textOf(document)).not.toContain('#bbbbbb');
  });

  it('keeps the first same-named definition\'s declarations off the second\'s elements', () => {
    const a = div();
    const b = div();
    applyTheme(a, defineTheme({ name: 'app', pins: { 'button-h': '40px' } }), { mode: 'light' });
    applyTheme(b, defineTheme({ name: 'app', pins: { 'color-accent': '#bbbbbb' } }), { mode: 'light' });
    expect(getComputedStyle(a).getPropertyValue('--wzl-button-h').trim()).toBe('40px');
    expect(getComputedStyle(b).getPropertyValue('--wzl-button-h').trim()).not.toBe('40px');
    expect(getComputedStyle(b).getPropertyValue('--wzl-color-accent').trim()).toBe('#bbbbbb');
  });

  describe('same-named themes whose selectors overlap', () => {
    const mode = { default: 'dark', values: { dark: {}, light: {} } };
    const density = { default: 'compact', values: { compact: {}, roomy: {} } };
    const modeFirst = defineTheme({ name: 'brand', extends: null, axes: { mode, density }, pins: { surface: '#111111' } });
    const densityFirst = defineTheme({ name: 'brand', extends: null, axes: { density, mode }, pins: { surface: '#222222' } });
    const modeOnly = defineTheme({ name: 'brand', extends: null, axes: { mode }, pins: { surface: '#333333', 'only-mode': '1px' } });
    const surface = (el: HTMLElement) => getComputedStyle(el).getPropertyValue('--wzl-surface').trim();

    it.each([
      ['mode, density first', [modeFirst, densityFirst]],
      ['density, mode first', [densityFirst, modeFirst]],
    ] as const)('keep each root its own surface, applied %s', (_, [first, second]) => {
      const a = div();
      const b = div();
      applyTheme(a, first, { mode: 'dark', density: 'compact' });
      applyTheme(b, second, { mode: 'dark', density: 'compact' });
      expect(surface(a)).toBe(first === modeFirst ? '#111111' : '#222222');
      expect(surface(b)).toBe(second === modeFirst ? '#111111' : '#222222');
    });

    it('keep a rule on fewer axes off the elements of one on more', () => {
      const a = div();
      const b = div();
      const releaseA = applyTheme(a, modeOnly, { mode: 'dark' });
      applyTheme(b, modeFirst, { mode: 'dark', density: 'compact' });
      expect(surface(a)).toBe('#333333');
      expect(surface(b)).toBe('#111111');
      expect(getComputedStyle(b).getPropertyValue('--wzl-only-mode').trim()).toBe('');
      // Released and held again, the id is still one nobody else overlapping holds.
      releaseA();
      applyTheme(a, modeOnly, { mode: 'dark' });
      expect(a.getAttribute('data-wzl-variant')).not.toBe(b.getAttribute('data-wzl-variant'));
      expect(surface(a)).toBe('#333333');
      expect(surface(b)).toBe('#111111');
    });
  });

  it('publishes into the shadow root an element lives in, not the document around it', () => {
    const host = div();
    const shadow = host.attachShadow({ mode: 'open' });
    const el = shadow.appendChild(document.createElement('div'));
    const release = applyTheme(el, themed('inner', '#444444'), { mode: 'light' });
    expect(textOf(shadow)).toContain('#444444');
    expect(textOf(document)).not.toContain('#444444');
    release();
    expect(textOf(shadow)).not.toContain('#444444');
  });

  it('publishes into the document an element belongs to, when that is not this one', () => {
    const other = document.implementation.createHTMLDocument('popout');
    const el = other.body.appendChild(other.createElement('div'));
    applyTheme(el, themed('popout', '#555555'), { mode: 'light' });
    expect(textOf(other)).toContain('#555555');
    expect(textOf(document)).not.toContain('#555555');
  });

  it('keeps two same-named themes apart when their axes differ only by case, which HTML reads as one attribute', () => {
    const app = (axis: string, accent: string) => defineTheme({
      name: 'app', extends: null, axes: { [axis]: { default: 'dark', values: { dark: {} } } }, pins: { 'color-accent': accent },
    });
    const upper = div();
    const lower = div();
    applyTheme(upper, app('Mode', '#aa0000'), { Mode: 'dark' });
    applyTheme(lower, app('mode', '#00aa00'), { mode: 'dark' });
    const accentOf = (el: Element) => ([...document.adoptedStyleSheets, ...document.styleSheets].flatMap((s) => [...s.cssRules]) as CSSStyleRule[])
      .filter((r) => r.selectorText && el.matches(r.selectorText))
      .map((r) => r.style.getPropertyValue('--wzl-color-accent').trim())
      .filter((v) => v !== '');
    expect(upper.hasAttribute('data-wzl-variant')).toBe(false);
    expect(lower.getAttribute('data-wzl-variant')).toBe('1');
    expect(accentOf(upper)).toEqual(['#aa0000']);
    expect(accentOf(lower)).toEqual(['#00aa00']);
  });

  it('writes nothing back into a root when an application from before a sheet reset is released', () => {
    const a = applyTheme(div(), themed('one', '#111111'), { mode: 'light' });
    applyTheme(div(), themed('two', '#222222'), { mode: 'light' });
    __resetThemeSheet();
    a();
    expect(textOf(document)).toBe('');
  });

  describe('an element that applies a theme to itself when its data-wzl-theme changes', () => {
    /** Defines a custom element calling `react` with itself and the new value of its `data-wzl-theme`. */
    function reacting(tag: string, react: (el: HTMLElement, value: string | null) => void): HTMLElement {
      customElements.define(tag, class extends HTMLElement {
        static observedAttributes = ['data-wzl-theme'];
        attributeChangedCallback(_: string, __: string | null, value: string | null) { react(this, value); }
      });
      return document.body.appendChild(document.createElement(tag));
    }

    it('lets the application it makes inside another win whole, and leaves the sheet empty once both are released', () => {
      const releases: (() => void)[] = [];
      const local = defineTheme({ name: 'editor-local', extends: null, axes: { tone: { default: 'calm', values: { calm: {} } } }, pins: { 'color-accent': '#222222' } });
      const el = reacting('wzl-nested-apply', (self, value) => {
        if (value === 'editor') releases.push(applyTheme(self, local, { tone: 'calm' }));
      });
      const outer = applyTheme(el, themed('editor', '#111111'), { mode: 'dark' });
      expect(el.getAttribute('data-wzl-theme')).toBe('editor-local');
      expect(el.getAttribute('data-wzl-tone')).toBe('calm');
      expect(el.hasAttribute('data-wzl-mode')).toBe(false);
      expect(textOf(document)).not.toContain('#111111');
      expect(textOf(document)).toContain('#222222');
      outer();
      expect(el.getAttribute('data-wzl-theme')).toBe('editor-local');
      releases[0]();
      expect(textOf(document)).toBe('');
      expect([...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-wzl-'))).toEqual([]);
    });

    it('stops taking attributes off once a reaction to its release applies a theme again', () => {
      const releases: (() => void)[] = [];
      const fallback = themed('fallback', '#333333');
      const el = reacting('wzl-release-apply', (self, value) => {
        if (value === null && releases.length === 0) releases.push(applyTheme(self, fallback, { mode: 'light' }));
      });
      const release = applyTheme(el, themed('editor', '#111111'), { mode: 'dark' });
      release();
      expect(el.getAttribute('data-wzl-theme')).toBe('fallback');
      expect(el.getAttribute('data-wzl-mode')).toBe('light');
      expect(textOf(document)).not.toContain('#111111');
      releases[0]();
      expect(textOf(document)).toBe('');
    });
  });
});
