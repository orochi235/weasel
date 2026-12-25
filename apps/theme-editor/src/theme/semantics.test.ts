import { describe, expect, it } from 'vitest';
import { deriveDraft, type ModeView } from './draft';
import { lookupOf, weasel } from './fixtures';
import { ruleSummary, setPin, setSemantic } from './model';
import { NO_TARGETS, defaultRule, rampStepsFor, rampStepsWhere, ruleKind, ruleKindOptions, ruleKindProblem, ruleTargets, semanticRows, type RuleTargets } from './semantics';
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

  it('owns a pin only where one of its branches applies at a shown selection', () => {
    // The workbench shows the default density, so a compact-only pin applies in no cell.
    const def = setPin(weasel, 'fg', { by: 'density', compact: { value: '#ffffff', type: 'color' } } as never);
    const row = rowsOf(def).find((r) => r.name === 'fg')!;
    expect(row.ownPin).toBe(false);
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
  const targets = (o: Partial<RuleTargets> = {}): RuleTargets => ({ ...NO_TARGETS, ...o });

  it('starts a rule of the chosen kind and keeps type, description and check', () => {
    const current = { ref: 'gray-100', type: 'color', description: 'd', check: { contrast: 3, against: ['surface'] } };
    expect(ruleKind(defaultRule('offset', current, { gray: ['50', '100'] }, targets({ offsetFrom: ['surface'] })))).toBe('offset');
    expect(defaultRule('literal', current, {}, NO_TARGETS)).toEqual({ type: 'color', description: 'd', check: current.check, value: '' });
    expect(defaultRule('step', current, { gray: ['50', '100'] }, NO_TARGETS)).toMatchObject({ ramp: 'gray', step: '50' });
  });

  it('drops a type other than color when switching to a kind that lands on a ramp step', () => {
    const current = { ref: 'space-md', type: 'dimension', description: 'd' };
    const ramps = { gray: ['50', '100'] };
    const t = targets({ offsetFrom: ['surface'], surfaces: ['surface'] });
    for (const kind of ['step', 'offset', 'contrast', 'ref'] as const) expect(defaultRule(kind, current, ramps, t)).not.toHaveProperty('type');
    expect(defaultRule('ref', current, {}, targets({ refs: ['space-lg'] }))).toEqual({ type: 'dimension', description: 'd', ref: 'space-lg' });
    expect(defaultRule('step', { ...current, type: 'color' }, ramps, t)).toHaveProperty('type', 'color');
    expect(defaultRule('literal', current, ramps, t)).toHaveProperty('type', 'dimension');
  });

  it('carries the type an untyped rule implies into a literal, so the literal is not left needing one', () => {
    const ramps = { gray: ['50', '500'] };
    expect(defaultRule('literal', { ramp: 'gray', step: '500' }, ramps, NO_TARGETS)).toEqual({ type: 'color', value: '' });
    expect(defaultRule('literal', { ramp: 'gray', contrast: { min: 4.5, against: ['bg'] } }, ramps, NO_TARGETS)).toEqual({ type: 'color', value: '' });
    expect(defaultRule('literal', { from: 'bg', offset: 1, dir: 'away' }, ramps, NO_TARGETS)).toEqual({ type: 'color', value: '' });
    expect(defaultRule('literal', { ref: 'gray-500' }, ramps, NO_TARGETS)).toEqual({ type: 'color', value: '' });
    expect(defaultRule('literal', { ref: 'space-md' }, ramps, NO_TARGETS, 'dimension')).toEqual({ type: 'dimension', value: '' });
    expect(defaultRule('literal', { ref: 'space-md' }, ramps, NO_TARGETS)).toEqual({ value: '' });
  });

  it('offers, and starts, only a kind that has what it points at', () => {
    const current = { ref: 'gray-800', type: 'color' };
    const ramps = { gray: ['50', '100'] };
    const disabled = (r: typeof ramps | Record<string, never>, t: RuleTargets) =>
      ruleKindOptions(r, t).filter((o) => 'disabled' in o).map((o) => o.value);
    expect(disabled(ramps, NO_TARGETS)).toEqual(['offset', 'contrast']);
    expect(disabled({}, targets({ offsetFrom: ['surface'], surfaces: ['surface'], refs: ['surface'] }))).toEqual(['step', 'contrast']);
    expect(disabled({}, NO_TARGETS)).toEqual(['step', 'offset', 'contrast', 'ref']);
    expect(disabled(ramps, targets({ offsetFrom: ['surface'], surfaces: ['surface'] }))).toEqual([]);
    expect(() => defaultRule('offset', current, ramps, NO_TARGETS)).toThrow(/offset/);
    expect(() => defaultRule('contrast', current, ramps, NO_TARGETS)).toThrow(/contrast/);
  });

  it('starts a reference on another semantic in a theme with no ramp, never a dangling step', () => {
    expect(defaultRule('ref', { value: '#fff' }, {}, targets({ refs: ['bg'] }))).toEqual({ ref: 'bg' });
    expect(defaultRule('ref', { value: '#fff' }, { gray: ['50'] }, targets({ refs: ['bg'] }))).toEqual({ ref: 'gray-50' });
  });
});

describe('semanticRows of a malformed rule derive reports', () => {
  it('draws the row with nothing to measure rather than throwing', () => {
    const def = {
      ...weasel,
      semantics: { ...weasel.semantics, broken: { ramp: 'gray', contrast: { min: 4.5 } }, checked: { value: '#123456', type: 'color', check: { contrast: 3 } } },
    } as unknown as ThemeDefinition;
    const rows = rowsOf(def);
    const broken = rows.find((r) => r.name === 'broken')!;
    expect(broken.summary).toMatch(/^invalid: /);
    expect(broken.worst).toBeNull();
    expect(rows.find((r) => r.name === 'checked')!.worst).toBeNull();
    expect(ruleSummary('nope' as never)).toMatch(/^invalid: /);
    expect(() => ruleTargets('surface', def, deriveDraft(def, lookupOf(def), {}).views)).not.toThrow();
  });
});

describe('ruleTargets', () => {
  const targetsIn = (def: ThemeDefinition, name: string, mode?: string) => {
    const d = deriveDraft(def, lookupOf(def), {});
    return ruleTargets(name, d.merged, d.views.filter((v) => mode === undefined || v.mode === mode));
  };

  it('offers an offset only semantics that end on a ramp step, skipping a literal listed first', () => {
    const def: ThemeDefinition = {
      name: 'mixed',
      ramps: { gray: { kind: 'lightness', steps: ['100', '500', '900'], hue: 0, lightness: [0.95, 0.15] } },
      semantics: { lit: { value: '#123456', type: 'color' }, onRamp: { ramp: 'gray', step: '500' }, edited: { value: '#000000', type: 'color' } },
    } as unknown as ThemeDefinition;
    const t = targetsIn(def, 'edited');
    expect(t.offsetFrom).toEqual(['onRamp']);
    expect(t.surfaces).toEqual(['lit', 'onRamp']);
    expect(defaultRule('offset', { value: '#000000' }, {}, t)).toMatchObject({ from: 'onRamp' });
  });

  it('starts an offset from a semantic on a one-step ramp at 0, which derive can land', () => {
    const def: ThemeDefinition = {
      name: 'lone',
      ramps: { brand: { kind: 'lightness', steps: ['base'], hue: 0, lightness: [0.5, 0.5] } },
      semantics: { onLone: { ramp: 'brand', step: 'base' }, edited: { value: '#000000', type: 'color' } },
    } as unknown as ThemeDefinition;
    const t = targetsIn(def, 'edited');
    expect(t.lone).toEqual(['onLone']);
    const rule = defaultRule('offset', { value: '#000000' }, {}, t);
    expect(rule).toMatchObject({ from: 'onLone', offset: 0 });
    const d = deriveDraft(setSemantic(def, 'edited', rule), lookupOf(def), {});
    expect(d.primary.result.issues.filter((i) => 'path' in i && i.path.startsWith('semantics.edited'))).toEqual([]);
    expect(d.primary.result.tokens.edited).toBeDefined();
  });

  it('disables Offset when every other semantic is a literal', () => {
    const def: ThemeDefinition = { name: 'flat', semantics: { a: { value: '#111111', type: 'color' }, b: { value: '#eeeeee', type: 'color' } } };
    const t = targetsIn(def, 'b');
    expect(t.offsetFrom).toEqual([]);
    expect(ruleKindProblem('offset', {}, t)).toMatch(/ramp step/);
    expect(defaultRule('ref', { value: '#eeeeee' }, {}, t)).toEqual({ ref: 'a' });
  });

  it('leaves out a semantic that reads the edited one, which would close a cycle', () => {
    const def: ThemeDefinition = {
      name: 'loop',
      semantics: { a: { value: '#111111', type: 'color' }, b: { ref: 'a' }, c: { value: '#222222', type: 'color' } },
    };
    expect(targetsIn(def, 'a').refs).toEqual(['c']);
  });

  it('follows every edge derive follows: a literal alias, a group-qualified reference, and a ramp step pinned to the edited one', () => {
    const gray = { kind: 'lightness', steps: ['100', '500', '900'], hue: 0, lightness: [0.95, 0.15] };
    const def = {
      name: 'edges',
      ramps: { gray },
      semantics: {
        a: { value: '#111111', type: 'color' },
        lit: { value: '{a}', type: 'color' },
        grouped: { ref: 'color.a' },
        stepped: { ramp: 'gray', step: '500' },
        measured: { ramp: 'gray', contrast: { min: 1, against: ['c'] } },
        c: { value: '#eeeeee', type: 'color' },
      },
      pins: { 'gray-500': { value: '{a}', type: 'color' } },
    } as unknown as ThemeDefinition;
    const t = targetsIn(def, 'a');
    expect(t.refs).toEqual(['c']);
    expect(t.surfaces).toEqual(['c']);
    expect(t.offsetFrom).toEqual([]);
  });

  it("leaves out a surface whose own rule failed, though the parent's color resolves under its name, and measures nothing against it", () => {
    const def: ThemeDefinition = {
      name: 'sunk',
      extends: 'weasel',
      semantics: {
        'surface-sunken': { ramp: 'gray', step: '55' },
        probe: { value: '#123456', type: 'color', check: { contrast: 3, against: ['surface-sunken'] } },
      },
    } as unknown as ThemeDefinition;
    expect(targetsIn(def, 'probe').surfaces).not.toContain('surface-sunken');
    const probe = rowsOf(def).find((r) => r.name === 'probe')!;
    expect(probe.cells.flatMap((c) => c.checks.map((k) => k.ratio))).toEqual(probe.cells.map(() => null));
    expect(probe.worst?.pass).toBe(false);
  });

  it('leaves out a surface that is not a solid color', () => {
    const def: ThemeDefinition = { name: 'clear', semantics: { a: { value: 'transparent', type: 'color' }, b: { value: '#eeeeee', type: 'color' } } };
    expect(targetsIn(def, 'b').surfaces).toEqual([]);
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

describe('rampStepsFor', () => {
  it('leaves out a step pinned to the edited semantic, so a new Step or Reference rule does not start on it', () => {
    const def = {
      name: 'paper',
      ramps: { gray: { kind: 'lightness', steps: ['50', '500'], hue: 0, lightness: [0.95, 0.15] } },
      semantics: { paper: { value: '#ffffff', type: 'color' } },
      pins: { 'gray-50': { value: '{paper}', type: 'color' } },
    } as unknown as ThemeDefinition;
    const ramps = rampStepsFor(def, 'paper', {});
    expect(ramps).toEqual({ gray: ['500'] });
    expect(defaultRule('step', { value: '#ffffff', type: 'color' }, ramps, NO_TARGETS)).toMatchObject({ ramp: 'gray', step: '500' });
    expect(defaultRule('ref', { value: '#ffffff', type: 'color' }, ramps, NO_TARGETS)).toMatchObject({ ref: 'gray-500' });
  });
});
