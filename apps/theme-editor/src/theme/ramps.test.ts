import type { ThemeDefinition } from '@weasel-js/theme';
import { derive, type CategoricalRampDef, type LightnessRampDef } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { deriveDraft } from './draft';
import { lookupOf, weasel } from './fixtures';
import { countTokens, setPin } from './model';
import { anchorSetsHueAndPeakEverywhere, gateConstraintsAt, rampView, readParam, stepsWhere, writeParam } from './ramps';

describe('rampView', () => {
  const d = deriveDraft(weasel, lookupOf(), {});
  const gray = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);

  it('lists each step with its final color, and the generated one under a pin', () => {
    expect(gray.steps.map((s) => s.step)).toEqual(['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']);
    expect(gray.steps.every((s) => s.pinned)).toBe(true);
    expect(gray.steps.find((s) => s.step === '800')?.generated).toBe('#1a1c21');
  });

  it('measures the spread of the lightness steps, pinned and generated', () => {
    expect(gray.dL).toHaveLength(9);
    expect(gray.spread).toBeCloseTo(3.609, 2);
    expect(gray.generatedSpread).toBeCloseTo(1.753, 2);
  });
});

describe('rampView where two ramps make one token', () => {
  const lightness: [number, number] = [0.9, 0.2];
  const viewOf = (def: ThemeDefinition, ramp: string, ...defs: ThemeDefinition[]) => {
    const d = deriveDraft(def, lookupOf(...defs, def), {});
    return rampView(ramp, d.merged.ramps![ramp]!, d.primary.result, d.primary.resolved, d.merged, d.primary.selection).steps.map((s) => s.step);
  };
  const pin = { 'brand-blue-soft': '#000000', 'brand-warm-soft': '#000000' };

  it('shows the step only in the ramp that made it, pinned or not', () => {
    const both: ThemeDefinition = {
      name: 'both',
      ramps: { brand: { kind: 'lightness', steps: ['blue-soft', 'x'], lightness }, 'brand-blue': { kind: 'lightness', steps: ['soft', 'y'], lightness } },
    };
    for (const def of [both, { ...both, pins: pin }]) {
      expect(viewOf(def, 'brand')).toEqual(['blue-soft', 'x']);
      expect(viewOf(def, 'brand-blue')).toEqual(['y']);
    }
  });

  it("leaves out of an inherited ramp the step a child's ramp replaced, pinned or not", () => {
    const parent: ThemeDefinition = { name: 'p', ramps: { brand: { kind: 'lightness', steps: ['warm-soft', 'cool'], lightness } } };
    const child: ThemeDefinition = { name: 'k', extends: 'p', ramps: { 'brand-warm': { kind: 'lightness', steps: ['soft'], lightness } } };
    for (const def of [child, { ...child, pins: pin }]) {
      expect(viewOf(def, 'brand', parent)).toEqual(['cool']);
      expect(viewOf(def, 'brand-warm', parent)).toEqual(['soft']);
    }
  });
});

describe('rampView of a pin standing alone between generated steps', () => {
  it('leaves both generated gaps beside it unmeasured, and the authored ones measured', () => {
    const def: ThemeDefinition = {
      name: 'lone',
      ramps: { r: { kind: 'lightness', steps: ['a', 'b', 'c', 'd'], lightness: [0.9, 0.2] } },
      pins: { 'r-b': '#808080', 'r-d': '#000000' },
    };
    const d = deriveDraft(def, lookupOf(def), {});
    // r-b as derive leaves a pin whose step another layer failed to make: a token by itself, nothing generated under it.
    const provenance = { ...d.primary.result.provenance, 'r-b': { layer: 'pins', entry: 'r-b', rule: 'value', pinned: false } } as const;
    const view = rampView('r', d.merged.ramps!.r!, { ...d.primary.result, provenance }, d.primary.resolved, d.merged, d.primary.selection);
    expect(view.steps.map((s) => [s.step, s.authored])).toEqual([['a', false], ['b', true], ['c', false], ['d', false]]);
    expect(view.generatedDL[0]).toBeNull();
    expect(view.generatedDL[1]).toBeNull();
    expect(view.generatedDL[2]).not.toBeNull();
    expect(view.generatedSpread).toBeNull();
    expect(view.dL.every((g) => g !== null)).toBe(true);
  });
});

describe('rampView of a step pinned to shorthand hex', () => {
  it('measures its lightness and both gaps beside it', () => {
    const def = setPin(weasel, 'gray-800', { value: '#fff', type: 'color' });
    const d = deriveDraft(def, lookupOf(), {});
    const view = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);
    const at = view.steps.findIndex((s) => s.step === '800');
    expect(view.steps[at]!.L).toBeCloseTo(1, 3);
    expect(Number.isFinite(view.dL[at - 1]!)).toBe(true);
    expect(Number.isFinite(view.dL[at]!)).toBe(true);
  });
});

describe('rampView of a step pinned to a color with no lightness to measure', () => {
  it('answers null for its lightness and both gaps beside it, not NaN', () => {
    for (const value of ['rgba(0, 0, 0, 0.5)', 'oklch(0.6 0 0)']) {
      const def = setPin(weasel, 'gray-500', { value, type: 'color' });
      const d = deriveDraft(def, lookupOf(), {});
      const view = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);
      const at = view.steps.findIndex((s) => s.step === '500');
      const L = view.steps[at]!.L;
      // A translucent color is unmeasured however it is spelled; another solidHex reads measures as any other.
      if (value.startsWith('rgba')) expect(L).toBeNull();
      if (L === null) {
        expect(view.dL[at - 1]).toBeNull();
        expect(view.dL[at]).toBeNull();
      }
      expect([...view.steps.map((s) => s.L), ...view.dL].some((n) => Number.isNaN(n))).toBe(false);
    }
  });
});

describe('rampView spread', () => {
  it('reads a collapsed gap beside real ones as unbounded, not hidden', () => {
    const d0 = deriveDraft(weasel, lookupOf(), {});
    const same = d0.primary.resolved['--wzl-gray-400' as keyof typeof d0.primary.resolved] as string;
    const def = setPin(weasel, 'gray-500', { value: same, type: 'color' });
    const d = deriveDraft(def, lookupOf(), {});
    const view = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);
    expect(view.dL).toContain(0);
    expect(view.spread).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('rampView at the selection shown', () => {
  const ordered: ThemeDefinition = {
    name: 'ordered',
    axes: { mode: { default: 'light', values: { light: {}, dark: {} } } },
    ramps: { gray: { kind: 'lightness', steps: { by: 'mode', light: ['a', 'b', 'c'], dark: ['c', 'a', 'b'] }, lightness: [0.95, 0.15] } },
  } as unknown as ThemeDefinition;

  it("orders the steps as that selection's ramp does, and measures the gaps between them", () => {
    const d = deriveDraft(ordered, lookupOf(ordered), {});
    const dark = d.views.find((v) => v.mode === 'dark')!;
    const view = rampView('gray', d.merged.ramps!.gray, dark.result, dark.resolved, d.merged, dark.selection);
    expect(view.steps.map((s) => s.step)).toEqual(['c', 'a', 'b']);
    expect(view.dL[0]).toBeCloseTo(Math.abs(view.steps[1]!.L! - view.steps[0]!.L!), 6);
  });

  it("leaves out a step a child's semantic of the same name replaced", () => {
    const kid: ThemeDefinition = { name: 'kid', extends: 'weasel', semantics: { 'gray-500': { value: '#ff0000', type: 'color' } } };
    const d = deriveDraft(kid, lookupOf(kid), {});
    const view = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);
    expect(view.steps.map((s) => s.step)).not.toContain('500');
    expect(view.dL).toHaveLength(view.steps.length - 1);
  });
});

describe('rampView of a step a seed names', () => {
  it('lists it, as derive does', () => {
    const gray = weasel.ramps!.gray as LightnessRampDef;
    const def = { ...weasel, seeds: { ...weasel.seeds, mid: '450' }, ramps: { ...weasel.ramps, gray: { ...gray, steps: [...(gray.steps as string[]), '{seeds.mid}'] } } };
    const d = deriveDraft(def, lookupOf(), {});
    expect(rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection).steps.map((s) => s.step)).toContain('450');
    expect(countTokens(def, d.primary.result, d.merged, d.primary.selection).total).toBe(countTokens(weasel, deriveDraft(weasel, lookupOf(), {}).primary.result, weasel, {}).total + 1);
  });
});

describe('writeParam', () => {
  const entry = { kind: 'lightness' as const, steps: ['a', 'b'], lightness: [0.9, 0.2] as [number, number] };

  it('writes into the lightness pair and into chroma, creating it', () => {
    expect(writeParam(entry, 'lightness.1', 0.3).lightness).toEqual([0.9, 0.3]);
    expect(writeParam(entry, 'chroma.darkBias', 0.5).chroma).toEqual({ peak: 0, darkBias: 0.5 });
    expect(readParam(writeParam(entry, 'curve', 0.4), 'curve')).toBe(0.4);
  });

  it('writes a pair into a ramp with no lightness, never an object', () => {
    const bare = { kind: 'lightness', steps: ['a', 'b'] } as unknown as LightnessRampDef;
    expect(writeParam(bare, 'lightness.0', 0.7).lightness).toEqual([0.7, 0]);
    expect(writeParam({ ...entry, lightness: { 0: 0.5 } } as unknown as LightnessRampDef, 'lightness.1', 0.3).lightness).toEqual([0, 0.3]);
  });

  it('keeps a ramp deriving when a bias creates its chroma', () => {
    const edited = { ...weasel, ramps: { ...weasel.ramps!, accent: writeParam(weasel.ramps!.accent as LightnessRampDef, 'chroma.lightBias', 0.5) } };
    const result = derive(edited, { mode: 'dark' });
    expect(result.issues).toEqual([]);
    expect(result.provenance['accent-soft'].pinned).toBe(true);
  });
});

describe('a parameter that varies as a whole', () => {
  const varying = {
    kind: 'lightness',
    steps: ['a', 'b'],
    lightness: { by: 'mode', dark: [0.3, 0.5], light: [0.8, 0.6] },
    chroma: { by: 'mode', dark: { peak: 0.1 }, light: { peak: 0.05 } },
  } as unknown as LightnessRampDef;

  it('reads as its by object', () => {
    expect(readParam(varying, 'lightness.0')).toBe(varying.lightness);
    expect(readParam(varying, 'chroma.peak')).toBe(varying.chroma);
  });

  it('is not written into', () => {
    expect(() => writeParam(varying, 'lightness.0', 0.4)).toThrow();
    expect(() => writeParam(varying, 'chroma.peak', 0.2)).toThrow();
  });
});

describe('anchorSetsHueAndPeakEverywhere', () => {
  const MODES = { mode: { default: 'dark', values: { dark: {}, light: {} } } } as const;
  const ramp = (anchor: unknown) => ({ kind: 'lightness', steps: ['50', '500', '900'], lightness: [0.95, 0.2], hue: 200, chroma: { peak: 0.1 }, anchor }) as unknown as LightnessRampDef;
  const chain = { name: 'x', axes: MODES, seeds: { brand: { by: 'mode', dark: '#2e1f7a', light: '#ffffff' } } } as unknown as ThemeDefinition;

  it('says no for a white anchor alone and for an empty map, which leave hue and peak in use', () => {
    expect(anchorSetsHueAndPeakEverywhere(ramp({ '50': '#ffffff' }), chain)).toBe(false);
    expect(anchorSetsHueAndPeakEverywhere(ramp({}), chain)).toBe(false);
    expect(anchorSetsHueAndPeakEverywhere(ramp(undefined), chain)).toBe(false);
  });

  it('says yes for a chromatic anchor beside a neutral one', () => {
    expect(anchorSetsHueAndPeakEverywhere(ramp({ '50': '#fff', '500': '#2e1f7a' }), chain)).toBe(true);
  });

  it('says no where only some selections have a chromatic anchor, by axis or through a seed', () => {
    expect(anchorSetsHueAndPeakEverywhere(ramp({ by: 'mode', dark: { '500': '#2e1f7a' }, light: { '500': '#ffffff' } }), chain)).toBe(false);
    expect(anchorSetsHueAndPeakEverywhere(ramp({ '500': '{seeds.brand}' }), chain)).toBe(false);
    expect(anchorSetsHueAndPeakEverywhere(ramp({ '500': { by: 'mode', dark: '#2e1f7a', light: '#7a1f2e' } }), chain)).toBe(true);
  });
});

describe('gateConstraintsAt', () => {
  const chain = { name: 'x', axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } } } as unknown as ThemeDefinition;
  const anchor = (name: string) => ({ name, hue: 30, lightness: 0.5, chroma: 0.1 });
  const sw = {
    kind: 'categorical',
    steps: { by: 'mode', dark: ['a', 'b', 'c'], light: ['d', 'e', 'f'] },
    anchors: [anchor('a'), anchor('b'), anchor('c'), anchor('d')],
  } as unknown as CategoricalRampDef;

  it('counts the steps the ramp has at the selection, not every selection\'s', () => {
    expect(gateConstraintsAt(sw, chain, { mode: 'dark' }, {}).count).toBe(3);
    expect(gateConstraintsAt(sw, chain, { mode: 'light' }, {}).count).toBe(3);
  });

  it('cuts the anchors to that count, as derive does', () => {
    expect(gateConstraintsAt(sw, chain, { mode: 'dark' }, {}).anchors.map((a) => a.name)).toEqual(['a', 'b', 'c']);
  });

  it('reads the surface as solidHex does, keeping what it cannot read', () => {
    expect(gateConstraintsAt(sw, chain, { mode: 'dark' }, { surface: '#FFF' }).surface).toBe('#ffffff');
    expect(gateConstraintsAt(sw, chain, { mode: 'dark' }, { surface: '#ffffff80' }).surface).toBe('#ffffff80');
  });
});

describe('an axis with no values', () => {
  const empty = { name: 'x', axes: { mode: { default: 'dark', values: {} } } } as unknown as ThemeDefinition;
  const lightness = { kind: 'lightness', steps: ['50', '500', '900'], lightness: [0.95, 0.2], hue: 200, chroma: { peak: 0.1 } };

  it('lists the steps derive gives at its default, and counts them for the gates', () => {
    expect(stepsWhere(lightness, empty, { mode: 'dark' })).toEqual(['50', '500', '900']);
    const sw = { kind: 'categorical', steps: ['a', 'b'], anchors: [] } as unknown as CategoricalRampDef;
    expect(gateConstraintsAt(sw, empty, { mode: 'dark' }, {}).count).toBe(2);
  });

  it('keeps the hue and peak sliders for a ramp with only a neutral anchor', () => {
    expect(anchorSetsHueAndPeakEverywhere({ ...lightness, anchor: { '50': '#ffffff' } } as unknown as LightnessRampDef, empty)).toBe(false);
  });
});

describe('rampView of a step pinned to a reference at an alpha', () => {
  const viewWith = (alpha: number) => {
    const def = setPin(weasel, 'gray-500', { value: '{gray-900}', type: 'color', alpha });
    const d = deriveDraft(def, lookupOf(), {});
    const view = rampView('gray', d.merged.ramps!.gray, d.primary.result, d.primary.resolved, d.merged, d.primary.selection);
    return { view, at: view.steps.findIndex((s) => s.step === '500') };
  };

  it('measures an alpha of 1 as opaque, at the lightness of the step it refers to', () => {
    const { view, at } = viewWith(1);
    expect(view.steps[at]!.L).toBeCloseTo(view.steps.find((s) => s.step === '900')!.L!, 6);
    expect(view.dL[at - 1]).not.toBeNull();
    expect(view.dL[at]).not.toBeNull();
  });

  it('leaves a translucent one unmeasured', () => {
    const { view, at } = viewWith(0.5);
    expect(view.steps[at]!.L).toBeNull();
    expect(view.dL[at - 1]).toBeNull();
  });
});
