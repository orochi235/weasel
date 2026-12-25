import { describe, it, expect, beforeEach, vi } from 'vitest';
import { applyTheme, __resetThemeSheet } from './applyTheme';
import { declaredAxisChoice } from '../model/resolveTheme';
import { defineTheme, weaselTheme, type Theme } from '../model/theme';

/** Read whichever delivery mechanism applyTheme chose. */
function readSheetText(): string {
  const adopted = (document.adoptedStyleSheets ?? [])
    .flatMap((s) => [...s.cssRules].map((r) => r.cssText))
    .join('\n');
  const styleEl = document.getElementById('wzl-themes')?.textContent ?? '';
  return adopted + styleEl;
}

describe('applyTheme', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.adoptedStyleSheets = [];
    __resetThemeSheet();
  });

  it('stamps the theme and mode attributes', () => {
    const el = document.createElement('div');
    applyTheme(el, weaselTheme, { mode: 'light' });
    expect(el.getAttribute('data-wzl-theme')).toBe('weasel');
    expect(el.getAttribute('data-wzl-mode')).toBe('light');
  });

  describe('a selection the theme cannot take', () => {
    const modeOnly = (name: string) =>
      defineTheme({ name, extends: null, axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } } });
    const warnings = (spy: { mock: { calls: unknown[][] } }, name: string) =>
      spy.mock.calls.map(([m]) => String(m)).filter((m) => m.includes(`"${name}"`));

    it('warns once of an axis value the theme lacks, and applies the default', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const el = document.createElement('div');
      applyTheme(el, modeOnly('drak-value'), { mode: 'drak' });
      applyTheme(document.createElement('div'), modeOnly('drak-value'), { mode: 'drak' });
      expect(el.getAttribute('data-wzl-mode')).toBe('dark');
      expect(warnings(warn, 'drak-value')).toEqual([
        '[weasel theme] applyTheme: theme "drak-value" has no mode "drak"; using "dark". Its mode values: dark, light.',
      ]);
      warn.mockRestore();
    });

    it('warns once of an axis the theme does not declare', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      applyTheme(document.createElement('div'), modeOnly('mdoe-name'), { mdoe: 'dark' });
      applyTheme(document.createElement('div'), modeOnly('mdoe-name'), { mdoe: 'light' });
      expect(warnings(warn, 'mdoe-name')).toHaveLength(1);
      expect(warnings(warn, 'mdoe-name')[0]).toMatch(/declares no axis "mdoe", so it is ignored\. Its axes: mode\./);
      warn.mockRestore();
    });

    it('stays quiet about an undeclared axis given `ignoreUnknownAxes`, or once `declaredAxisChoice` drops it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const theme = modeOnly('shared-selection');
      applyTheme(document.createElement('div'), theme, { mode: 'light', density: 'roomy' }, { ignoreUnknownAxes: true });
      applyTheme(document.createElement('div'), theme, declaredAxisChoice(theme, { mode: 'light', density: 'roomy' }));
      expect(warnings(warn, 'shared-selection')).toEqual([]);
      warn.mockRestore();
    });
  });

  it('leaves out a token value that would end its declaration or rule, and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hostile = defineTheme({
      name: 'hostile',
      pins: {
        'font-ui': 'serif; } * { color: red',
        'font-mono': "'Courier New, monospace",
        'font-body': "'A;{}' , serif",
      },
    });
    const warned = () => warn.mock.calls.map(([m]) => String(m)).filter((m) => m.includes('"hostile"'));
    applyTheme(document.createElement('div'), hostile, { mode: 'dark' });
    const once = warned();
    applyTheme(document.createElement('div'), hostile, { mode: 'dark' });
    const css = readSheetText();
    expect(css).not.toContain('color: red');
    expect(css).not.toContain('--wzl-font-ui:');
    expect(css).not.toContain('--wzl-font-mono:');
    expect(css).toMatch(/--wzl-font-body: *['"]A;{}['"] *, *serif/);
    expect(once.some((m) => m.includes('--wzl-font-ui,'))).toBe(true);
    expect(once.some((m) => m.includes('--wzl-font-mono,'))).toBe(true);
    expect(warned()).toEqual(once);
    warn.mockRestore();
  });

  it('leaves out a value that opens a comment, breaks a string, escapes its own semicolon, or closes a bracket it never opened, keeping every other rule', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hostile = [
      ['comment', 'serif /*'],
      ['newline', "'a\n;} * { color: red } '"],
      ['escape', 'serif \\'],
      ['paren', 'serif, var(--x'],
      ['bracket', 'serif ['],
      ['url', 'url(a.woff'],
      ['paren2', 'serif)'],
      ['bracket2', 'serif ]'],
      ['crossed', 'f([)]'],
    ];
    for (const [name, value] of hostile) {
      applyTheme(document.createElement('div'), defineTheme({ name, pins: { 'font-ui': value, 'accent-base': '#ff0000' } }), { mode: 'dark' });
    }
    applyTheme(document.createElement('div'), defineTheme({ name: 'plain', pins: { 'accent-base': '#0000ff' } }), { mode: 'dark' });
    // The token rules: a theme styling scrollbars also holds `:where()` rules putting them to work.
    const rules = ([...document.adoptedStyleSheets, ...document.styleSheets].flatMap((s) => [...s.cssRules]) as CSSStyleRule[])
      .filter((r) => !r.selectorText.startsWith(':where('));
    expect(rules.map((r) => /data-wzl-theme=['"]?(\w+)/.exec(r.selectorText)?.[1]).sort()).toEqual(['bracket', 'bracket2', 'comment', 'crossed', 'escape', 'newline', 'paren', 'paren2', 'plain', 'url']);
    for (const rule of rules) {
      if (!rule.selectorText.includes('plain')) expect(rule.style.getPropertyValue('--wzl-font-ui')).toBe('');
      expect(rule.style.getPropertyValue('--wzl-accent').trim()).not.toBe('');
    }
    warn.mockRestore();
  });

  it('keeps a value whose brackets close, quoted closers included', () => {
    applyTheme(document.createElement('div'), defineTheme({ name: 'closed', pins: { 'font-ui': "var(--a, [x] f(')'))" } }), { mode: 'dark' });
    expect(readSheetText()).toContain('--wzl-font-ui: var(--a,');
  });

  it('writes no inline custom properties', () => {
    const el = document.createElement('div');
    applyTheme(el, weaselTheme, { mode: 'light' });
    expect(el.getAttribute('style')).toBeNull();
  });

  it('moves its rule to a shadow root the element was mounted into, when applied again there', () => {
    const el = document.createElement('div');
    applyTheme(el, weaselTheme, { mode: 'light' });
    expect(readSheetText()).toContain('data-wzl-theme');
    const root = document.createElement('div').attachShadow({ mode: 'open' });
    root.appendChild(el);
    applyTheme(el, weaselTheme, { mode: 'light' });
    const inRoot = (root.adoptedStyleSheets ?? []).flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n') + (root.getElementById('wzl-themes')?.textContent ?? '');
    expect(inRoot).toContain('data-wzl-theme');
    expect(readSheetText()).not.toContain('data-wzl-theme');
  });

  it('emits one rule block per (theme, mode) pair, not per call', () => {
    applyTheme(document.createElement('div'), weaselTheme, { mode: 'light' });
    applyTheme(document.createElement('div'), weaselTheme, { mode: 'light' });
    applyTheme(document.createElement('div'), weaselTheme, { mode: 'light' });
    const hits = readSheetText().match(/(^|\n)\[data-wzl-theme="?'?weasel/g) ?? [];
    expect(hits).toHaveLength(1);
  });

  it('emits a distinct block for a custom theme', () => {
    const acme = defineTheme({ name: 'acme', pins: { 'accent-base': '#ff0000' } });
    applyTheme(document.createElement('div'), acme, { mode: 'dark' });
    const text = readSheetText();
    expect(text).toMatch(/data-wzl-theme="?'?acme/);
    expect(text).toContain('--wzl-accent: #ff0000');
  });

  it('writes a rule that matches its element when the theme name holds a quote or a backslash', () => {
    const el = document.createElement('div');
    document.body.append(el);
    applyTheme(el, defineTheme({ name: "bob's \\ theme", pins: { 'accent-base': '#ff0000' } }), { mode: 'dark' });
    const rules = [...document.adoptedStyleSheets, ...document.styleSheets].flatMap((s) => [...s.cssRules]) as CSSStyleRule[];
    expect(rules.some((r) => r.selectorText !== undefined && el.matches(r.selectorText))).toBe(true);
    el.remove();
  });

  it("writes the selected axis value's color scheme, as the stylesheet does", () => {
    const sepia = defineTheme({ name: 'sepia', axes: { mode: { default: 'dark', values: { sepia: { scheme: 'light' } } } } });
    applyTheme(document.createElement('div'), sepia, { mode: 'sepia' });
    expect(readSheetText()).toContain('color-scheme: light');
  });

  it('re-emits when a theme is redefined under the same name', () => {
    // `defineTheme` takes a caller-supplied name and enforces no uniqueness,
    // so an edit-and-reload (HMR, a theme editor) produces a new Theme with
    // the same name. Caching on the name alone would pin the first tokens.
    const el = document.createElement('div');
    const first = defineTheme({
      name: 'app',
      pins: { 'color-accent': '#111111' },
    });
    applyTheme(el, first, { mode: 'light' });
    expect(readSheetText()).toContain('#111111');

    const second = defineTheme({
      name: 'app',
      pins: { 'color-accent': '#222222' },
    });
    applyTheme(el, second, { mode: 'light' });
    expect(readSheetText()).toContain('#222222');
  });

  it('emits once for a theme applied repeatedly', () => {
    const el = document.createElement('div');
    const theme = defineTheme({ name: 'stable', pins: { 'color-accent': '#333333' } });
    applyTheme(el, theme, { mode: 'light' });
    applyTheme(el, theme, { mode: 'light' });
    applyTheme(el, theme, { mode: 'light' });
    const hits = readSheetText().split('#333333').length - 1;
    expect(hits).toBe(1);
  });

  it('stamps one attribute per axis and scopes the rule to all of them', () => {
    const dense = defineTheme({
      name: 'dense',
      axes: { density: { default: 'comfortable', values: { comfortable: {}, compact: {} } } },
      pins: { gap: { by: 'density', comfortable: '4px', compact: '3px' } },
    });
    const el = document.createElement('div');
    applyTheme(el, dense, { mode: 'light', density: 'compact' });
    expect(el.getAttribute('data-wzl-density')).toBe('compact');
    expect(el.getAttribute('data-wzl-mode')).toBe('light');
    expect(readSheetText()).toMatch(/data-wzl-theme=["']dense["']\]\[data-wzl-mode=["']light["']\]\[data-wzl-density=["']compact["']\]/);
    expect(readSheetText()).toContain('--wzl-gap: 3px');
  });
});

describe('applyTheme on a theme whose axis was loaded malformed', () => {
  it('warns and applies rather than throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const theme = { name: 'malformed-axis', extends: null, axes: { size: 'md' }, tokens: {} } as unknown as Theme;
    const el = document.createElement('div');
    expect(() => applyTheme(el, theme, { size: 'lg' })).not.toThrow();
    expect(el.hasAttribute('data-wzl-size')).toBe(false);
    expect(warn.mock.calls.some(([m]) => String(m).includes('has no size "lg"'))).toBe(true);
    warn.mockRestore();
  });
});
