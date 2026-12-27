import type { ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain, type SemanticRule } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { lookupOf } from './fixtures';
import { setSemantic } from './model';
import { ruleKindOptions, ruleSearch, selectionsWhere, writeLeaf, type Where } from './ruleSearch';
import { ruleOutput } from './semantics';

const gray = (steps: unknown = ['a', 'b']) => ({ kind: 'lightness', steps, hue: 0, lightness: [0.95, 0.15] });
const MODES = { mode: { default: 'light', values: { light: {}, dark: {} } } };

function searchIn(def: ThemeDefinition, name: string, where: Where = {}) {
  const lookup = lookupOf(def);
  const chain = mergeChain(def, lookup);
  return ruleSearch({ draft: def, lookup, chain, name, rule: chain.semantics![name]!, where });
}

/** Whether `leaf`, written at `where`, derives with no fault of its own at every selection it applies at. */
function lands(def: ThemeDefinition, name: string, leaf: SemanticRule, where: Where = {}): boolean {
  const lookup = lookupOf(def);
  const chain = mergeChain(def, lookup);
  const next = setSemantic(def, name, writeLeaf(chain.semantics![name]!, where, leaf));
  return selectionsWhere(chain.axes ?? {}, where).every((sel) => {
    try {
      const r = derive(next, sel, lookup);
      const own = r.issues.filter((i) => 'path' in i && (i.path === `semantics.${name}` || (i.path.startsWith(`semantics.${name}.`) && i.path !== `semantics.${name}.check`)));
      return ruleOutput(r, name) !== undefined && own.length === 0;
    } catch {
      return false;
    }
  });
}

const lit = (value: string) => ({ value, type: 'color' });

describe('ruleSearch', () => {
  it('starts an offset from a semantic on a ramp step, skipping a literal listed first', () => {
    const def = { name: 'mixed', ramps: { gray: gray(['100', '500', '900']) }, semantics: { lit: lit('#123456'), onRamp: { ramp: 'gray', step: '500' }, edited: lit('#000000') } } as unknown as ThemeDefinition;
    expect(searchIn(def, 'edited').start('offset')).toMatchObject({ from: 'onRamp', offset: 1 });
  });

  it('starts an offset from a semantic on a one-step ramp at 0, which derive can land', () => {
    const def = { name: 'lone', ramps: { brand: gray(['base']) }, semantics: { onLone: { ramp: 'brand', step: 'base' }, edited: lit('#000000') } } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'edited').start('offset')!;
    expect(rule).toMatchObject({ from: 'onLone', offset: 0 });
    expect(lands(def, 'edited', rule)).toBe(true);
  });

  it('disables Offset when every other semantic is a literal, with the reason', () => {
    const def: ThemeDefinition = { name: 'flat', semantics: { a: lit('#111111'), b: lit('#eeeeee') } };
    const s = searchIn(def, 'b');
    expect(s.start('offset')).toBeUndefined();
    expect(ruleKindOptions(s).filter((o) => 'disabled' in o).map((o) => o.value)).toEqual(['step', 'offset', 'contrast']);
    expect(s.start('ref')).toEqual({ type: 'color', ref: 'a' });
  });

  it('leaves out a semantic that reads the edited one', () => {
    const def: ThemeDefinition = { name: 'loop', semantics: { a: lit('#111111'), b: { ref: 'a' }, c: lit('#222222') } };
    expect(searchIn(def, 'a').start('ref')).toEqual({ type: 'color', ref: 'c' });
  });

  it('starts a Step or Reference rule past a step pinned to the edited semantic', () => {
    const def = { name: 'paper', ramps: { gray: gray(['50', '500']) }, semantics: { paper: lit('#ffffff') }, pins: { 'gray-50': lit('{paper}') } } as unknown as ThemeDefinition;
    const s = searchIn(def, 'paper');
    expect(s.start('step')).toMatchObject({ ramp: 'gray', step: '500' });
    expect(s.start('ref')).toMatchObject({ ref: 'gray-500' });
    expect(s.steps('gray')).toEqual(['500']);
  });

  it('carries the type: a color onto a ramp step, any other type only onto another semantic or a literal', () => {
    const def = {
      name: 'typed',
      ramps: { gray: gray(['50', '500']) },
      scales: { space: { steps: ['md'], base: 4, step: 4 } },
      semantics: { surface: { ramp: 'gray', step: '50' }, gap: { ref: 'space-md', type: 'dimension', description: 'd' }, other: { ref: 'space-md' } },
    } as unknown as ThemeDefinition;
    const s = searchIn(def, 'gap');
    for (const kind of ['step', 'offset', 'contrast', 'ref'] as const) expect(s.start(kind)).not.toHaveProperty('type');
    expect(s.start('literal')).toEqual({ type: 'dimension', description: 'd', value: '' });
    expect(searchIn(def, 'other').start('literal')).toEqual({ type: 'dimension', value: '' });
    expect(searchIn(def, 'surface').start('literal')).toEqual({ type: 'color', value: '' });
  });

  it("D35: a branch switched to Literal takes the type its own selections give, never another mode's", () => {
    const def = {
      name: 'mixed',
      axes: MODES,
      scales: { space: { steps: ['md'], base: 4, step: 4 } },
      semantics: {
        ink: lit('#111111'),
        shifty: { by: 'mode', light: { value: '4px', type: 'dimension' }, dark: lit('#222222') },
        x: { by: 'mode', light: { ref: 'space-md' }, dark: { ref: 'ink' } },
        y: { ref: 'shifty' },
      },
    } as unknown as ThemeDefinition;
    expect(searchIn(def, 'x', { mode: 'light' }).start('literal')).toEqual({ type: 'dimension', value: '' });
    expect(searchIn(def, 'x', { mode: 'dark' }).start('literal')).toEqual({ type: 'color', value: '' });
    // Selections that disagree carry no type, so derive reports the literal as untyped rather than storing a wrong one.
    expect(searchIn(def, 'y').start('literal')).toEqual({ value: '' });
  });

  it('D31: refers to a semantic whose own alias a pin shadows', () => {
    const def: ThemeDefinition = { name: 'shadow', semantics: { ink: lit('#111111'), edge: { ref: 'ink' } }, pins: { edge: lit('#222222') } };
    const rule = searchIn(def, 'ink').start('ref');
    expect(rule).toEqual({ type: 'color', ref: 'edge' });
    expect(lands(def, 'ink', rule!)).toBe(true);
  });

  it('D27: does not refer to a semantic whose offset lands on a step reading the edited one', () => {
    const def = {
      name: 'landing',
      axes: MODES,
      ramps: { g: gray({ by: 'mode', light: ['a', 'b'], dark: ['c', 'd'] }) },
      semantics: { edge: { from: 'o', offset: 1, dir: 'away' }, o: { ramp: 'g', step: { by: 'mode', light: 'a', dark: 'c' } }, ink: lit('#111111') },
      pins: { 'g-b': lit('{ink}') },
    } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'ink').start('ref');
    expect(rule).toEqual({ type: 'color', ref: 'o' });
    expect(lands(def, 'ink', rule!)).toBe(true);
  });

  it('D24: does not step onto a ramp step pinned through a seed to the edited semantic', () => {
    const def = { name: 'seeded', seeds: { paper: '{edited}' }, ramps: { gray: gray(['50', '500']) }, semantics: { edited: lit('#ffffff') }, pins: { 'gray-50': lit('{seeds.paper}') } } as unknown as ThemeDefinition;
    expect(searchIn(def, 'edited').start('step')).toMatchObject({ ramp: 'gray', step: '500' });
  });

  it("D32: offers no step of an inherited ramp that the child's own token replaced", () => {
    const def = { name: 'child', extends: 'weasel', semantics: { 'gray-50': lit('#ff0000'), probe: lit('#000000') } } as unknown as ThemeDefinition;
    const s = searchIn(def, 'probe');
    expect(s.steps('gray')).not.toContain('50');
    expect(s.steps('gray').length).toBeGreaterThan(0);
    expect(s.start('step')).not.toMatchObject({ ramp: 'gray', step: '50' });
    expect(lands(def, 'probe', s.start('step')!)).toBe(true);
  });

  it('D37: judges an unbranched offset at every density, not the one shown', () => {
    const def = {
      name: 'dense',
      axes: { ...MODES, density: { default: 'comfortable', values: { comfortable: {}, compact: {} } } },
      ramps: { gray: gray(['100', '500', '900']) },
      semantics: { source: { by: 'density', comfortable: { ref: 'gray-500' }, compact: lit('#123456') }, edited: lit('#000000') },
    } as unknown as ThemeDefinition;
    expect(searchIn(def, 'edited').start('offset')).toBeUndefined();
    const branched = setSemantic(def, 'edited', { by: 'density', comfortable: lit('#000000'), compact: lit('#000000') } as never);
    expect(searchIn(branched, 'edited', { density: 'comfortable' }).start('offset')).toMatchObject({ from: 'source' });
    expect(searchIn(branched, 'edited', { density: 'compact' }).start('offset')).toBeUndefined();
  });

  it('D23: offers, in the branch being edited, a semantic that reads the edited one only in another mode', () => {
    const def = {
      name: 'branches',
      axes: MODES,
      semantics: {
        background: { by: 'mode', dark: lit('#000000'), light: { ref: 'foreground' } },
        foreground: { by: 'mode', dark: lit('#ffffff'), light: lit('#eeeeee') },
      },
    } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'foreground', { mode: 'dark' }).start('ref');
    expect(rule).toEqual({ type: 'color', ref: 'background' });
    expect(lands(def, 'foreground', rule!, { mode: 'dark' })).toBe(true);
    expect(searchIn(def, 'foreground', { mode: 'light' }).start('ref')).toBeUndefined();
  });

  it('D20: starts an offset that does not land on a step reading the edited semantic', () => {
    const def = { name: 'land', ramps: { gray: gray() }, semantics: { origin: { ramp: 'gray', step: 'a' }, edited: lit('#000000') }, pins: { 'gray-b': lit('{edited}') } } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'edited').start('offset');
    expect(rule).toMatchObject({ from: 'origin', offset: 0 });
    expect(lands(def, 'edited', rule!)).toBe(true);
  });

  it('D22: allows Contrast on a ramp whose step names differ per mode', () => {
    const def = {
      name: 'named',
      axes: MODES,
      ramps: { gray: gray({ by: 'mode', light: ['paper', 'ink'], dark: ['coal', 'snow'] }) },
      semantics: { surface: lit('#ffffff'), edited: lit('#000000') },
    } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'edited').start('contrast');
    expect(rule).toMatchObject({ ramp: 'gray', contrast: { against: ['surface'] } });
    expect(lands(def, 'edited', rule!)).toBe(true);
  });

  it('D21: does not start Contrast on a ramp with a step pinned to the edited semantic', () => {
    const def = { name: 'measured', ramps: { gray: gray() }, semantics: { surface: lit('#ffffff'), edited: lit('#000000') }, pins: { 'gray-a': lit('{edited}') } } as unknown as ThemeDefinition;
    expect(searchIn(def, 'edited').start('contrast')).toBeUndefined();
    const two = { ...def, ramps: { gray: gray(), tint: gray() } } as unknown as ThemeDefinition;
    expect(searchIn(two, 'edited').start('contrast')).toMatchObject({ ramp: 'tint' });
  });

  it('D26: starts Contrast on a ramp derive can measure, past one with a translucent step', () => {
    const def = { name: 'clear', ramps: { first: gray(), second: gray() }, semantics: { surface: lit('#ffffff'), edited: lit('#000000') }, pins: { 'first-a': lit('#ff000080') } } as unknown as ThemeDefinition;
    const rule = searchIn(def, 'edited').start('contrast');
    expect(rule).toMatchObject({ ramp: 'second' });
    expect(lands(def, 'edited', rule!)).toBe(true);
  });

  describe('what a rule may point at', () => {
    const stepped = (step: unknown, rampB: unknown) =>
      ({ name: 'moved', axes: MODES, ramps: { g: gray(), b: gray(rampB) }, semantics: { x: { ramp: 'g', step } } }) as unknown as ThemeDefinition;
    const split = { by: 'mode', light: ['l1', 'l2'], dark: ['d1'] };

    it('moves a flat step rule only to a ramp with a step it lands on in every mode', () => {
      expect(searchIn(stepped('a', split), 'x').onRamp('b')).toBeUndefined();
      expect(searchIn(stepped('a', ['c', 'd']), 'x').onRamp('b')).toEqual({ ramp: 'b', step: 'c' });
      expect(searchIn(stepped('b', ['a', 'b']), 'x').onRamp('b')).toEqual({ ramp: 'b', step: 'b' });
    });

    it('moves each leaf of a varying step to a step the ramp has where that leaf applies', () => {
      const step = { by: 'mode', light: 'a', dark: 'b' };
      expect(searchIn(stepped(step, split), 'x').onRamp('b')).toEqual({ ramp: 'b', step: { by: 'mode', light: 'l1', dark: 'd1' } });
      expect(searchIn(stepped(step, { by: 'mode', light: ['l1'], dark: [] }), 'x').onRamp('b')).toBeUndefined();
    });

    it('takes an origin that ends on a ramp step at every selection, whatever the offset', () => {
      const def = {
        name: 'origins',
        axes: MODES,
        ramps: { g: gray(['a', 'b', 'c']), s: gray(split) },
        semantics: {
          x: { from: 'g-a', offset: 99, dir: 'away' },
          onStep: { ref: 'g-b' },
          half: { by: 'mode', light: { ref: 'g-b' }, dark: lit('#123456') },
          loop: { from: 'x', offset: 1, dir: 'away' },
          facing: { ramp: 'g', contrast: { min: 3, against: ['x'] } },
          lit: lit('#123456'),
        },
        pins: { 'g-c': lit('{x}') },
      } as unknown as ThemeDefinition;
      const s = searchIn(def, 'x');
      expect(s.origins).not.toContain('s-l1');
      expect(s.origins.filter(s.takesOrigin)).toEqual(['onStep', 'g-a', 'g-b']);
    });

    it('knows any token derive does, ramp steps and pins included, while another surface is unknown', () => {
      const def = {
        name: 'known',
        ramps: { g: gray() },
        semantics: { x: { ramp: 'g', contrast: { min: 3, against: ['nope'] } }, ink: lit('#111111') },
        pins: { loose: lit('#222222') },
      } as unknown as ThemeDefinition;
      const s = searchIn(def, 'x');
      expect(['g-a', 'ink', 'loose', 'nope', 'g-z'].filter(s.knows)).toEqual(['g-a', 'ink', 'loose']);
    });
  });
});
