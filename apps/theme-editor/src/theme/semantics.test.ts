import { describe, expect, it } from 'vitest';
import { deriveDraft, type ModeView } from './draft';
import { lookupOf, weasel } from './fixtures';
import { ruleSummary, setPin, setSemantic } from './model';
import { rampStepsWhere, semanticRows } from './semantics';
import type { ThemeDefinition } from '@weasel-js/theme';
import type { SemanticRule } from '@weasel-js/theme/engine';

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

describe('semanticRows under a pin', () => {
  const rule: SemanticRule = { ramp: 'gray', type: 'color', contrast: { min: 4.5, against: ['surface'] } };
  const ratiosOf = (def: ThemeDefinition) => rowsOf(def).find((r) => r.name === 'fg-muted')!.cells.map((c) => c.checks.map((k) => k.ratio));

  it('measures nothing for a contrast rule that failed beneath a pin', () => {
    const def = setPin(setPin(setSemantic(weasel, 'fg-muted', rule), 'fg-muted', { value: '#ffffff', type: 'color' }), 'gray-500', { value: '#ff000080', type: 'color' });
    const row = rowsOf(def).find((r) => r.name === 'fg-muted')!;
    expect(row.cells.map((c) => c.checks.map((k) => k.ratio))).toEqual([[null], [null]]);
    expect(row.worst).toMatchObject({ pass: false, unmeasured: 2 });
  });

  it('measures a contrast rule that succeeded beneath a pin by the step it selected, not the pin', () => {
    const plain = setSemantic(weasel, 'fg-muted', rule);
    expect(ratiosOf(setPin(plain, 'fg-muted', { value: '#ff0000', type: 'color' }))).toEqual(ratiosOf(plain));
  });

  it('measures a check on the pinned value, so it can pass under the pin', () => {
    const def = setPin(setSemantic(weasel, 'fg-muted', { value: '#808080', type: 'color', check: { contrast: 7, against: ['surface'] } }), 'fg-muted', {
      by: 'mode',
      dark: { value: '#ffffff', type: 'color' },
      light: { value: '#000000', type: 'color' },
    } as never);
    expect(rowsOf(def).find((r) => r.name === 'fg-muted')!.worst).toMatchObject({ pass: true, unmeasured: 0 });
  });
});

describe('semanticRows contrast colors', () => {
  it('measures a reference at an alpha of 1 as the opaque color it ends on', () => {
    const base = setSemantic(setSemantic(weasel, 'probe-white', { value: '#ffffff', type: 'color' }), 'probe-black', { value: '#000000', type: 'color' });
    const def = setSemantic(base, 'probe-fg', { ref: 'probe-white', alpha: 1, check: { contrast: 4.5, against: ['probe-black'] } });
    const row = rowsOf(def).find((r) => r.name === 'probe-fg')!;
    const ratios = row.cells.flatMap((c) => c.checks.map((k) => k.ratio!));
    expect(ratios).toHaveLength(2);
    for (const r of ratios) expect(r).toBeCloseTo(21, 5);
    expect(row.worst).toMatchObject({ pass: true, unmeasured: 0 });
  });

  it("measures nothing through an alias to a child's failed token, though the parent's color resolves under its name", () => {
    const def = {
      name: 'broken',
      extends: 'weasel',
      semantics: {
        surface: { ramp: 'gray', step: '55' },
        'probe-alias': { ref: 'surface' },
        probe: { value: '#ffffff', type: 'color', check: { contrast: 4.5, against: ['probe-alias'] } },
      },
    } as unknown as ThemeDefinition;
    const row = rowsOf(def).find((r) => r.name === 'probe')!;
    expect(row.cells.flatMap((c) => c.checks.map((k) => k.ratio))).toEqual(row.cells.map(() => null));
    expect(row.worst?.pass).toBe(false);
  });

  it('measures opaque shorthand hex as the engine does, and not a translucent one', () => {
    const base = setSemantic(setSemantic(weasel, 'probe-bg', { value: '#000', type: 'color' }), 'probe-clear', { value: '#0008', type: 'color' });
    const row = rowsOf(setSemantic(base, 'probe-fg', { value: '#fff', type: 'color', check: { contrast: 4.5, against: ['probe-bg', 'probe-clear'] } })).find((r) => r.name === 'probe-fg')!;
    const [bg, clear] = row.cells[0]!.checks;
    expect(bg!.ratio).toBeCloseTo(21, 5);
    expect(clear!.ratio).toBeNull();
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
  });
});

describe('semanticRows against a failed surface', () => {
  it("measures nothing against a surface whose own rule failed, though the parent's color resolves under its name", () => {
    const def: ThemeDefinition = {
      name: 'sunk',
      extends: 'weasel',
      semantics: {
        'surface-sunken': { ramp: 'gray', step: '55' },
        probe: { value: '#123456', type: 'color', check: { contrast: 3, against: ['surface-sunken'] } },
      },
    } as unknown as ThemeDefinition;
    const probe = rowsOf(def).find((r) => r.name === 'probe')!;
    expect(probe.cells.flatMap((c) => c.checks.map((k) => k.ratio))).toEqual(probe.cells.map(() => null));
    expect(probe.worst?.pass).toBe(false);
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
