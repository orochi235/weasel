import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { describe, expect, it } from 'vitest';
import { derive } from '@weasel-js/theme/engine';
import { applyScaleEdits, selectionFor } from './saveScales';

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const fontFactors = [0.66, 0.77, 0.85, 1, 1.23, 1.54];
const uiBase = weasel.seeds?.['ui-base'] as Readonly<Record<string, number | string>>;
const comfortableBase = uiBase.comfortable as number;

const saved = (result: ReturnType<typeof applyScaleEdits>): ThemeDefinition => {
  if (!result.ok) throw new Error(result.message);
  return result.definition;
};

describe('selectionFor', () => {
  it('reads each axis from the global named for it, defaulting an axis no global names', () => {
    expect(selectionFor(weasel.axes ?? {}, { density: 'roomy', mode: 'light' })).toEqual({ mode: 'light', density: 'roomy' });
    expect(selectionFor(weasel.axes ?? {}, {})).toEqual({ mode: 'dark', density: 'comfortable' });
  });

  it('leaves out an axis whose global holds a value the axis does not offer', () => {
    expect(selectionFor(weasel.axes ?? {}, { mode: 'auto', density: 'compact' })).toEqual({ density: 'compact' });
  });

  it('leaves out an axis whose global names a member of every object, as the engine does (found by saveTokens.pbt)', () => {
    expect(selectionFor({ mode: { default: 'dark', values: { dark: {} } } }, { mode: 'hasOwnProperty' })).toEqual({});
  });

  it('defaults an axis named for an Object member that no global names', () => {
    expect(selectionFor({ constructor: { default: 'a', values: { a: {} } } }, {})).toEqual({ constructor: 'a' });
  });
});

describe('applyScaleEdits', () => {
  it('writes a referenced base into the seed, for the selected density only', () => {
    const next = saved(
      applyScaleEdits(
        weasel,
        { 'font-size': { base: comfortableBase + 1, rule: { kind: 'factors', factors: fontFactors } } },
        { density: 'comfortable' },
      ),
    );
    expect(next.scales?.['font-size']?.base).toBe('{seeds.ui-base}');
    expect(next.seeds?.['ui-base']).toEqual({ ...uiBase, comfortable: comfortableBase + 1 });
    expect({ ...next, seeds: weasel.seeds }).toEqual(weasel);
  });

  it('leaves the definition it was given alone', () => {
    const before = JSON.stringify(weasel);
    applyScaleEdits(weasel, { 'font-size': { base: 20, rule: { kind: 'factors', factors: fontFactors } } }, { density: 'roomy' });
    expect(JSON.stringify(weasel)).toBe(before);
  });

  it('writes a literal param in place, and a changed factor into its position', () => {
    const next = saved(
      applyScaleEdits(
        weasel,
        {
          space: { base: 3, rule: { kind: 'step', step: 4 } },
          'font-size': { base: comfortableBase, rule: { kind: 'factors', factors: [0.7, 0.77, 0.85, 1, 1.23, 1.54] } },
        },
        { density: 'comfortable' },
      ),
    );
    expect(next.scales?.space).toMatchObject({ base: 3, step: 4 });
    const densities = Object.keys(weasel.axes?.density?.values ?? {});
    expect(next.scales?.['font-size']?.factors).toEqual({
      by: 'density',
      ...Object.fromEntries(densities.map((d) => [d, d === 'comfortable' ? [0.7, 0.77, 0.85, 1, 1.23, 1.54] : fontFactors])),
    });
    expect(next.seeds).toEqual(weasel.seeds);
  });

  it('keeps every other density’s steps when a rule is edited under a base that differs by density', () => {
    const at = { mode: 'dark', density: 'comfortable' };
    const next = saved(applyScaleEdits(weasel, { 'font-size': { base: comfortableBase, rule: { kind: 'factors', factors: [0.7, 0.8, 0.9, 1, 1.3, 1.6] } } }, at));
    for (const density of Object.keys(weasel.axes?.density?.values ?? {})) {
      if (density === 'comfortable') continue;
      const steps = (def: ThemeDefinition) => Object.entries(derive(def, { mode: 'dark', density }).tokens).filter(([name]) => name.startsWith('font-size-'));
      expect(steps(next)).toEqual(steps(weasel));
    }
  });

  it('writes no rule when the definition’s own rule gives the same steps at the edited base, as a rule switched away and back does', () => {
    const refit = fontFactors.map((f) => Math.round(comfortableBase * f) / comfortableBase);
    expect(refit).not.toEqual(fontFactors);
    const next = saved(applyScaleEdits(weasel, { 'font-size': { base: comfortableBase, rule: { kind: 'factors', factors: refit } } }, { density: 'comfortable' }));
    expect(next).toEqual(weasel);
  });

  it('branches a rule that names a seed rather than writing the shared seed, and a base under a rule that differs by axis', () => {
    const def: ThemeDefinition = {
      name: 't',
      axes: { density: { default: 'a', values: { a: {}, b: {} } } },
      seeds: { r: 2 },
      scales: {
        gap: { steps: ['1', '2'], base: { by: 'density', a: 2, b: 3 }, ratio: '{seeds.r}' },
        pad: { steps: ['1', '2'], base: 4, step: { by: 'density', a: 1, b: 2 } },
      },
    };
    const next = saved(
      applyScaleEdits(def, { gap: { base: 2, rule: { kind: 'ratio', ratio: 3 } }, pad: { base: 5, rule: { kind: 'step', step: 1 } } }, { density: 'a' }),
    );
    expect(next.seeds).toEqual({ r: 2 });
    expect(next.scales?.gap?.ratio).toEqual({ by: 'density', b: '{seeds.r}', a: 3 });
    expect(next.scales?.pad?.base).toEqual({ by: 'density', b: 4, a: 5 });
    expect(derive(next, { density: 'b' }).tokens).toEqual(derive(def, { density: 'b' }).tokens);
  });

  it('refuses a referenced param when the axis it varies by is not known', () => {
    const result = applyScaleEdits(weasel, { 'font-size': { base: 14, rule: { kind: 'factors', factors: fontFactors } } }, {});
    expect(result).toEqual({ ok: false, message: expect.stringContaining('seeds.ui-base differs by density') });
  });

  it('writes into the selected branch of a param that varies by axis', () => {
    const def: ThemeDefinition = {
      name: 't',
      axes: { density: { default: 'a', values: { a: {}, b: {} } } },
      scales: { gap: { steps: ['1', '2'], base: 2, ratio: { by: 'density', a: 2, b: 3 } } },
    };
    const next = saved(applyScaleEdits(def, { gap: { base: 2, rule: { kind: 'ratio', ratio: 4 } } }, { density: 'b' }));
    expect(next.scales?.gap?.ratio).toEqual({ by: 'density', a: 2, b: 4 });
  });

  it('switches a literal rule to another kind in the same position', () => {
    const next = saved(applyScaleEdits(weasel, { space: { base: 2, rule: { kind: 'ratio', ratio: 1.5 } } }, {}));
    expect(Object.keys(next.scales?.space ?? {})).toEqual(['steps', 'base', 'ratio', 'description']);
    expect(next.scales?.space).toMatchObject({ base: 2, ratio: 1.5 });
    expect(next.scales?.space?.step).toBeUndefined();
  });

  it('refuses to switch the kind of a rule that is not a plain literal', () => {
    const def: ThemeDefinition = {
      name: 't',
      seeds: { r: 2 },
      scales: { gap: { steps: ['1', '2'], base: 2, ratio: '{seeds.r}' } },
    };
    const result = applyScaleEdits(def, { gap: { base: 2, rule: { kind: 'step', step: 1 } } }, {});
    expect(result).toEqual({ ok: false, message: expect.stringContaining('would lose its ratio') });
  });

  it('refuses to switch the kind of a scale whose base differs by axis, itself or through a seed', () => {
    const ratio = { base: 10, rule: { kind: 'ratio', ratio: 1.2 } } as const;
    expect(applyScaleEdits(weasel, { 'font-size': ratio }, { density: 'comfortable' })).toEqual({
      ok: false,
      message: expect.stringContaining('scales.font-size has a base for each density'),
    });
    const def: ThemeDefinition = {
      name: 't',
      axes: { density: { default: 'a', values: { a: {}, b: {} } } },
      scales: { gap: { steps: ['1', '2'], base: { by: 'density', a: 2, b: 3 }, step: 1 } },
    };
    expect(applyScaleEdits(def, { gap: ratio }, { density: 'a' })).toEqual({ ok: false, message: expect.stringContaining('each density') });
  });

  it('refuses two params that share a seed but were edited apart', () => {
    const def: ThemeDefinition = {
      name: 't',
      seeds: { b: 4 },
      scales: {
        a: { steps: ['1'], base: '{seeds.b}', step: 1 },
        c: { steps: ['1'], base: '{seeds.b}', step: 1 },
      },
    };
    const result = applyScaleEdits(def, { a: { base: 5, rule: { kind: 'step', step: 1 } }, c: { base: 6, rule: { kind: 'step', step: 1 } } }, {});
    expect(result).toEqual({ ok: false, message: expect.stringContaining('seeds.b would need to be both 5 and 6') });
  });

  it('refuses a seed the theme inherits', () => {
    const def: ThemeDefinition = { name: 't', extends: 'weasel', scales: { a: { steps: ['1'], base: '{seeds.ui-base}', step: 1 } } };
    const result = applyScaleEdits(def, { a: { base: 5, rule: { kind: 'step', step: 1 } } }, {});
    expect(result).toEqual({ ok: false, message: expect.stringContaining('inherits') });
  });

  it('reads only a scale, seed, or branch the definition holds as its own, not a member of every object', () => {
    const step = { base: 5, rule: { kind: 'step', step: 1 } } as const;
    expect(applyScaleEdits({ name: 't', scales: {} }, { toString: step }, {})).toEqual({ ok: false, message: expect.stringContaining('defines no scale "toString"') });
    const seeded: ThemeDefinition = { name: 't', seeds: {}, scales: { a: { steps: ['1'], base: '{seeds.constructor}', step: 1 } } };
    expect(applyScaleEdits(seeded, { a: step }, {})).toEqual({ ok: false, message: expect.stringContaining('names the seed "constructor"') });
    const axes = { mode: { default: 'dark', values: { dark: {}, constructor: {} } } };
    const branched: ThemeDefinition = { name: 't', axes, scales: { a: { steps: ['1'], base: { by: 'mode', dark: 4 }, step: 1 } } };
    expect(applyScaleEdits(branched, { a: step }, { mode: 'constructor' })).toEqual({ ok: false, message: expect.stringContaining('differs by mode') });
  });
});

it('reads padded scale seed references, including references shared by multiple parameters', () => {
  const definition: ThemeDefinition = {
    name: 'padded',
    seeds: { size: 4, factor: 2 },
    scales: {
      space: { steps: ['space-1', 'space-2'], base: ' {seeds.size} ', factors: [' {seeds.factor} ', ' {seeds.factor} '] },
    },
  };
  const next = saved(applyScaleEdits(definition, { space: { base: 5, rule: { kind: 'factors', factors: [2, 3] } } }, {}));
  expect(next.seeds).toEqual({ size: 5, factor: 2 });
  expect(next.scales?.space?.factors).toEqual([2, 3]);
});

describe('scales with variant steps', () => {
  const definition: ThemeDefinition = {
    name: 'variant-steps',
    axes: { density: { default: 'roomy', values: { roomy: {}, compact: {} } } },
    scales: { space: { steps: { by: 'density', roomy: ['1', '2'], compact: ['1'] }, base: 4, step: 4 } },
  };
  const at = { density: 'roomy' };

  it('isolates a base and step edit from other step lists', () => {
    const next = saved(applyScaleEdits(definition, { space: { base: 6, rule: { kind: 'step', step: 5 } } }, at));
    expect(derive(next, { density: 'compact' }).tokens).toEqual(derive(definition, { density: 'compact' }).tokens);
    expect(next.scales?.space?.base).toEqual({ by: 'density', roomy: 6, compact: 4 });
    expect(next.scales?.space?.step).toEqual({ by: 'density', roomy: 5, compact: 4 });
  });

  it('keeps the authored kind for an equivalent rule and refuses a different kind', () => {
    expect(saved(applyScaleEdits(definition, { space: { base: 4, rule: { kind: 'factors', factors: [1, 2] } } }, at)).scales?.space?.step).toBe(4);
    expect(applyScaleEdits(definition, { space: { base: 4, rule: { kind: 'factors', factors: [1, 3] } } }, at)).toMatchObject({
      ok: false, message: expect.stringContaining('steps for each density'),
    });
  });
});
