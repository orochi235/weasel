import { describe, expect, it } from 'vitest';
import { deriveDraft, type ModeView } from './draft';
import { lookupOf, weasel } from './fixtures';
import { setPin, setSemantic } from './model';
import { defaultRule, rampStepsWhere, ruleKind, ruleKindOptions, semanticRows } from './semantics';
import type { ThemeDefinition } from '@weasel-js/theme';

const rowsOf = (def: ThemeDefinition) => {
  const d = deriveDraft(def, lookupOf(def), {});
  return semanticRows(def, d.merged, d.views);
};

describe('semanticRows', () => {
  it("reads weasel's references per mode, with nothing to measure", () => {
    const surface = rowsOf(weasel).find((r) => r.name === 'surface')!;
    expect(surface.summary).toBe('by mode: gray-800 / gray-50');
    expect(surface.cells.map((c) => c.step)).toEqual(['gray-800', 'gray-50']);
    expect(surface.worst).toBeNull();
    expect(surface.pinned).toBe(false);
  });

  it('measures a contrast rule against its surfaces in every mode', () => {
    const def = setSemantic(weasel, 'fg-muted', { ramp: 'gray', contrast: { min: 4.5, against: ['surface'] } });
    const row = rowsOf(def).find((r) => r.name === 'fg-muted')!;
    expect(row.cells.map((c) => c.checks.map((k) => k.against))).toEqual([['surface'], ['surface']]);
    expect(row.worst?.pass).toBe(true);
    expect(row.worst!.ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps what the rule produced beneath a pin', () => {
    const row = rowsOf(setPin(weasel, 'fg', { value: '#ffffff', type: 'color' })).find((r) => r.name === 'fg')!;
    expect(row.cells[0]).toMatchObject({ mode: 'dark', produced: '{gray-100}', pin: '#ffffff' });
    expect(row.ownPin).toBe(true);
  });

  it('marks a pin over a mode the rule leaves out as the pin, with nothing produced', () => {
    const def = setPin(setSemantic(weasel, 'probe', { by: 'mode', light: { value: '#eeeeee', type: 'color' } }), 'probe', {
      by: 'mode',
      dark: { value: '#111111', type: 'color' },
    });
    const row = rowsOf(def).find((r) => r.name === 'probe')!;
    expect(row.cells.find((c) => c.mode === 'dark')).toMatchObject({ produced: undefined, pin: '#111111' });
    expect(row.cells.find((c) => c.mode === 'light')).toMatchObject({ produced: '#eeeeee', pin: undefined });
    expect(row.pinned).toBe(true);
  });
});

describe('semanticRows on an axis value named by', () => {
  it('reads no rule there, rather than the axis name', () => {
    const merged = { name: 'probe', semantics: { x: { by: 'mode', dark: { ref: 'a' } } } } as unknown as ThemeDefinition;
    const view = {
      mode: 'by',
      selection: { mode: 'by' },
      result: { tokens: { x: { value: '#000000' } }, provenance: { x: { pinned: false } } },
      resolved: { '--wzl-x': '#000000' },
    } as unknown as ModeView;
    expect(semanticRows(merged, merged, [view])[0]?.cells[0]?.checks).toEqual([]);
  });
});

describe('semanticRows worst', () => {
  const rowFor = (rule: object) => rowsOf(setSemantic(weasel, 'fg-muted', rule as never)).find((r) => r.name === 'fg-muted')!;

  it('does not pass a row with a check it could not measure', () => {
    const row = rowFor({ ref: 'gray-300', type: 'color', check: { contrast: 1, against: ['surface', 'shadow'] } });
    expect(row.worst).toMatchObject({ min: 1, pass: false, unmeasured: 2 });
  });

  it('counts a mode whose rule produced no token as unmeasured, not passing', () => {
    const base = setSemantic(weasel, 'probe-clear', { value: 'transparent', type: 'color' });
    const def = setSemantic(base, 'probe', {
      by: 'mode',
      light: { ramp: 'gray', type: 'color', contrast: { min: 1, against: ['surface'] } },
      dark: { ramp: 'gray', type: 'color', contrast: { min: 1, against: ['probe-clear'] } },
    });
    const row = rowsOf(def).find((r) => r.name === 'probe')!;
    expect(row.cells.map((c) => c.mode)).toEqual(['light']);
    expect(row.worst).toMatchObject({ min: 1, pass: false, unmeasured: 1 });
  });

  it('reports the check that failed, not the lowest ratio', () => {
    const row = rowFor({ ramp: 'gray', type: 'color', contrast: { min: 21, against: ['surface'] }, check: { contrast: 1, against: ['surface-raised'] } });
    const ratios = row.cells.flatMap((c) => c.checks.map((k) => k.ratio!));
    expect(row.worst).toMatchObject({ min: 21, pass: false, unmeasured: 0 });
    expect(row.worst!.ratio).toBeCloseTo(15.99, 2);
    expect(Math.min(...ratios)).toBeLessThan(row.worst!.ratio!);
  });
});

describe('semanticRows contrast colors', () => {
  it('measures opaque shorthand hex as the engine does, and not a translucent one', () => {
    const base = setSemantic(setSemantic(weasel, 'probe-bg', { value: '#000', type: 'color' }), 'probe-clear', { value: '#0008', type: 'color' });
    const row = rowsOf(setSemantic(base, 'probe-fg', { value: '#fff', type: 'color', check: { contrast: 4.5, against: ['probe-bg', 'probe-clear'] } })).find((r) => r.name === 'probe-fg')!;
    const [bg, clear] = row.cells[0]!.checks;
    expect(bg!.ratio).toBeCloseTo(21, 5);
    expect(clear!.ratio).toBeNull();
  });
});

describe('defaultRule', () => {
  it('starts a rule of the chosen kind and keeps type, description and check', () => {
    const current = { ref: 'gray-100', type: 'color', description: 'd', check: { contrast: 3, against: ['surface'] } };
    expect(ruleKind(defaultRule('offset', current, { gray: ['50', '100'] }, ['surface']))).toBe('offset');
    expect(defaultRule('literal', current, {}, [])).toEqual({ type: 'color', description: 'd', check: current.check, value: '' });
    expect(defaultRule('step', current, { gray: ['50', '100'] }, [])).toMatchObject({ ramp: 'gray', step: '50' });
  });

  it('offers, and starts, only a kind that has what it points at', () => {
    const current = { ref: 'gray-800', type: 'color' };
    const ramps = { gray: ['50', '100'] };
    const disabled = (r: typeof ramps | Record<string, never>, others: string[]) =>
      ruleKindOptions(r, others).filter((o) => 'disabled' in o).map((o) => o.value);
    expect(disabled(ramps, [])).toEqual(['offset', 'contrast']);
    expect(disabled({}, ['surface'])).toEqual(['step', 'contrast']);
    expect(disabled(ramps, ['surface'])).toEqual([]);
    expect(() => defaultRule('offset', current, ramps, [])).toThrow(/offset/);
    expect(() => defaultRule('contrast', current, ramps, [])).toThrow(/contrast/);
  });
});

describe('rampStepsWhere', () => {
  it('gives the steps a ramp declares wherever the rule applies', () => {
    const chain = {
      name: 't',
      axes: { mode: { default: 'light', values: { light: {}, dark: {} } } },
      ramps: { gray: { steps: { by: 'mode', light: ['500', '700'], dark: ['500', '300'] } } },
    } as unknown as ThemeDefinition;
    expect(rampStepsWhere(chain, { mode: 'light' })).toEqual({ gray: ['500', '700'] });
    expect(rampStepsWhere(chain, { mode: 'dark' })).toEqual({ gray: ['500', '300'] });
    expect(rampStepsWhere(chain, {})).toEqual({ gray: ['500'] });
  });
});
