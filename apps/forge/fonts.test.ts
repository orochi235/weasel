import { describe, expect, it } from 'vitest';
import { defineTheme, resolveTheme, weaselTheme } from '@weasel-js/theme';
import { FONT_GLOBALS, fontRule, fontTheme } from './fonts';

describe('fontRule', () => {
  it('declares Storybook’s defaults, snapped to what Oswald ships', () => {
    const rule = fontRule({});
    expect(rule).toContain('font-family: var(--wzl-font-ui); font-weight: 400; font-stretch: normal; font-style: normal;');
    expect(rule).toContain('--wzl-font-ui: Oswald, system-ui, sans-serif;');
  });

  it('points weasel’s default face at the chosen family, and leaves a slot on Theme alone', () => {
    const rule = fontRule({ fontFamily: 'helvetica' });
    expect(rule).toContain('--wzl-font-ui: "Helvetica Neue", Helvetica, Arial, sans-serif;');
    for (const face of ['display', 'body', 'mono']) expect(rule).not.toContain(`--wzl-font-${face}:`);
  });

  it('sets numeric text in the chosen UI face, whose own figures replace Oswald Tabular', () => {
    expect(fontRule({ fontFamily: 'helvetica' })).toContain('--wzl-font-numeric: var(--wzl-font-ui);');
    expect(fontRule({})).not.toContain('--wzl-font-numeric');
  });

  it('points each other slot at the family its own global picks', () => {
    const rule = fontRule({ fontDisplay: 'lato', fontBody: 'inter', fontMono: 'jetbrains' });
    expect(rule).toContain('--wzl-font-display: Lato, system-ui, sans-serif;');
    expect(rule).toContain('--wzl-font-body: Inter, system-ui, sans-serif;');
    expect(rule).toContain('--wzl-font-mono: "JetBrains Mono", ui-monospace, monospace;');
  });

  it('declares the font tokens at the scope alone, on a selector that outranks the theme’s own [data-wzl-theme][data-wzl-mode] rule', () => {
    const rule = fontRule({}, '[data-fg-host="a"]');
    expect(rule).toMatch(/\[data-fg-host="a"\]:not\(#fg-font-globals\) \{[^}]*--wzl-font-ui:/);
    // A box a story themes explicitly keeps the theme its provider publishes.
    expect(rule).not.toMatch(/\[data-wzl-theme\][^{]*\{[^}]*--wzl-font-ui:/);
  });

  it('points each token that aliases a slot back at the slot, which the theme resolves to a literal', () => {
    const rule = fontRule({ fontDisplay: 'lato', fontMono: 'jetbrains' });
    expect(rule).toContain('--wzl-panel-title-font: var(--wzl-font-display);');
    expect(rule).toContain('--wzl-stance-debug-title-font: var(--wzl-font-mono);');
    expect(fontRule({})).not.toContain('--wzl-panel-title-font');
  });

  it('has form controls inherit the font, which they do not by default', () => {
    expect(fontRule({})).toContain(':where(:root) :where(button, input, select, textarea) { font: inherit; }');
  });

  it('sets code elements in the theme’s code and mono faces rather than the browser’s monospace', () => {
    expect(fontRule({})).toContain(':where(:root) :where(kbd, samp) { font-family: var(--wzl-font-mono); }');
    expect(fontRule({})).toContain(':where(:root) :where(code, pre) { font-family: var(--wzl-font-code); }');
  });

  it('sets code in a mono the toolbar names, and in the theme’s own code face otherwise', () => {
    expect(fontRule({ fontMono: 'jetbrains' })).toContain('--wzl-font-code: var(--wzl-font-mono);');
    expect(fontRule({})).not.toContain('--wzl-font-code:');
    expect(resolveTheme(fontTheme(weaselTheme, { fontMono: 'jetbrains' }), { mode: 'light' })['--wzl-font-code']).toMatch(/^['"]?JetBrains Mono/);
  });

  it('snaps a weight to the nearest the font ships, the lighter on a tie', () => {
    expect(fontRule({ fontFamily: 'helvetica', fontWeight: '600' })).toContain('font-weight: 500;');
    expect(fontRule({ fontFamily: 'ptSans', fontWeight: '900' })).toContain('font-weight: 700;');
  });

  it('sets the snapped weight on a lab root under the scope, whose own stylesheet sets a lighter one', () => {
    expect(fontRule({ fontFamily: 'inter', fontWeight: '700' }, '[data-fg-host="a"]')).toContain('[data-fg-host="a"] .lk-root { font-weight: 700; }');
    expect(fontRule({ fontFamily: 'helvetica', fontWeight: '600' })).toContain(':root .lk-root { font-weight: 500; }');
  });

  it('snaps a width to the nearest the font ships', () => {
    expect(fontRule({ fontFamily: 'helvetica', fontStretch: 'condensed' })).toContain('font-stretch: condensed;');
    expect(fontRule({ fontFamily: 'futura', fontStretch: 'ultra-condensed' })).toContain('font-stretch: condensed;');
    expect(fontRule({ fontFamily: 'inter', fontStretch: 'condensed' })).toContain('font-stretch: normal;');
  });

  it('turns italic off for a font with no italic face', () => {
    expect(fontRule({ fontFamily: 'inter', fontStyle: 'italic' })).toContain('font-style: italic;');
    expect(fontRule({ fontFamily: 'oswald', fontStyle: 'italic' })).toContain('font-style: normal;');
  });

  it('uses Oswald for a family it does not know', () => {
    expect(fontRule({ fontFamily: 'comic' })).toContain('--wzl-font-ui: Oswald, system-ui, sans-serif;');
  });
});

describe('FONT_GLOBALS', () => {
  it('declares a family per slot, weight, width and italic, each defaulting to one of its own options', () => {
    expect(Object.fromEntries(Object.entries(FONT_GLOBALS).map(([key, d]) => [key, d.default]))).toEqual({
      fontFamily: 'oswald',
      fontDisplay: 'theme',
      fontBody: 'theme',
      fontMono: 'theme',
      fontWeight: '400',
      fontStretch: 'normal',
      fontStyle: 'normal',
    });
    for (const declaration of Object.values(FONT_GLOBALS)) {
      expect(declaration.options.map((o) => o.value)).toContain(declaration.default);
    }
  });

  it('offers only the weights, widths and italic the chosen font ships', () => {
    const shown = (key: string, globals: Record<string, string>) =>
      FONT_GLOBALS[key]!.options.map((option) => option.value).filter((value) => FONT_GLOBALS[key]!.shows!(value, globals));
    expect(shown('fontStretch', { fontFamily: 'oswald' })).toEqual(['normal']);
    expect(shown('fontStretch', { fontFamily: 'futura' })).toEqual(['condensed', 'normal']);
    expect(shown('fontStyle', { fontFamily: 'oswald' })).toEqual(['normal']);
    expect(shown('fontStyle', { fontFamily: 'inter' })).toEqual(['normal', 'italic']);
    expect(shown('fontWeight', { fontFamily: 'oswald' })).toEqual(['200', '300', '400']);
  });

  it('defaults each global to a value the default font shows', () => {
    const defaults = Object.fromEntries(Object.entries(FONT_GLOBALS).map(([key, d]) => [key, String(d.default)]));
    for (const [key, declaration] of Object.entries(FONT_GLOBALS)) {
      if (declaration.shows) expect(declaration.shows(defaults[key]!, defaults), key).toBe(true);
    }
  });
});

describe('fontTheme', () => {
  it('sets each slot to its chosen family, and leaves a slot on Theme alone', () => {
    const tokens = resolveTheme(fontTheme(weaselTheme, { fontFamily: 'inter', fontMono: 'jetbrains' }), { mode: 'light' });
    const base = resolveTheme(weaselTheme, { mode: 'light' });
    expect(tokens['--wzl-font-ui']).toMatch(/^Inter\b/);
    expect(tokens['--wzl-font-mono']).toMatch(/^['"]?JetBrains Mono/);
    for (const name of ['--wzl-font-display', '--wzl-font-body'] as const) expect(tokens[name]).toBe(base[name]);
  });

  it('sets numeric text in the chosen UI face, and keeps Oswald Tabular under Oswald', () => {
    const light = (globals: Record<string, string>) => resolveTheme(fontTheme(weaselTheme, globals), { mode: 'light' });
    expect(light({ fontFamily: 'inter' })['--wzl-font-numeric']).toMatch(/^Inter\b/);
    expect(light({ fontFamily: 'oswald' })['--wzl-font-numeric']).toMatch(/Oswald Tabular/);
  });

  it('keeps one theme per combination, so the lab is not handed a new theme for the same choice', () => {
    const globals = { fontFamily: 'inter', fontBody: 'lato' };
    expect(fontTheme(weaselTheme, globals)).toBe(fontTheme(weaselTheme, { ...globals }));
    expect(fontTheme(weaselTheme, globals).name).toBe('weasel-ui-inter-body-lato');
  });

  it('extends the base it is handed, not another theme of the same name', () => {
    const [red, blue] = ['#f00', '#00f'].map((value) => defineTheme({ name: 'mine', pins: { surface: { value, type: 'color' } } }));
    expect(fontTheme(red!, { fontFamily: 'inter' }).extends).toBe(red);
    expect(fontTheme(blue!, { fontFamily: 'inter' }).extends).toBe(blue);
  });
});

describe('font globals naming a member every object answers to (found by fonts.pbt)', () => {
  it('falls back to Oswald for the UI face and to the theme for any other slot', () => {
    const rule = fontRule({ fontFamily: 'valueOf', fontMono: 'toString' });
    expect(rule).toContain('--wzl-font-ui: Oswald, system-ui, sans-serif;');
    expect(rule).not.toContain('--wzl-font-mono:');
    expect(() => fontTheme(weaselTheme, { fontDisplay: 'constructor' })).not.toThrow();
  });
});
