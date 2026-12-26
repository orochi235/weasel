import { resolveTheme, type ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { child, lookupOf, weasel } from './fixtures';
import { layerEntries } from './entries';
import { adoptGenerated, clearAt, clearPinAt, countTokens, jumpLayerFor, layerNames, removePin, ruleSummary, runtimeTheme, setPin, setRamp, stepOf, writeAt } from './model';

const lookup = lookupOf(child);

describe('countTokens', () => {
  it("counts weasel's own tokens and the pins over generated ones", () => {
    const counts = countTokens(weasel, derive(weasel, { mode: 'dark' }, lookup), weasel, { mode: 'dark', density: 'comfortable' });
    expect(counts).toMatchObject({ overridden: 23, total: 199 });
    expect(counts.layers).toEqual({
      seeds: { count: 1, pinned: 0 },
      ramps: { count: 26, pinned: 23 },
      scales: { count: 14, pinned: 0 },
      semantics: { count: 36, pinned: 0 },
      components: { count: 35, pinned: 0 },
      pins: { count: 111, pinned: 23 },
    });
  });

  it("totals a child's own tokens, and counts in each layer what its page lists, the inherited included", () => {
    const merged = mergeChain(child, lookup);
    const result = derive(child, { mode: 'dark' }, lookup);
    const counts = countTokens(child, result, merged, { mode: 'dark' });
    expect(counts).toMatchObject({ overridden: 1, total: 2 });
    const weaselCounts = countTokens(weasel, derive(weasel, { mode: 'dark' }, lookup), weasel, { mode: 'dark' }).layers;
    expect(counts.layers.components).toEqual(weaselCounts.components);
    expect(counts.layers.components.count).toBe(layerEntries('components', child, result, { mode: 'dark' }, merged).length);
    expect(counts.layers.semantics).toEqual({ count: weaselCounts.semantics.count, pinned: 1 });
    // Its own two, and each of weasel's pins over no generated token but the one it pins again.
    expect(counts.layers.pins).toEqual({ count: weaselCounts.pins.count - weaselCounts.pins.pinned + 1, pinned: 1 });
  });

  it('counts only the seeds with a value at the selection, as the seeds page lists them', () => {
    const def = { ...weasel, seeds: { ...weasel.seeds, gap: { by: 'mode', light: 4 } } } as ThemeDefinition;
    const at = (mode: string) => countTokens(def, derive(def, { mode }, lookup), def, { mode }).layers.seeds.count;
    expect(at('light')).toBe(at('dark') + 1);
  });

  it('counts a pin only at a selection where it applies', () => {
    const def = { ...weasel, pins: { ...weasel.pins, gap: { by: 'mode', dark: { value: '4px', type: 'dimension' } } } } as ThemeDefinition;
    const at = (mode: string) => countTokens(def, derive(def, { mode }, lookup), def, { mode }).layers.pins.count;
    expect(at('dark')).toBe(at('light') + 1);
  });
});

describe('names Object.prototype holds', () => {
  it('counts no token for a pin named constructor that has no value at this selection', () => {
    const def = { name: 'p', pins: { constructor: { by: 'mode', light: { value: '#ffffff', type: 'color' } } } } as ThemeDefinition;
    const counts = countTokens(def, derive(def, { mode: 'dark' }), def, { mode: 'dark' });
    expect(counts).toMatchObject({ overridden: 0, total: 0 });
  });

  it('copies in an inherited ramp named constructor before editing it', () => {
    const gray = { kind: 'lightness', steps: ['50', '900'], lightness: [0.97, 0.16] } as const;
    const base: ThemeDefinition = { name: 'base', ramps: { constructor: gray } };
    const kid: ThemeDefinition = { name: 'kid', extends: 'base', ramps: {} };
    const edited = setRamp(kid, (n) => (n === 'base' ? base : undefined), 'constructor', (e) => ({ ...e, curve: 0.5 }) as typeof e);
    expect(edited.ramps!.constructor).toEqual({ ...gray, curve: 0.5 });
  });
});

describe('pins', () => {
  it('replaces a pin where it stands and appends a new one', () => {
    const keys = Object.keys(weasel.pins!);
    expect(Object.keys(setPin(weasel, 'gray-800', '#000000').pins!)).toEqual(keys);
    expect(Object.keys(setPin(weasel, 'brand-new', '#000000').pins!)).toEqual([...keys, 'brand-new']);
  });

  it('removes a pin, and returns the definition untouched when there is none', () => {
    expect(removePin(weasel, 'gray-800').pins).not.toHaveProperty('gray-800');
    expect(removePin(weasel, 'not-pinned')).toBe(weasel);
  });

  it('adopting a generated ramp drops its step pins so the generator shows', () => {
    const adopted = adoptGenerated(weasel, lookup, 'gray');
    expect(Object.keys(adopted.pins!).filter((n) => n.startsWith('gray-'))).toEqual([]);
    const result = derive(adopted, { mode: 'dark' }, lookup);
    expect(result.tokens['gray-800'].value).toBe('#1a1c21');
    expect(countTokens(adopted, result, adopted, { mode: 'dark' }).overridden).toBe(13);
  });

  it('adopting a ramp keeps the pin on a step a semantic replaced, which is not the ramp\'s', () => {
    const replacing: ThemeDefinition = {
      name: 'replacing',
      extends: 'weasel',
      semantics: { 'gray-500': { value: '#808080', type: 'color' } },
      pins: { 'gray-500': { value: '#7a7a7a', type: 'color' }, 'gray-800': { value: '#222222', type: 'color' } },
    };
    const adopted = adoptGenerated(replacing, lookupOf(replacing), 'gray');
    expect(Object.keys(adopted.pins ?? {})).toEqual(['gray-500']);
  });

  describe('two ramps making one token name', () => {
    const ramp = (steps: unknown) => ({ kind: 'lightness', steps, lightness: [0.9, 0.2], hue: 0 });
    const lit = (value: string) => ({ value, type: 'color' });
    const MODES = { mode: { default: 'light', values: { light: {}, dark: {} } } };
    // `a`'s step `b-c` and `a-b`'s step `c` are both a-b-c; derive lets the ramp listed first make it.
    const clash = (aSteps: unknown, pin: unknown = lit('#123456')): ThemeDefinition =>
      ({ name: 'clash', axes: MODES, ramps: { a: ramp(aSteps), 'a-b': ramp(['c', 'd']) }, pins: { 'a-b-c': pin } }) as unknown as ThemeDefinition;

    it("keeps the pin when adopting the ramp that does not make the token, and drops it adopting the one that does", () => {
      const def = clash(['b-c', 'x']);
      const lookup = lookupOf(def);
      expect(derive(def, { mode: 'light' }, lookup).provenance['a-b-c']).toMatchObject({ entry: 'a', pinned: true });
      expect(adoptGenerated(def, lookup, 'a-b')).toBe(def);
      expect(adoptGenerated(def, lookup, 'a').pins).toBeUndefined();
    });

    it('drops the pin only at the selections where the adopted ramp makes the token', () => {
      // In dark, `a` has no step b-c, so a-b makes a-b-c there.
      const def = clash({ by: 'mode', light: ['b-c', 'x'], dark: ['x', 'y'] }, { by: 'mode', light: lit('#111111'), dark: lit('#eeeeee') });
      const lookup = lookupOf(def);
      expect(adoptGenerated(def, lookup, 'a').pins).toEqual({ 'a-b-c': { by: 'mode', dark: lit('#eeeeee') } });
      expect(adoptGenerated(def, lookup, 'a-b').pins).toEqual({ 'a-b-c': { by: 'mode', light: lit('#111111') } });
    });
  });
});

describe('clearPinAt', () => {
  const pinned = (fg: unknown): ThemeDefinition => ({ name: 'p', pins: { fg, other: '#000' } }) as ThemeDefinition;

  it('drops only the branch here that varies by an undeclared axis, keeping the branches other selections reach', () => {
    const def = pinned({ by: 'mode', light: '#111', dark: { by: 'contrast', high: '#fff' } });
    expect(clearPinAt(def, 'fg', { mode: 'dark' }).pins?.fg).toEqual({ by: 'mode', light: '#111' });
  });

  it('drops a pin whole when no selection reaches any of it', () => {
    expect(clearPinAt(pinned({ by: 'contrast', high: '#fff' }), 'fg', { mode: 'dark' }).pins).toEqual({ other: '#000' });
    expect(clearPinAt(pinned({ by: 'mode', dark: { by: 'contrast', high: '#fff' } }), 'fg', { mode: 'dark' }).pins).toEqual({ other: '#000' });
  });
});

describe('runtimeTheme', () => {
  it('bakes the draft and the chain above it under the given name', () => {
    const theme = runtimeTheme(child, lookup, 'draft-child');
    expect(theme.name).toBe('draft-child');
    expect(theme.extends?.name).toBe('weasel');
    expect(resolveTheme(theme, { mode: 'dark' })['--wzl-surface']).toBe('#0a0a14');
    expect(resolveTheme(theme, { mode: 'light' })['--wzl-radius-md']).toBe('6px');
  });
});

describe('ruleSummary', () => {
  it('reads each rule kind in short form', () => {
    expect(ruleSummary(weasel.semantics!.surface)).toBe('by mode: gray-800 / gray-50');
    expect(ruleSummary({ ref: 'fg', alpha: 0.1 })).toBe('fg at 10%');
    expect(ruleSummary({ ramp: 'gray', contrast: { min: 3, against: ['surface', 'surface-raised'] } })).toBe(
      'gray ≥ 3:1 against surface, surface-raised',
    );
    expect(ruleSummary({ from: 'surface', offset: 1, dir: 'darker' })).toBe('surface 1 darker');
    expect(ruleSummary({ ramp: 'gray', step: '800' })).toBe('gray-800');
    expect(ruleSummary({ ramp: 'gray', step: { by: 'mode', dark: '800', light: '50' } })).toBe('gray by mode');
    expect(ruleSummary({ value: 'rgba(0, 0, 0, 0.6)' })).toBe('rgba(0, 0, 0, 0.6)');
  });
});

describe('stepOf', () => {
  it('follows references to the ramp step they end on', () => {
    expect(stepOf('surface', derive(weasel, { mode: 'light' }, lookup))).toBe('gray-50');
    expect(stepOf('shadow', derive(weasel, { mode: 'dark' }, lookup))).toBeUndefined();
  });

  it('follows a group-qualified reference as the runtime resolves it', () => {
    const grouped: ThemeDefinition = { name: 'grouped', extends: 'weasel', semantics: { surface: { ref: 'color.gray-100' } } };
    expect(stepOf('surface', derive(grouped, { mode: 'light' }, lookupOf(grouped)))).toBe('gray-100');
  });

  it('follows a ramp step pinned to an alias to where the alias ends, as derive places an offset', () => {
    const pinnedTo = (target: string): ThemeDefinition => ({
      name: 'pinned',
      extends: 'weasel',
      semantics: { paper: { value: '#ffffff', type: 'color' }, fill: { ramp: 'accent', step: 'base', type: 'color' } },
      pins: { 'accent-base': { value: `{${target}}`, type: 'color' } },
    });
    const at = (def: ThemeDefinition) => derive(def, { mode: 'dark' }, lookupOf(def));
    expect(stepOf('fill', at(pinnedTo('paper')))).toBeUndefined();
    expect(stepOf('fill', at(pinnedTo('gray-500')))).toBe('gray-500');
    expect(stepOf('accent-base', at(pinnedTo('gray-500')))).toBe('gray-500');
  });
});

describe('writeAt and clearAt', () => {
  const byDensity = { by: 'density', compact: 4, comfy: 6 };

  it('refuse a variation whose axis the selection does not choose, where leafAt reads no value', () => {
    expect(() => writeAt(byDensity, { mode: 'dark' }, 8)).toThrow(/no density value is chosen/);
    expect(() => clearAt(byDensity, { mode: 'dark' })).toThrow(/no density value is chosen/);
  });

  it('touch only the branch the selection chooses', () => {
    expect(writeAt(byDensity, { density: 'compact' }, 8)).toEqual({ by: 'density', compact: 8, comfy: 6 });
    expect(clearAt(byDensity, { density: 'compact' })).toEqual({ by: 'density', comfy: 6 });
    expect(clearAt({ by: 'density', comfy: 6 }, { density: 'comfy' })).toBeUndefined();
  });

  it('clear nothing, returning the variation itself, where it holds no leaf at the selection', () => {
    const nested = { by: 'mode', dark: { by: 'density', compact: 4 } };
    expect(clearAt(nested, { mode: 'dark', density: 'comfy' })).toBe(nested);
    expect(clearAt(nested, { mode: 'light', density: 'compact' })).toBe(nested);
  });
});

describe('jumpLayerFor', () => {
  it("opens Pins for the definition's own pin and the producing layer for an inherited one", () => {
    const result = derive(child, { mode: 'dark' }, lookup);
    const inherited = Object.keys(weasel.pins ?? {}).find((n) => !Object.hasOwn(child.pins ?? {}, n) && result.provenance[n]?.pinned && result.provenance[n]?.layer !== 'pins')!;
    expect(inherited).toBeDefined();
    expect(jumpLayerFor(child, result, inherited, { mode: 'dark' })).toBe(result.provenance[inherited].layer);
    expect(jumpLayerFor(child, result, 'surface', { mode: 'dark' })).toBe('pins');
    expect(jumpLayerFor(weasel, derive(weasel, { mode: 'dark' }, lookup), inherited, { mode: 'dark' })).toBe('pins');
  });

  it('opens a page that lists an inherited pin over no generated token, unmarked as an override', () => {
    const merged = mergeChain(child, lookup);
    const result = derive(child, { mode: 'dark' }, lookup);
    const pure = Object.keys(weasel.pins ?? {}).find((n) => !Object.hasOwn(child.pins ?? {}, n) && result.provenance[n]?.layer === 'pins')!;
    expect(pure).toBeDefined();
    const layer = jumpLayerFor(child, result, pure, { mode: 'dark' });
    const entry = layerEntries(layer, child, result, { mode: 'dark' }, merged).find((e) => e.name === pure);
    expect(entry).toMatchObject({ overridden: false });
    expect(layerEntries('pins', child, result, { mode: 'dark' }, merged).find((e) => e.name === 'radius-md')).toMatchObject({ overridden: true });
  });

  it("treats the branch a partial pin leaves to its parent as the parent's, not the child's own", () => {
    const partial: ThemeDefinition = {
      name: 'partial',
      extends: 'parent',
      pins: { surface: { by: 'mode', dark: { value: '#0a0a14', type: 'color' } } },
    };
    const parent: ThemeDefinition = { ...child, name: 'parent', pins: { surface: child.pins!.surface } };
    const lk = lookupOf(parent, partial);
    const merged = mergeChain(partial, lk);
    const light = derive(partial, { mode: 'light' }, lk);
    const dark = derive(partial, { mode: 'dark' }, lk);
    expect(jumpLayerFor(partial, dark, 'surface', { mode: 'dark' })).toBe('pins');
    expect(jumpLayerFor(partial, light, 'surface', { mode: 'light' })).toBe(light.provenance.surface.layer);
    expect(light.provenance.surface.layer).not.toBe('pins');
    expect(layerNames('pins', partial, light, { mode: 'light' }, merged)).not.toContain('surface');
    expect(layerNames('pins', partial, dark, { mode: 'dark' }, merged)).toContain('surface');
    expect(layerEntries('pins', partial, dark, { mode: 'dark' }, merged).find((e) => e.name === 'surface')).toMatchObject({ overridden: true });
  });
});
