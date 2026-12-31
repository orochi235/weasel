import { describe, expect, it } from 'vitest';
import type { ThemeDefinition } from '../../model/definition';
import { contrast } from '../color/oklch';
import { derive } from './derive';
import { finalSolidHex } from './semantics';

const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'];
const SHIPPING = ['#f5f5f6', '#e6e7e9', '#c9cbcf', '#9ea1a8', '#6f737b', '#4d5058', '#383b42', '#25272c', '#181a1e', '#0e0f12'];
const by = (dark: string, light: string) => ({ by: 'mode', dark, light });

const W: ThemeDefinition = {
  name: 'w',
  axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } },
  ramps: { gray: { kind: 'lightness', steps: STEPS, lightness: [0.973, 0.163], curve: 0.41, hue: 266, chroma: { peak: 0.0116, darkBias: 0.84 } } },
  semantics: {
    // Declared before the surfaces it reads, on purpose.
    'border-strong': { ramp: 'gray', contrast: { min: 3, against: ['surface', 'surface-raised', 'surface-sunken'] } },
    surface: { ramp: 'gray', step: by('800', '50') },
    'surface-raised': { ramp: 'gray', step: by('700', '100') },
    'surface-sunken': { ramp: 'gray', step: by('900', '200') },
    'fg-muted': { from: 'surface', offset: 5, dir: 'away' },
    deeper: { from: 'surface', offset: 1, dir: 'darker' },
    paler: { from: 'surface', offset: 1, dir: 'lighter' },
    fg: { ramp: 'gray', step: by('100', '900'), check: { contrast: 4.5, against: ['surface'] } },
    border: { ramp: 'gray', step: by('700', '200'), check: { contrast: 3, against: ['surface'] } },
  },
  pins: Object.fromEntries(STEPS.map((s, i) => [`gray-${s}`, SHIPPING[i]])),
};

const at = (mode: string) => derive(W, { mode });

describe('contrast rule', () => {
  it('picks the only step of a one-step ramp when it passes', () => {
    const r = derive({
      name: 'one',
      ramps: { brand: { kind: 'lightness', steps: ['500'], lightness: [0.3, 0.3] } },
      semantics: { surface: { value: '#ffffff', type: 'color' }, x: { ramp: 'brand', contrast: { min: 3, against: ['surface'] } } },
    });
    expect(r.issues).toEqual([]);
    expect(r.tokens.x.value).toBe('{brand-500}');
  });

  it('walks away from the surfaces to the first step that clears every one', () => {
    expect(at('dark').tokens['border-strong'].value).toBe('{gray-400}');
    expect(at('light').tokens['border-strong'].value).toBe('{gray-500}');
  });

  it('reports when no step clears, and still yields a value', () => {
    const { tokens, issues } = derive(
      { ...W, semantics: { ...W.semantics, 'border-strong': { ramp: 'gray', contrast: { min: 30, against: ['surface'] } } } },
      { mode: 'dark' },
    );
    expect(issues).toContainEqual({
      kind: 'contrast-unmet', token: 'border-strong', min: 30, against: ['surface'], picked: '50', ratio: contrast(SHIPPING[0], SHIPPING[8]),
    });
    expect(tokens['border-strong'].value).toBe('{gray-50}');
  });

  const withSemantics = (semantics: ThemeDefinition['semantics'], pins: ThemeDefinition['pins'] = {}) =>
    derive({ ...W, semantics: { ...W.semantics, ...semantics }, pins: { ...W.pins, ...pins } }, { mode: 'dark' });

  it('starts past a surface off the ramp by lightness, not at a ramp end', () => {
    const { tokens } = withSemantics({
      accent: { value: '#3778b7', type: 'color' },
      x: { ramp: 'gray', contrast: { min: 3, against: ['accent'] } },
    });
    expect(tokens.x.value).toBe('{gray-100}');
  });

  it('starts past a pinned surface, wherever the pin puts it', () => {
    const rule = { 'border-strong': { ramp: 'gray', contrast: { min: 3, against: ['surface'] } } } as const;
    expect(withSemantics(rule, { surface: '{gray-200}' }).tokens['border-strong'].value).toBe('{gray-500}');
    expect(withSemantics(rule, { surface: '#ffffff' }).tokens['border-strong'].value).toBe('{gray-400}');
  });

  it('reports surfaces on both sides of the ramp and yields the best step of all', () => {
    const { tokens, issues } = withSemantics({
      top: { ramp: 'gray', step: '50' },
      mid: { ramp: 'gray', contrast: { min: 5, against: ['top', 'surface-sunken'] } },
    });
    const ratio = Math.min(contrast(SHIPPING[4], SHIPPING[0]), contrast(SHIPPING[4], SHIPPING[9]));
    expect(issues).toContainEqual({ kind: 'contrast-unmet', token: 'mid', min: 5, against: ['top', 'surface-sunken'], picked: '400', ratio });
    expect(tokens.mid.value).toBe('{gray-400}');
  });

  it('yields the best step without an issue when surfaces on both sides of the ramp still let it clear', () => {
    const { tokens, issues } = withSemantics({
      top: { ramp: 'gray', step: '50' },
      mid: { ramp: 'gray', contrast: { min: 3, against: ['top', 'surface-sunken'] } },
    });
    expect(issues.filter((i) => i.kind === 'contrast-unmet')).toEqual([]);
    expect(tokens.mid.value).toBe('{gray-400}');
  });

  const lone = (min: number, pins: ThemeDefinition['pins'] = {}) =>
    derive({
      name: 'lone',
      ramps: { gray: { kind: 'lightness', steps: STEPS, lightness: [0.98, 0.1] } },
      semantics: { s: { value: '#6e6e6e', type: 'color' }, x: { ramp: 'gray', contrast: { min, against: ['s'] } } },
      pins,
    });

  it('walks away from the surfaces the other way when nothing clears the first way', () => {
    const { tokens, issues } = lone(4.3);
    expect(contrast(tokens['gray-900'].value as string, '#6e6e6e')).toBeLessThan(4.3);
    expect(issues).toEqual([]);
    expect(tokens.x.value).toBe('{gray-50}');
  });

  it('takes the first step that clears walking the other way, not the best one', () => {
    const STARK = ['#ffffff', '#f0f0f0', '#c8c8c8', '#a0a0a0', '#888888', '#555555', '#404040', '#282828', '#141414', '#000000'];
    const { tokens, issues } = lone(4.3, Object.fromEntries(STEPS.map((s, i) => [`gray-${s}`, STARK[i]])));
    expect(contrast('#000000', '#6e6e6e')).toBeLessThan(4.3);
    expect(issues).toEqual([]);
    expect(tokens.x.value).toBe('{gray-100}');
  });

  it('takes the best step between the surfaces when nothing beyond them clears', () => {
    const { tokens, issues } = withSemantics({
      ink: { value: '#000000', type: 'color' },
      paper: { value: '#cccccc', type: 'color' },
      x: { ramp: 'gray', contrast: { min: 2, against: ['ink', 'paper'] } },
    });
    expect(issues.filter((i) => i.kind === 'contrast-unmet')).toEqual([]);
    expect(tokens.x.value).toBe('{gray-400}');
  });

  it('reports the best step on the ramp when none clears', () => {
    const { tokens, issues } = lone(20);
    const ratio = contrast(tokens['gray-50'].value as string, '#6e6e6e');
    expect(issues).toEqual([{ kind: 'contrast-unmet', token: 'x', min: 20, against: ['s'], picked: '50', ratio }]);
    expect(tokens.x.value).toBe('{gray-50}');
  });

  it('measures against a component', () => {
    const { tokens, issues } = derive(
      { ...W, semantics: { x: { ramp: 'gray', contrast: { min: 3, against: ['tb-bg'] } } }, components: { 'tb-bg': { value: '#ffffff', type: 'color' } } },
      { mode: 'dark' },
    );
    expect(issues).toEqual([]);
    expect(tokens.x.value).toBe('{gray-400}');
  });

  it('throws on a surface nothing declares', () => {
    expect(() => withSemantics({ x: { ramp: 'gray', contrast: { min: 3, against: ['nope'] } } })).toThrow(/nope/);
  });

  it('reports a rule with no surfaces', () => {
    const { issues } = withSemantics({ x: { ramp: 'gray', contrast: { min: 3, against: [] } } });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'semantics.x', message: 'contrast needs at least one surface' });
  });
});

describe('ramp direction', () => {
  const unreadable = (message: string, names: string[]) => names.map((n) => ({ kind: 'invalid', path: `semantics.${n}`, message }));
  const rules = {
    dk: { from: 'surface', offset: 1, dir: 'darker' },
    lt: { from: 'surface', offset: 1, dir: 'lighter' },
    bs: { ramp: 'gray', contrast: { min: 3, against: ['surface'] } },
  } as const;

  const run = (pins: ThemeDefinition['pins']) =>
    derive({ ...W, semantics: { surface: W.semantics!.surface, ...rules }, pins: { ...W.pins, ...pins } }, { mode: 'dark' });
  const message = 'cannot tell which end of ramp "gray" is darker';

  it('is reported, not guessed, when the ramp ends are equally light', () => {
    const { tokens, issues } = run({ 'gray-50': '#777777', 'gray-900': '#777777' });
    expect(issues).toEqual(unreadable(message, ['dk', 'lt', 'bs']));
    expect(Object.keys(tokens).filter((n) => n in rules)).toEqual([]);
  });

  it('is reported, not guessed, when a ramp end is not a solid color', () => {
    const { tokens, issues } = run({ 'gray-900': { value: '#0e0f12', alpha: 0.5 } });
    expect(issues).toEqual([
      ...unreadable(message, ['dk', 'lt']),
      ...unreadable('contrast needs solid colors on both sides', ['bs']),
    ]);
    expect(Object.keys(tokens).filter((n) => n in rules)).toEqual([]);
  });
});

describe('offset rule', () => {
  it('counts from a ramp step or a component that names one', () => {
    const with_ = (semantics: ThemeDefinition['semantics'], components?: ThemeDefinition['components']) =>
      derive({ ...W, semantics: { ...W.semantics, ...semantics }, components }, { mode: 'dark' });
    expect(with_({ x: { from: 'gray-200', offset: 1, dir: 'darker' } }).tokens.x.value).toBe('{gray-300}');
    expect(with_({ x: { from: 'chip', offset: 1, dir: 'darker' } }, { chip: '{gray-200}' }).tokens.x.value).toBe('{gray-300}');
  });

  it('throws on a from naming nothing', () => {
    expect(() => derive({ ...W, semantics: { ...W.semantics, x: { from: 'typo', offset: 1, dir: 'darker' } } })).toThrow(/"typo", which is not defined/);
  });

  it('counts from where a pin puts its reference', () => {
    const rule = { 'fg-muted': { from: 'surface', offset: 5, dir: 'away' } } as const;
    const pinned = (pin: string) => derive({ ...W, semantics: { surface: W.semantics!.surface, ...rule }, pins: { ...W.pins, surface: pin } }, { mode: 'dark' });
    expect(pinned('{gray-200}').tokens['fg-muted'].value).toBe('{gray-700}');
    expect(pinned('#ffffff').issues).toEqual([{ kind: 'invalid', path: 'semantics.fg-muted', message: '"surface" does not end on a ramp step' }]);
  });

  it('goes away from the reference toward the far end, so it flips with the mode', () => {
    expect(at('dark').tokens['fg-muted'].value).toBe('{gray-300}');
    expect(at('light').tokens['fg-muted'].value).toBe('{gray-500}');
  });

  it('reads darker and lighter from the ramp colors, not the step order', () => {
    expect(at('dark').tokens.deeper.value).toBe('{gray-900}');
    expect(at('dark').tokens.paler.value).toBe('{gray-700}');
  });

  it('lands on the source for an offset of zero, even where the ramp ends cannot be ordered', () => {
    for (const dir of ['lighter', 'darker', 'away'] as const) {
      const { tokens, issues } = derive({
        name: 'one',
        ramps: { brand: { kind: 'lightness', steps: ['500'], lightness: [0.5, 0.5] } },
        semantics: { x: { from: 'brand-500', offset: 0, dir } },
      });
      expect(issues).toEqual([]);
      expect(tokens.x.value).toBe('{brand-500}');
    }
  });

  it('counts from a ref semantic that points at a ramp step', () => {
    const { tokens, issues } = derive(
      { ...W, semantics: { s2: { ref: 'gray-200' }, m: { from: 's2', offset: 2, dir: 'darker' } } },
      { mode: 'dark' },
    );
    expect(issues).toEqual([]);
    expect(tokens.m.value).toBe('{gray-400}');
  });
});

describe('check', () => {
  it('audits without changing the value', () => {
    const { tokens, issues } = at('dark');
    expect(tokens.border.value).toBe('{gray-700}');
    expect(issues.flatMap((i) => (i.kind === 'check-failed' ? [i.token] : []))).toEqual(['border']);
  });

  const failedChecks = (pins: Record<string, string>) =>
    derive({ ...W, pins: { ...W.pins, ...pins } }, { mode: 'dark' }).issues.flatMap((i) => (i.kind === 'check-failed' ? [i.token] : []));

  it('audits the pinned value when the rule passes and the pin fails', () => {
    expect(failedChecks({ fg: '#25272c' })).toEqual(['fg', 'border']);
  });

  it('reports nothing when the rule fails and the pin passes', () => {
    expect(failedChecks({ border: '#9ea1a8' })).toEqual([]);
  });

  const only = (semantics: ThemeDefinition['semantics'], pins: ThemeDefinition['pins'] = {}) =>
    derive({ ...W, semantics: { surface: W.semantics!.surface, ...semantics }, pins: { ...W.pins, ...pins } }, { mode: 'dark' });

  it('is never a dependency, so checking against what reads you is no cycle', () => {
    const fg = only({
      'accent-fg': { ramp: 'gray', contrast: { min: 4.5, against: ['accent-bg'] } },
      'accent-bg': { ramp: 'gray', step: '700', check: { contrast: 4.5, against: ['accent-fg'] } },
    });
    expect(fg.issues).toEqual([]);
    const offset = only({
      'accent-bg': { ramp: 'gray', step: '700', check: { contrast: 4.5, against: ['on-accent'] } },
      'on-accent': { from: 'accent-bg', offset: 5, dir: 'away' },
    });
    expect(offset.tokens['on-accent'].value).toBe('{gray-200}');
    expect(only({ z: { ramp: 'gray', step: '400', check: { contrast: 3, against: ['z'] } } }).issues).toEqual([
      { kind: 'check-failed', token: 'z', against: 'z', min: 3, ratio: 1 },
    ]);
  });

  it('names the semantic when its own pin is not solid', () => {
    const { issues } = only(
      { fg: { ramp: 'gray', step: '100', check: { contrast: 4.5, against: ['surface'] } } },
      { fg: { value: '#ffffff', alpha: 0.5 } },
    );
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.fg.check', message: '"fg" is not a solid color' }]);
  });

  it('audits the pin of a semantic whose rule failed', () => {
    const { issues } = only({ fg: { ramp: 'gray', step: '850', check: { contrast: 4.5, against: ['surface'] } } }, { fg: '#25272c' });
    expect(issues).toContainEqual({ kind: 'check-failed', token: 'fg', against: 'surface', min: 4.5, ratio: contrast('#25272c', SHIPPING[8]) });
  });

  it('audits against a component', () => {
    const { issues } = derive(
      { ...W, semantics: { fg: { ramp: 'gray', step: '100', check: { contrast: 3, against: ['tb-bg'] } } }, components: { 'tb-bg': { value: '#ffffff', type: 'color' } } },
      { mode: 'dark' },
    );
    expect(issues).toEqual([{ kind: 'check-failed', token: 'fg', against: 'tb-bg', min: 3, ratio: contrast(SHIPPING[1], '#ffffff') }]);
  });

  it('throws on a name nothing declares, but not on one that failed at this selection', () => {
    expect(() => only({ fg: { ramp: 'gray', step: '100', check: { contrast: 3, against: ['nope'] } } })).toThrow(/nope/);
    expect(() => only({ fg: { ramp: 'gray', step: '100', check: { contrast: 3, against: ['bad'] } }, bad: { ramp: 'gray', step: '850' } })).not.toThrow();
  });

  it('leaves a surface whose production failed to that failure', () => {
    const { issues } = only({ fg: { ramp: 'gray', step: '100', check: { contrast: 3, against: ['bad'] } }, bad: { ramp: 'gray', step: '850' } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.bad', message: 'no such step on ramp "gray"' }]);
  });

  it('reports a check with no surfaces', () => {
    const { issues } = only({ fg: { ramp: 'gray', step: '100', check: { contrast: 3, against: [] } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.fg.check', message: 'check needs at least one surface' }]);
  });
});

describe('alpha pins', () => {
  it('are not solid colors to measure contrast against', () => {
    const { issues } = derive({ ...W, pins: { ...W.pins, surface: { value: '#181a1e', alpha: 0.5 } } }, { mode: 'dark' });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'semantics.border-strong', message: 'contrast needs solid colors on both sides' });
  });
});

describe('a fractional offset', () => {
  it('is reported as a malformed rule rather than minting a step that does not exist', () => {
    const { tokens, issues } = derive({ ...W, semantics: { surface: W.semantics!.surface, m: { from: 'surface', offset: 1.5, dir: 'away' } } }, { mode: 'dark' });
    expect(tokens.m).toBeUndefined();
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.m', message: 'an offset rule needs a name from, a whole-number offset, and a dir of lighter, darker, away' }]);
  });
});

describe('a ref cycle a pin breaks', () => {
  it('derives instead of throwing', () => {
    const { tokens } = derive({ name: 'x', semantics: { a: { ref: 'b' }, b: { ref: 'a' } }, pins: { a: '#ffffff' } });
    expect(tokens.a).toMatchObject({ value: '#ffffff' });
    expect(tokens.b).toMatchObject({ value: '{a}' });
  });
});

describe('a rule reading a component', () => {
  it('follows the component to the ramp step it names', () => {
    const { tokens, issues } = derive({
      ...W,
      components: { chip: '{gray-500}' },
      semantics: { chipRef: { ref: 'chip' }, chipHover: { from: 'chipRef', offset: 1, dir: 'darker' } },
    });
    expect(issues).toEqual([]);
    expect(tokens.chipHover.value).toBe('{gray-600}');
  });
});

describe('a contrast rule on a ramp with no steps', () => {
  it('reports the empty ramp once, with no contrast issue', () => {
    const { issues } = derive({
      name: 'x',
      ramps: { r: { kind: 'categorical', steps: [] } },
      pins: { bg: { value: '#ffffff', type: 'color' } },
      semantics: { fg: { ramp: 'r', contrast: { min: 4.5, against: ['bg'] } } },
    });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.fg', message: 'ramp "r" has no steps' }]);
  });
});

describe('hex forms', () => {
  const ramps = { brand: { kind: 'lightness', steps: ['500'], lightness: [0.3, 0.3] } } as const;

  it('measures a short or eight-digit opaque hex in a contrast rule and a check', () => {
    for (const surface of ['#fff', '#FFF', '#ffffffff']) {
      const r = derive({
        name: 'one',
        ramps,
        semantics: {
          surface: { value: surface, type: 'color' },
          x: { ramp: 'brand', contrast: { min: 3, against: ['surface'] } },
          y: { ramp: 'brand', step: '500', check: { contrast: 3, against: ['surface'] } },
        },
      });
      expect(r.issues).toEqual([]);
      expect(r.tokens.x.value).toBe('{brand-500}');
    }
  });

  it('still refuses a translucent hex as a contrast surface', () => {
    const r = derive({
      name: 'one',
      ramps,
      semantics: { surface: { value: '#ffffff80', type: 'color' }, x: { ramp: 'brand', contrast: { min: 3, against: ['surface'] } } },
    });
    expect(r.issues).toContainEqual(expect.objectContaining({ kind: 'invalid', path: 'semantics.x' }));
  });
});

describe('one walk to where a name ends', () => {
  const ramps = {
    blue: { kind: 'lightness', steps: ['400', '500', '600'], lightness: [0.8, 0.3], hue: 260 },
    green: { kind: 'lightness', steps: ['400', '500', '600'], lightness: [0.8, 0.3], hue: 150 },
  } as const;

  it('follows a chain of aliases of any length to a solid color', () => {
    const chain = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`a${i + 1}`, { ref: `a${i}` }]));
    const { issues, tokens } = derive({
      name: 'long',
      ramps,
      semantics: { a0: { value: '#ffffff', type: 'color' }, ...chain, x: { ramp: 'blue', contrast: { min: 3, against: ['a40'] } } },
    });
    expect(issues).toEqual([]);
    expect(tokens.x).toBeDefined();
  });

  it('counts an alpha of 1 as opaque, in a contrast rule and a check', () => {
    const { issues } = derive({
      name: 'one',
      ramps,
      pins: { bg: { value: '#ffffff', type: 'color' } },
      semantics: {
        surface: { ref: 'bg', alpha: 1 },
        x: { ramp: 'blue', contrast: { min: 3, against: ['surface'] } },
        y: { ramp: 'blue', step: '600', check: { contrast: 3, against: ['surface'] } },
      },
    });
    expect(issues).toEqual([]);
  });

  it('still counts an alpha below 1 as not solid', () => {
    const { issues } = derive({
      name: 'one',
      ramps,
      pins: { bg: { value: '#ffffff', type: 'color' } },
      semantics: { surface: { ref: 'bg', alpha: 0.5 }, x: { ramp: 'blue', contrast: { min: 3, against: ['surface'] } } },
    });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.x', message: 'contrast needs solid colors on both sides' }]);
  });

  it('offsets from a literal semantic alias as from a ref', () => {
    const { issues, tokens } = derive({
      name: 'lit',
      ramps,
      semantics: { base: { value: '{blue-500}', type: 'color' }, hover: { from: 'base', offset: 1, dir: 'darker' } },
    });
    expect(issues).toEqual([]);
    expect(tokens.hover.value).toBe('{blue-600}');
  });

  it('starts an offset where a ramp step pinned to an alias ends, from the step or a step rule on it', () => {
    const { issues, tokens } = derive({
      name: 'pinned',
      ramps,
      pins: { 'blue-500': '{green-500}' },
      semantics: {
        hover: { from: 'blue-500', offset: 1, dir: 'darker' },
        accent: { ramp: 'blue', step: '500' },
        deeper: { from: 'accent', offset: 1, dir: 'darker' },
      },
    });
    expect(issues).toEqual([]);
    expect(tokens.hover.value).toBe('{green-600}');
    expect(tokens.deeper.value).toBe('{green-600}');
  });

  describe('a scale named like a ramp that failed', () => {
    const def = (semantics: ThemeDefinition['semantics']): ThemeDefinition => ({
      name: 'clash',
      axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } },
      seeds: { hue: { by: 'mode', dark: 260 } },
      ramps: { brand: { kind: 'lightness', steps: ['soft', 'strong'], lightness: [0.8, 0.3], hue: '{seeds.hue}' } },
      scales: { brand: { steps: ['soft', 'strong'], base: 4, step: 4 } },
      semantics,
    }) as unknown as ThemeDefinition;
    const missing = { kind: 'missing-axis-value', path: 'seeds.hue', axis: 'mode', value: 'light' };

    it('gives an offset no ramp position from the scale step', () => {
      const { issues, tokens } = derive(def({ x: { from: 'brand-soft', offset: 1, dir: 'away' } }), { mode: 'light' });
      expect(tokens.x).toBeUndefined();
      expect(issues).toEqual([missing, { kind: 'invalid', path: 'semantics.x', message: '"brand-soft" does not end on a ramp step' }]);
    });

    it('refuses a step rule naming the scale step', () => {
      const { issues, tokens } = derive(def({ x: { ramp: 'brand', step: 'soft' } }), { mode: 'light' });
      expect(tokens.x).toBeUndefined();
      expect(issues).toEqual([missing, { kind: 'invalid', path: 'semantics.x', message: '"brand-soft" is not produced by ramp "brand"' }]);
    });
  });
});

describe('a rule landing on a ramp step', () => {
  const ramps = { blue: { kind: 'lightness', steps: ['400', '500'], lightness: [0.8, 0.3], hue: 260 } } as const;
  const message = 'a step, offset or contrast rule lands on a ramp step, so its type can only be color';

  it('refuses a type other than color, for a step, an offset and a contrast rule', () => {
    const { tokens, issues } = derive({
      name: 'typed',
      ramps,
      pins: { bg: { value: '#ffffff', type: 'color' } },
      semantics: {
        s: { ramp: 'blue', step: '400', type: 'accentColor' },
        o: { from: 'blue-400', offset: 1, dir: 'away', type: 'dimension' },
        c: { ramp: 'blue', contrast: { min: 3, against: ['bg'] }, type: 'dimension' },
      },
    } as unknown as ThemeDefinition);
    expect(issues).toEqual(['s', 'o', 'c'].map((n) => ({ kind: 'invalid', path: `semantics.${n}`, message })));
    expect([tokens.s, tokens.o, tokens.c]).toEqual([undefined, undefined, undefined]);
  });

  it("refuses a step a child's semantic or component of the same name took over from the inherited ramp", () => {
    const parent = { name: 'parent', ramps } as unknown as ThemeDefinition;
    for (const layer of ['semantics', 'components'] as const) {
      const child = {
        name: 'child',
        extends: 'parent',
        [layer]: { 'blue-400': { value: '#ff0000', type: 'color' } },
        semantics: { ...(layer === 'semantics' ? { 'blue-400': { value: '#ff0000', type: 'color' } } : {}), s: { ramp: 'blue', step: '400' }, t: { ramp: 'blue', step: '500' } },
      } as unknown as ThemeDefinition;
      const { tokens, issues } = derive(child, {}, (n) => (n === 'parent' ? parent : undefined));
      expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.s', message: '"blue-400" is not produced by ramp "blue"' }]);
      expect(tokens.s).toBeUndefined();
      expect(tokens.t?.value).toBe('{blue-500}');
    }
  });

  it('takes a type of color', () => {
    const { tokens, issues } = derive({ name: 'typed', ramps, semantics: { s: { ramp: 'blue', step: '400', type: 'color' } } });
    expect(issues).toEqual([]);
    expect(tokens.s.value).toBe('{blue-400}');
  });
});

describe('finalSolidHex', () => {
  const tokens = (o: Record<string, { value: string; alpha?: number }>) =>
    Object.fromEntries(Object.entries(o).map(([k, t]) => [k, { type: 'color', alpha: undefined, ...t }]));

  it('follows aliases to a solid color, counting an alpha of 1 as opaque', () => {
    const t = tokens({ bg: { value: '#fff' }, surface: { value: '{bg}', alpha: 1 }, edge: { value: '{color.surface}' } });
    expect(finalSolidHex(t, 'edge')).toBe('#ffffff');
  });

  it('reads nothing through a translucent alias, a translucent color, a missing name, or a loop', () => {
    const t = tokens({ bg: { value: '#ffffff' }, half: { value: '{bg}', alpha: 0.5 }, clear: { value: '#ffffff80' }, gone: { value: '{nope}' }, a: { value: '{b}' }, b: { value: '{a}' } });
    for (const n of ['half', 'clear', 'gone', 'nope', 'a']) expect(finalSolidHex(t, n)).toBeUndefined();
  });
});
