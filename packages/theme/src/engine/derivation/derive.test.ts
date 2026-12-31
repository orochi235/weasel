import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { LightnessRampDef, ThemeDefinition } from '../../model/definition';
import { toLch } from '../color/oklch';
import { derive } from './derive';
import { ThemeReferenceError } from './referenceError';
import { categoricalRamp, lightnessRamp } from './ramps';

const GRAY: LightnessRampDef = { kind: 'lightness', steps: ['50', '900'], lightness: [0.97, 0.16] };

const T: ThemeDefinition = {
  name: 't',
  axes: {
    mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } },
    density: { default: 'comfortable', values: { comfortable: {}, compact: {} } },
  },
  seeds: { unit: { by: 'density', comfortable: 4, compact: 3 } },
  ramps: { gray: { kind: 'lightness', steps: ['50', '900'], lightness: [0.97, 0.16], describe: { '50': 'lightest' } } },
  scales: { space: { steps: ['sm', 'md'], base: '{seeds.unit}', step: '{seeds.unit}' } },
  semantics: {
    surface: { ramp: 'gray', step: { by: 'mode', dark: '900', light: '50' } },
    line: { ref: 'surface', alpha: 0.2, type: 'color' },
    shadow: { value: 'rgba(0, 0, 0, 0.6)', type: 'color' },
  },
  components: { 'tb-height': { value: '28px', type: 'dimension' } },
  pins: { 'gray-900': '#141820', 'radius-md': { value: '5px', type: 'dimension' } },
};

describe('derive', () => {
  it('emits in layer order, then definition order, with a pinned token left in place', () => {
    expect(Object.keys(derive(T).tokens)).toEqual([
      'gray-50', 'gray-900', 'space-sm', 'space-md', 'surface', 'line', 'shadow', 'tb-height', 'radius-md',
    ]);
  });

  it('resolves seeds per selection', () => {
    expect(derive(T, { density: 'compact' }).tokens['space-md'].value).toBe('6px');
    expect(derive(T).tokens['space-md'].value).toBe('8px');
  });

  it('points a step semantic at the ramp token for the selection', () => {
    expect(derive(T).tokens.surface.value).toBe('{gray-900}');
    expect(derive(T, { mode: 'light' }).tokens.surface.value).toBe('{gray-50}');
    expect(derive(T).tokens.line).toMatchObject({ value: '{surface}', alpha: 0.2 });
  });

  it('records what a pin overrode, and treats a pin with nothing under it as authored', () => {
    const { tokens, provenance } = derive(T);
    expect(tokens['gray-900'].value).toBe('#141820');
    expect(provenance['gray-900']).toMatchObject({ layer: 'ramps', entry: 'gray', rule: 'lightness', pinned: true });
    expect(provenance['gray-900'].generated?.value).toMatch(/^#[0-9a-f]{6}$/);
    expect(provenance['radius-md']).toEqual({ layer: 'pins', entry: 'radius-md', rule: 'value', pinned: false });
    expect(tokens['gray-50'].description).toBe('lightest');
  });

  describe('names the entry that made a token two entries can make', () => {
    const lightness: [number, number] = [0.9, 0.2];
    const collide: ThemeDefinition = {
      name: 'c',
      ramps: { brand: { kind: 'lightness', steps: ['blue-soft'], lightness }, 'brand-blue': { kind: 'lightness', steps: ['soft'], lightness } },
      scales: { space: { steps: ['grid-sm'], base: 4, step: 4 }, 'space-grid': { steps: ['sm'], base: 9, step: 9 } },
    };
    const parent: ThemeDefinition = {
      name: 'p',
      ramps: { brand: { kind: 'lightness', steps: ['warm-soft', 'cool'], lightness } },
      scales: { type: { steps: ['body-sm', 'body-lg'], base: 12, step: 2 } },
    };
    const child: ThemeDefinition = {
      name: 'k',
      extends: 'p',
      ramps: { 'brand-warm': { kind: 'lightness', steps: ['soft'], lightness } },
      scales: { 'type-body': { steps: ['sm'], base: 30, step: 1 } },
    };
    const lookup = (n: string) => ({ p: parent, k: child })[n];
    const pins = { 'brand-blue-soft': '#000000', 'space-grid-sm': { value: '1px', type: 'dimension' }, 'brand-warm-soft': '#000000', 'type-body-sm': { value: '1px', type: 'dimension' } } as const;

    it('in one definition, the first producer, pinned or not', () => {
      for (const def of [collide, { ...collide, pins }]) {
        const { provenance } = derive(def);
        expect(provenance['brand-blue-soft']).toMatchObject({ layer: 'ramps', entry: 'brand' });
        expect(provenance['space-grid-sm']).toMatchObject({ layer: 'scales', entry: 'space' });
      }
    });

    it("where a child's entry replaced an inherited step, the child's, pinned or not", () => {
      for (const def of [child, { ...child, pins }]) {
        const { provenance } = derive(def, {}, lookup);
        expect(provenance['brand-warm-soft']).toMatchObject({ layer: 'ramps', entry: 'brand-warm' });
        expect(provenance['brand-cool']).toMatchObject({ layer: 'ramps', entry: 'brand' });
        expect(provenance['type-body-sm']).toMatchObject({ layer: 'scales', entry: 'type-body' });
        expect(provenance['type-body-lg']).toMatchObject({ layer: 'scales', entry: 'type' });
      }
    });

    it('as the token itself for a semantic or component', () => {
      const { provenance } = derive(T);
      expect(provenance.surface.entry).toBe('surface');
      expect(provenance['tb-height'].entry).toBe('tb-height');
    });
  });

  it('reports an untyped pin and a missing axis value without throwing', () => {
    // `edge` is referenced by nothing, so leaving it underived dangles no reference.
    const { issues } = derive(
      { ...T, pins: { ...T.pins, loose: '1px' }, semantics: { ...T.semantics, edge: { ramp: 'gray', step: { by: 'mode', dark: '900' } } } },
      { mode: 'light' },
    );
    expect(issues).toContainEqual({ kind: 'untyped-pin', token: 'loose' });
    expect(issues).toContainEqual({ kind: 'missing-axis-value', path: 'semantics.edge.step', axis: 'mode', value: 'light' });
  });

  it('reports an untyped semantic or component as untyped in its own layer, not as a pin', () => {
    const { issues } = derive({ name: 'x', semantics: { radius: { value: '4px' } }, components: { 'chip-r': '2px' } });
    expect(issues).toEqual([
      { kind: 'untyped', token: 'radius', layer: 'semantics' },
      { kind: 'untyped', token: 'chip-r', layer: 'components' },
    ]);
  });

  it('throws on a dangling reference', () => {
    expect(() => derive({ ...T, pins: { a: { value: '{nope}', type: 'color' } } })).toThrow(/nope/);
  });

  it('derives the fixture with no issues', () => {
    expect(derive(T).issues).toEqual([]);
  });

  it('reports a semantic missing its axis value instead of throwing on what references it', () => {
    const { tokens, issues } = derive(
      { name: 'x', axes: T.axes, ramps: { gray: GRAY }, semantics: { surface: { ramp: 'gray', step: { by: 'mode', dark: '900' } }, line: { ref: 'surface', alpha: 0.2 } } },
      { mode: 'light' },
    );
    expect(issues).toEqual([{ kind: 'missing-axis-value', path: 'semantics.surface.step', axis: 'mode', value: 'light' }]);
    expect(tokens.line.value).toBe('{surface}');
  });

  it('reports a ramp parameter missing its axis value instead of throwing on the steps referenced', () => {
    const { tokens, issues } = derive(
      { name: 'x', axes: T.axes, ramps: { gray: { ...GRAY, lightness: [{ by: 'mode', dark: 0.97 }, 0.16] } }, semantics: { surface: { ramp: 'gray', step: '900' } } },
      { mode: 'light' },
    );
    expect(issues).toEqual([{ kind: 'missing-axis-value', path: 'ramps.gray.lightness.0', axis: 'mode', value: 'light' }]);
    expect(Object.keys(tokens)).toEqual(['surface']);
  });

  it('reports bad steps on a ramp whose other parameters also fail to settle', () => {
    const ramps = { blue: { kind: 'lightness', steps: 'abc', hue: '{seeds.nope}', lightness: [0.9, 0.2] } } as unknown as ThemeDefinition['ramps'];
    const { issues } = derive({ name: 'x', ramps });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'ramps.blue.steps', message: 'expected a list of step names' });
    expect(issues.some((i) => i.kind === 'invalid' && i.path === 'ramps.blue.hue')).toBe(true);
  });

  it('throws on a reference that dangles only at this selection', () => {
    const def = {
      name: 'x',
      axes: T.axes,
      ramps: { gray: { ...GRAY, steps: { by: 'mode', dark: ['50', '900'], light: ['50'] } } },
      pins: { a: { value: '{gray-900}', type: 'color' } },
    } as unknown as ThemeDefinition;
    expect(derive(def).issues).toEqual([]);
    expect(() => derive(def, { mode: 'light' })).toThrow(/gray-900/);
  });

  it("does not fault a pin with no branch here on a step its ramp declares only at other selections", () => {
    const def = {
      name: 'x',
      axes: T.axes,
      ramps: { gray: { ...GRAY, steps: { by: 'mode', dark: ['50', '900'], light: ['50'] } } },
      pins: { 'gray-900': { by: 'mode', dark: { value: '#141820', type: 'color' } }, p: { by: 'mode', dark: { value: '1px', type: 'dimension' } } },
    } as unknown as ThemeDefinition;
    expect(derive(def).tokens['gray-900']!.value).toBe('#141820');
    const light = derive(def, { mode: 'light' });
    expect(light.tokens['gray-900']).toBeUndefined();
    // Any other pin missing its branch is still reported.
    expect(light.issues).toEqual([{ kind: 'missing-axis-value', path: 'pins.p', axis: 'mode', value: 'light' }]);
  });

  it('does not report a pin untyped when what it references is already reported missing', () => {
    const { issues } = derive(
      {
        name: 'x',
        axes: T.axes,
        ramps: { gray: GRAY },
        semantics: { surface: { ramp: 'gray', step: { by: 'mode', dark: '900' } } },
        components: { c: { by: 'mode', dark: '1px' } },
        pins: { p: '{surface}', q: '{c}' },
      },
      { mode: 'light' },
    );
    expect(issues).toEqual([
      { kind: 'missing-axis-value', path: 'semantics.surface.step', axis: 'mode', value: 'light' },
      { kind: 'missing-axis-value', path: 'components.c', axis: 'mode', value: 'light' },
    ]);
  });

  it('types a pin over a ref semantic from what the ref reaches, and records that type as generated', () => {
    const over = (pin: string) =>
      derive({ name: 'x', semantics: { h: { ref: 'tb' } }, components: { tb: { value: '28px', type: 'dimension' } }, pins: { h: pin } });
    const literal = over('30px');
    expect(literal.issues).toEqual([]);
    expect(literal.tokens.h.type).toBe('dimension');
    expect(literal.provenance.h.generated?.type).toBe('dimension');
    expect(over('{tb}').provenance.h.generated?.type).toBe('dimension');
  });

  it('types a long chain of references', () => {
    const pins: Record<string, string> = { p5000: '1px' };
    for (let i = 0; i < 5000; i++) pins[`p${i}`] = `{p${i + 1}}`;
    const { tokens, issues } = derive({ name: 'x', pins: { ...pins, p5000: { value: '1px', type: 'dimension' } } });
    expect(issues).toEqual([]);
    expect(tokens.p0.type).toBe('dimension');
  });

  it('settles only rule parameters, leaving descriptions as written', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: { gray: { ...GRAY, description: '{seeds.nope}', describe: { '50': '{seeds.nope}' } } },
    });
    expect(issues).toEqual([]);
    expect(tokens['gray-50'].description).toBe('{seeds.nope}');
  });

  it('measures a rule against the token a malformed pin leaves in place', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: { gray: { kind: 'lightness', steps: ['1', '9'], lightness: [0.97, 0.16] } },
      semantics: { text: { ramp: 'gray', contrast: { min: 4.5, against: ['gray-9'] } } },
      pins: { 'gray-9': { value: '#ffffff', type: 5 } } as never,
    });
    expect(tokens.text.value).toBe('{gray-1}');
    expect(issues).toEqual([{ kind: 'invalid', path: 'pins.gray-9', message: 'type must be a string' }]);
  });

  it('keeps the scope of a component it pins', () => {
    const { tokens } = derive({ name: 'x', components: { tb: { value: '#111111', type: 'color', scope: ['density'] } }, pins: { tb: '#222222' } });
    expect(tokens.tb).toMatchObject({ value: '#222222', type: 'color', scope: ['density'] });
  });

  it('refuses a step named twice', () => {
    const { tokens, issues } = derive({ name: 'x', ramps: { gray: { ...GRAY, steps: ['50', '50', '900'] } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'ramps.gray.steps', message: 'step "50" is named twice' }]);
    expect(tokens).toEqual({});
  });

  it('reserves "by" as a step name', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: { gray: { ...GRAY, steps: ['by', '900'] } },
      scales: { space: { steps: ['sm', 'by'], base: 4, step: 4 } },
    });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.gray.steps', message: '"by" is reserved and cannot name a step' },
      { kind: 'invalid', path: 'scales.space.steps', message: '"by" is reserved and cannot name a step' },
    ]);
    expect(tokens).toEqual({});
  });

  it('exempts only the steps of this branch when a ramp fails after its steps settle', () => {
    const def = {
      name: 'x',
      axes: T.axes,
      ramps: { gray: { ...GRAY, steps: { by: 'mode', dark: ['50', '900'], light: ['50'] }, lightness: { by: 'mode', dark: [0.97, 0.16], light: 'oops' } } },
      pins: { a: { value: '{gray-900}', type: 'color' } },
    } as unknown as ThemeDefinition;
    expect(derive(def).issues).toEqual([]);
    expect(() => derive(def, { mode: 'light' })).toThrow(/gray-900/);
  });

  it('reports an untyped chain once, at its end', () => {
    expect(derive({ name: 'x', pins: { a: '{b}', b: '{c}', c: '1px' } }).issues).toEqual([{ kind: 'untyped-pin', token: 'c' }]);
    expect(derive({ name: 'x', semantics: { s: { ref: 'c' } }, pins: { a: '{s}', c: '1px' } }).issues).toEqual([{ kind: 'untyped-pin', token: 'c' }]);
  });

  it('does not report an untyped pin over a semantic whose rule failed', () => {
    const { issues } = derive({ name: 'x', ramps: { gray: GRAY }, semantics: { fg: { ramp: 'gray', step: '850' } }, pins: { fg: '#000000' } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.fg', message: 'no such step on ramp "gray"' }]);
  });

  it('types an untyped pin by the token it replaces before its own reference, however that token got its type', () => {
    const def = (type?: string): ThemeDefinition => ({
      name: 'x',
      semantics: { edge: { ref: 'chip', ...(type ? { type } : {}) } },
      components: { chip: { value: '#ff0000', type: 'color' } },
      pins: { gap: { value: '4px', type: 'dimension' }, edge: '{gap}' },
    });
    expect(derive(def()).tokens.edge.type).toBe('color');
    expect(derive(def('color')).tokens.edge.type).toBe('color');
    expect(derive(def()).provenance.edge.generated?.type).toBe('color');
  });

  it('types through a rule that loops back through pins', () => {
    const { tokens, issues } = derive({ name: 'x', semantics: { B: { ref: 'C' } }, pins: { A: '{B}', B: { value: '1px', type: 'dimension' }, C: '{A}' } });
    expect(issues).toEqual([]);
    expect([tokens.A.type, tokens.C.type]).toEqual(['dimension', 'dimension']);
  });

  it('reports an entry that is not an object', () => {
    const loaded: ThemeDefinition = JSON.parse(
      '{ "name": "x", "ramps": { "gray": null, "blue": 5 }, "scales": { "space": "abc" }, "semantics": { "s": null } }',
    );
    const { tokens, issues } = derive(loaded);
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.gray', message: 'expected an object' },
      { kind: 'invalid', path: 'ramps.blue', message: 'expected an object' },
      { kind: 'invalid', path: 'scales.space', message: 'expected an object' },
      { kind: 'invalid', path: 'semantics.s', message: 'expected an object' },
    ]);
    expect(tokens).toEqual({});
  });

  it('throws the names at fault: a dangling reference\'s owner and target, and only a cycle\'s members', () => {
    const thrown = (def: ThemeDefinition): ThemeReferenceError => {
      try {
        derive(def);
      } catch (e) {
        return e as ThemeReferenceError;
      }
      throw new Error('derived');
    };
    const dangling = thrown({ name: 'x', pins: { a: { value: '{nope}', type: 'color' }, b: { value: '{nope}', type: 'color' } } });
    expect(dangling).toBeInstanceOf(ThemeReferenceError);
    expect(dangling).toBeInstanceOf(Error);
    expect(dangling).toMatchObject({ kind: 'dangling', scope: 'token', members: ['a'], target: 'nope' });
    expect(dangling.message).toBe('Token "a" references "nope", which is not defined');
    // `lead` refers into the cycle without being part of it.
    const cycle = thrown({
      name: 'x',
      pins: { lead: { value: '{a}', type: 'color' }, a: { value: '{b}', type: 'color' }, b: { value: '{a}', type: 'color' } },
    });
    expect(cycle).toMatchObject({ kind: 'cycle', scope: 'token', members: ['a', 'b'] });
    expect(cycle.message).toBe('Reference cycle at token "a" (lead → a → b → a)');
    const semantic = thrown({ name: 'x', semantics: { s: { from: 'nope', offset: 1, dir: 'darker' } } } as ThemeDefinition);
    expect(semantic).toMatchObject({ kind: 'dangling', scope: 'semantic', members: ['s'], target: 'nope' });
  });

  it('throws on a reference cycle', () => {
    expect(() => derive({ name: 'x', pins: { a: { value: '{b}', type: 'color' }, b: { value: '{a}', type: 'color' } } })).toThrow(/cycle/);
  });

  it('checks references without resolving colors', () => {
    const def: ThemeDefinition = {
      name: 'x',
      ramps: { gray: GRAY },
      semantics: { s: { ramp: 'gray', step: '900' }, line: { ref: 's', alpha: 0.2 } },
      pins: { 'gray-900': 'rgb(1, 2, 3)' },
    };
    expect(derive(def).issues).toEqual([]);
  });

  it('types a pin, component or literal from a token defined after it', () => {
    const later = derive({ name: 'x', pins: { a: '{b}', b: { value: '1px', type: 'dimension' } } });
    expect(later.issues).toEqual([]);
    expect(later.tokens.a.type).toBe('dimension');

    const component = derive({ name: 'x', components: { c: '{b}' }, pins: { b: { value: '1px', type: 'dimension' } } });
    expect(component.issues).toEqual([]);
    expect(component.tokens.c.type).toBe('dimension');

    const semantic = derive({ name: 'x', ramps: { gray: GRAY }, semantics: { s: { value: '{gray-50}' }, h: { ref: 'tb' } }, components: { tb: { value: '28px', type: 'dimension' } } });
    expect(semantic.issues).toEqual([]);
    expect(semantic.tokens.s.type).toBe('color');
    expect(semantic.tokens.h.type).toBe('dimension');
  });

  it('picks a by above a whole ramp parameter', () => {
    const steps = ['50', '500', '900'];
    const def: ThemeDefinition = {
      name: 'x',
      axes: T.axes,
      ramps: {
        gray: {
          kind: 'lightness',
          steps,
          lightness: { by: 'mode', dark: [0.97, 0.16], light: [0.9, 0.2] },
          chroma: { by: 'mode', dark: { peak: 0.1 }, light: { peak: 0 } },
        },
      },
    };
    const want = (lightness: [number, number], peak: number) =>
      lightnessRamp({ steps, lightness, curve: 0, hue: 0, peak, darkBias: 0 })['500'];
    const dark = derive(def);
    const light = derive(def, { mode: 'light' });
    expect([...dark.issues, ...light.issues]).toEqual([]);
    expect(dark.tokens['gray-500'].value).toBe(want([0.97, 0.16], 0.1));
    expect(light.tokens['gray-500'].value).toBe(want([0.9, 0.2], 0));
    expect(want([0.97, 0.16], 0.1)).not.toBe(want([0.97, 0.16], 0));
  });

  it('picks a by above the whole gates without leaking its keys', () => {
    const steps = ['a', 'b', 'c'];
    const def: ThemeDefinition = {
      name: 'x',
      axes: T.axes,
      ramps: { sw: { kind: 'categorical', steps, gates: { by: 'mode', dark: { lightnessTarget: 0.5 }, light: {} } } },
    };
    const { tokens, issues } = derive(def);
    expect(issues).toEqual([]);
    const want = categoricalRamp(steps, { lightnessTarget: 0.5 }, []).colors;
    expect(want).not.toEqual(categoricalRamp(steps, {}, []).colors);
    expect(steps.map((s) => tokens[`sw-${s}`].value)).toEqual(steps.map((s) => want[s]));
  });

  it('reports a by above a parameter missing its value, at its path', () => {
    const { tokens, issues } = derive(
      { name: 'x', axes: T.axes, ramps: { gray: { ...GRAY, lightness: { by: 'mode', dark: [0.97, 0.16] } } } },
      { mode: 'light' },
    );
    expect(issues).toEqual([{ kind: 'missing-axis-value', path: 'ramps.gray.lightness', axis: 'mode', value: 'light' }]);
    expect(tokens).toEqual({});
  });

  it('reports settled parameters of the wrong type', () => {
    const { tokens, issues } = derive({
      name: 'x',
      seeds: { s: 'abc' },
      ramps: { sw: { kind: 'categorical', steps: ['a'], gates: { minContrast: '{seeds.s}', nope: 1 } } },
      scales: { space: { steps: ['sm'], base: '{seeds.s}', step: 4 } },
    });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.sw.gates.minContrast', message: 'expected a number' },
      { kind: 'invalid', path: 'ramps.sw.gates.nope', message: 'unknown gate' },
      { kind: 'invalid', path: 'scales.space.base', message: 'expected a number' },
    ]);
    expect(tokens).toEqual({});
  });

  it('reports a pin or component whose fields have the wrong types, and keeps what a rule produced', () => {
    const loaded: ThemeDefinition = JSON.parse(`{
      "name": "x",
      "semantics": { "surface": { "value": "#000000", "type": "color" } },
      "components": { "card": { "value": "#ffffff", "type": "color", "description": 5 }, "bag": { "r": 1 } },
      "pins": { "surface": { "value": "{card}", "alpha": "half" }, "veil": { "value": "{card}", "alpha": 50 }, "odd": { "value": "1px", "type": 5 } }
    }`);
    const { tokens, issues } = derive(loaded);
    expect(issues).toEqual([
      { kind: 'invalid', path: 'components.card', message: 'description must be a string' },
      { kind: 'invalid', path: 'components.bag', message: 'value must be a string, a number, or a list of those' },
      { kind: 'invalid', path: 'pins.surface', message: 'alpha must be a number from 0 to 1' },
      { kind: 'invalid', path: 'pins.veil', message: 'alpha must be a number from 0 to 1' },
      { kind: 'invalid', path: 'pins.odd', message: 'type must be a string' },
    ]);
    expect(Object.keys(tokens)).toEqual(['surface']);
    expect(tokens.surface.value).toBe('#000000');
  });

  it('reports a semantic alpha outside 0 to 1', () => {
    const { issues } = derive({ name: 'x', pins: { a: { value: '#000000', type: 'color' } }, semantics: { veil: { ref: 'a', alpha: 50 } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.veil', message: 'alpha must be a number from 0 to 1' }]);
  });

  it('resolves a seed inside a component or pin list, as in a semantic value', () => {
    const { tokens, issues } = derive({
      name: 'x',
      seeds: { font: 'Inter' },
      components: { 'font-ui': { value: ['{seeds.font}', 'sans-serif'], type: 'fontFamily' } },
      pins: { 'font-mono': { value: ['{seeds.font}', 'monospace'], type: 'fontFamily' }, 'font-bad': ['{seeds.nope}'] },
    });
    expect(tokens['font-ui'].value).toEqual(['Inter', 'sans-serif']);
    expect(tokens['font-mono'].value).toEqual(['Inter', 'monospace']);
    expect(tokens).not.toHaveProperty('font-bad');
    expect(issues).toEqual([{ kind: 'invalid', path: 'pins.font-bad.0', message: 'unknown seed "nope"' }]);
  });

  it('reports a categorical anchor whose name is no step, and still derives the ramp', () => {
    const anchors = [{ name: 'brand', hue: 30, lightness: 0.7 }];
    const { tokens, issues } = derive({ name: 'x', ramps: { sw: { kind: 'categorical', steps: ['a', 'b'], anchors } } });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'ramps.sw.anchors.0.name', message: 'no step "brand" on this ramp; it fills a step no anchor names' });
    expect(Object.keys(tokens)).toEqual(['sw-a', 'sw-b']);
  });

  it('reports a second anchor naming a missing step as naming no step, not as already filled', () => {
    const anchors = [{ name: 'brand', hue: 30, lightness: 0.7 }, { name: 'brand', hue: 200, lightness: 0.7 }];
    const { issues } = derive({ name: 'x', ramps: { sw: { kind: 'categorical', steps: ['a', 'b'], anchors } } });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'ramps.sw.anchors.1.name', message: 'no step "brand" on this ramp; it fills a step no anchor names' });
  });

  it('reports a categorical ramp with more anchors than steps', () => {
    const anchors = [30, 150, 270, 30].map((hue, i) => ({ name: 'abcd'[i], hue, lightness: 0.7 }));
    const { tokens, issues } = derive({ name: 'x', ramps: { sw: { kind: 'categorical', steps: ['a', 'b', 'c'], anchors } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'ramps.sw.anchors', message: '4 anchors for 3 steps; the ones past the last step are left out' }]);
    expect(Object.keys(tokens)).toEqual(['sw-a', 'sw-b', 'sw-c']);
  });

  it('reports a lightness ramp whose lightness or curve lies outside 0 to 1', () => {
    const { issues } = derive({ name: 'x', ramps: { gray: { ...GRAY, lightness: [0.98, 1.3], curve: 4 } } });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.gray.lightness.1', message: 'expected a number from 0 to 1' },
      { kind: 'invalid', path: 'ramps.gray.curve', message: 'expected a number from 0 to 1' },
    ]);
  });

  it('reads a short or eight-digit hex as a ramp anchor or surface gate', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: {
        gray: { ...GRAY, anchor: { '50': '#FFF', '900': '#000000ff' } },
        sw: { kind: 'categorical', steps: ['a', 'b'], gates: { surface: '#fff' } },
      },
    });
    expect(issues.filter((i) => i.kind === 'invalid')).toEqual([]);
    expect([tokens['gray-50'].value, tokens['gray-900'].value]).toEqual(['#ffffff', '#000000']);
  });

  it('refuses a translucent hex as a ramp anchor', () => {
    const { issues } = derive({ name: 'x', ramps: { gray: { ...GRAY, anchor: { '50': '#ffffff80' } } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'ramps.gray.anchor.50', message: 'expected an opaque hex color' }]);
  });

  it('reports a lightness ramp loaded without lightness instead of crashing', () => {
    const loaded: ThemeDefinition = JSON.parse('{ "name": "x", "ramps": { "accent": { "kind": "lightness", "steps": ["base"] } } }');
    expect(derive(loaded).issues).toEqual([{ kind: 'invalid', path: 'ramps.accent.lightness', message: 'expected two numbers' }]);
  });

  it('reports a name two entries both produce, keeping the first', () => {
    const { tokens, provenance, issues } = derive({ name: 'x', ramps: { gray: GRAY }, semantics: { 'gray-50': { value: '#fff', type: 'color' } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.gray-50', message: '"gray-50" is already produced by ramps.gray' }]);
    expect(provenance['gray-50'].layer).toBe('ramps');
    expect(tokens['gray-50'].value).not.toBe('#fff');
  });

  it('reports a token name containing a dot and produces nothing under it', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: { 'g.r': GRAY },
      scales: { space: { steps: ['a.b'], base: 4, step: 4 } },
      semantics: { 's.x': { value: '#ffffff', type: 'color' } },
      components: { 'c.x': { value: '1px', type: 'dimension' } },
      pins: { 'p.x': { value: '2px', type: 'dimension' } },
    });
    expect(Object.keys(tokens).filter((n) => n.includes('.'))).toEqual([]);
    const paths = issues.filter((i) => i.kind === 'invalid').map((i) => (i as { path: string }).path);
    expect(paths).toEqual(expect.arrayContaining(['ramps.g.r', 'scales.space.steps', 'semantics.s.x', 'components.c.x', 'pins.p.x']));
  });

  it('reports a token name with a character a CSS variable or the generated module cannot carry', () => {
    const { tokens, issues } = derive({ name: 'x', pins: { "a'b": { value: '2px', type: 'dimension' } } });
    expect(issues).toEqual([
      { kind: 'invalid', path: "pins.a'b", message: `"a'b" cannot name a token: use letters, digits, "-" and "_"` },
    ]);
    expect(tokens).toEqual({});
  });

  it('reports a token named __proto__, which it dropped unreported (found by forge saveTokens.pbt)', () => {
    const { tokens, issues } = derive({ name: 'x', components: JSON.parse('{"__proto__": "1px", "a": "2px"}') as Record<string, string> });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'components.__proto__', message: '"__proto__" cannot name a token' });
    expect(Object.keys(tokens)).toEqual(['a']);
  });

  it('reports a step name with a character a token name cannot carry', () => {
    const { tokens, issues } = derive({ name: 'x', ramps: { gray: { ...GRAY, steps: ['x y', '900'] } } });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.gray.steps', message: `"x y" cannot name a token: use letters, digits, "-" and "_"` },
    ]);
    expect(tokens).toEqual({});
  });

  it('reports a seed missing its axis value once, not again where it is read', () => {
    const { issues } = derive(
      { name: 'x', axes: T.axes, seeds: { unit: { by: 'mode', dark: 4 } }, scales: { space: { steps: ['sm'], base: '{seeds.unit}', step: 4 } } },
      { mode: 'light' },
    );
    expect(issues).toEqual([{ kind: 'missing-axis-value', path: 'seeds.unit', axis: 'mode', value: 'light' }]);
  });

  it('fails a step list missing one seed under the names its other seeds give, so a reference to one is no dangling ref', () => {
    const seeds = { first: '100', next: { by: 'mode', dark: '200' } };
    const steps = ['{seeds.first}', '{seeds.next}'];
    const missing = { kind: 'missing-axis-value', path: 'seeds.next', axis: 'mode', value: 'light' };
    const ramp = derive(
      { name: 'x', axes: T.axes, seeds, ramps: { ramp: { kind: 'lightness', steps, lightness: [0.9, 0.2] } }, semantics: { s: { ref: 'ramp-100' } } },
      { mode: 'light' },
    );
    expect(ramp.issues).toEqual([missing]);
    const scale = derive(
      { name: 'x', axes: T.axes, seeds, scales: { space: { steps, base: 4, step: 4 } }, semantics: { s: { ref: 'space-100' } } },
      { mode: 'light' },
    );
    expect(scale.issues).toEqual([missing]);
  });

  it('reports a seed nothing declares', () => {
    const { issues } = derive({ name: 'x', scales: { space: { steps: ['sm'], base: '{seeds.unit}', step: 4 } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'scales.space.base', message: 'unknown seed "unit"' }]);
  });

  it('resolves a whole-value seed reference in a pin or a component, per selection', () => {
    const def: ThemeDefinition = {
      name: 'x',
      axes: T.axes,
      seeds: { brand: '#112233', bg: { by: 'mode', dark: '#000000', light: '#ffffff' } },
      components: { chip: { value: '{seeds.brand}', type: 'color' } },
      pins: { brand: '{seeds.brand}', ground: { value: '{seeds.bg}', type: 'color' } },
    };
    const dark = derive(def);
    expect(dark.issues).toEqual([{ kind: 'untyped-pin', token: 'brand' }]);
    expect(dark.tokens.brand.value).toBe('#112233');
    expect(dark.tokens.chip.value).toBe('#112233');
    expect(derive(def, { mode: 'light' }).tokens.ground.value).toBe('#ffffff');
  });

  it('measures contrast against a pin that names a seed', () => {
    const { tokens, issues } = derive({
      name: 'x',
      seeds: { bg: '#000000' },
      ramps: { gray: GRAY },
      semantics: { fg: { ramp: 'gray', contrast: { min: 4.5, against: ['ground'] } } },
      pins: { ground: { value: '{seeds.bg}', type: 'color' } },
    });
    expect(issues).toEqual([]);
    expect(tokens.fg.value).toBe('{gray-50}');
  });

  it('reports a seed nothing declares in a pin', () => {
    const { tokens, issues } = derive({ name: 'x', pins: { brand: { value: '{seeds.nope}', type: 'color' } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'pins.brand', message: 'unknown seed "nope"' }]);
    expect(tokens.brand).toBeUndefined();
  });

  it('reports a categorical ramp whose gates cannot be met', () => {
    const steps = Array.from({ length: 12 }, (_, i) => `c${i}`);
    const { issues } = derive({
      name: 'x',
      ramps: { swatch: { kind: 'categorical', steps, gates: { hueFloor: (40 * 12) / 360, minDistance: 0, minSurfaceDistance: 0 } } },
    });
    expect(issues).toContainEqual({ kind: 'infeasible-ramp', ramp: 'swatch' });
  });

  it('reads chroma.lightBias, so an anchored ramp keeps chroma at both ends', () => {
    const ramp = (chroma?: LightnessRampDef['chroma']) => ({
      name: 't',
      ramps: { accent: { kind: 'lightness' as const, steps: ['soft', 'base', 'strong'], lightness: [0.72, 0.34] as [number, number], anchor: { base: '#0b6e8a' }, ...(chroma ? { chroma } : {}) } },
    });
    const C = (def: ReturnType<typeof ramp>, step: string) => toLch(String(derive(def).tokens[`accent-${step}`].value)).C;
    expect(C(ramp(), 'soft')).toBeLessThan(0.005);
    const biased = ramp({ peak: 0, lightBias: 1, darkBias: 1 });
    expect(C(biased, 'soft')).toBeGreaterThan(0.02);
    expect(C(biased, 'strong')).toBeGreaterThan(0.02);
  });

  it('reports a negative peak or bias as invalid and drops the ramp', () => {
    const { tokens, issues } = derive({
      name: 'x',
      ramps: { gray: { ...GRAY, chroma: { peak: -0.1, lightBias: -3, darkBias: -0.5 } } },
    });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.gray.chroma.peak', message: 'expected a number ≥ 0' },
      { kind: 'invalid', path: 'ramps.gray.chroma.lightBias', message: 'expected a number ≥ 0' },
      { kind: 'invalid', path: 'ramps.gray.chroma.darkBias', message: 'expected a number ≥ 0' },
    ]);
    expect(tokens['gray-50']).toBeUndefined();
  });
});

it("generates a child's own gray over weasel's pinned one", () => {
  const themes = resolve(dirname(fileURLToPath(import.meta.url)), '../../../themes');
  const weasel = JSON.parse(readFileSync(resolve(themes, 'weasel.json'), 'utf8')) as ThemeDefinition;
  const child: ThemeDefinition = { name: 'c', extends: 'weasel', ramps: { gray: weasel.ramps!.gray } };
  const result = derive(child, { mode: 'dark' }, (n) => (n === 'weasel' ? weasel : undefined));
  expect(result.tokens['gray-800'].value).toBe('#1a1c21');
  expect(result.provenance['gray-800'].pinned).toBe(false);
  expect(result.tokens['accent-base'].value).toBe(derive(weasel, { mode: 'dark' }).tokens['accent-base'].value);
});

it("does not throw where a child's by-axis ramp omits a step weasel pins", () => {
  const themes = resolve(dirname(fileURLToPath(import.meta.url)), '../../../themes');
  const weasel = JSON.parse(readFileSync(resolve(themes, 'weasel.json'), 'utf8')) as ThemeDefinition;
  const gray = weasel.ramps!.gray as LightnessRampDef;
  const steps = (gray.steps as string[]).filter((s) => s !== '900');
  const child = { name: 'c', extends: 'weasel', ramps: { gray: { by: 'mode', dark: { ...gray, steps }, light: gray } } } as unknown as ThemeDefinition;
  const result = derive(child, { mode: 'dark' }, (n) => (n === 'weasel' ? weasel : undefined));
  expect(result.tokens['gray-900'].value).toBe(derive(weasel, { mode: 'dark' }).tokens['gray-900'].value);
});

it("takes the parent's value where a child's by-axis pin leaves a selection out", () => {
  const themes = resolve(dirname(fileURLToPath(import.meta.url)), '../../../themes');
  const weasel = JSON.parse(readFileSync(resolve(themes, 'weasel.json'), 'utf8')) as ThemeDefinition;
  const lookup = (n: string) => (n === 'weasel' ? weasel : undefined);
  // `accent` is a pin in weasel and `surface` a semantic: both kinds of parent value have to survive.
  const child = {
    name: 'c',
    extends: 'weasel',
    pins: {
      accent: { by: 'mode', dark: { value: '#b08adb', type: 'color' } },
      surface: { by: 'mode', dark: { value: '#0a0a14', type: 'color' } },
    },
  } as unknown as ThemeDefinition;
  const dark = derive(child, { mode: 'dark' }, lookup);
  const light = derive(child, { mode: 'light' }, lookup);
  const parent = derive(weasel, { mode: 'light' });
  expect(dark.tokens.accent.value).toBe('#b08adb');
  expect(light.tokens.accent.value).toBe(parent.tokens.accent.value);
  expect(light.tokens.surface.value).toBe(parent.tokens.surface.value);
  expect(light.issues).toEqual([]);
});

describe('a group-qualified reference', () => {
  it('names the token after its group, as resolving reads it', () => {
    const { tokens, issues } = derive({
      name: 'b',
      ramps: { brand: { kind: 'lightness', steps: ['100', '500'], lightness: [0.9, 0.4] } },
      components: { c: '{color.brand-500}' },
      pins: { p: { value: '{color.brand-100}', type: 'color' } },
    });
    expect(issues).toEqual([]);
    expect(tokens.c.type).toBe('color');
    expect(tokens.p.value).toBe('{color.brand-100}');
  });
});

describe('a seed in a semantic value rule', () => {
  const S: ThemeDefinition = { name: 's', seeds: { brand: '#ff0000' } };

  it('resolves to the seed, as it does in a component', () => {
    const { tokens, issues } = derive({ ...S, semantics: { s: { value: '{seeds.brand}', type: 'color' } }, components: { c: { value: '{seeds.brand}', type: 'color' } } });
    expect(issues).toEqual([]);
    expect(tokens.s.value).toBe('#ff0000');
    expect(tokens.c.value).toBe('#ff0000');
  });

  it('is reported when the seed is not declared', () => {
    const { tokens, issues } = derive({ ...S, semantics: { s: { value: '{seeds.nope}', type: 'color' } } });
    expect(tokens.s).toBeUndefined();
    expect(issues).toEqual([{ kind: 'invalid', path: 'semantics.s.value', message: 'unknown seed "nope"' }]);
  });
});

describe('a lightness ramp anchor', () => {
  it('is reported when it names a step the ramp does not declare', () => {
    const { issues } = derive({ name: 'a', ramps: { r: { kind: 'lightness', steps: ['100', '500', '900'], lightness: [0.9, 0.2], anchor: { '600': '#3366ff' } } } });
    expect(issues).toEqual([{ kind: 'invalid', path: 'ramps.r.anchor.600', message: 'no step "600" on this ramp' }]);
  });
});

describe('a categorical ramp anchor', () => {
  it('is reported with a negative chroma or a lightness outside 0 to 1', () => {
    const anchors = [{ name: 'a', hue: 30, lightness: 0.6, chroma: -0.1 }, { name: 'b', hue: 200, lightness: 1.4 }];
    const { issues } = derive({ name: 'c', ramps: { r: { kind: 'categorical', steps: ['1', '2', '3'], anchors } } });
    expect(issues).toEqual([
      { kind: 'invalid', path: 'ramps.r.anchors.0.chroma', message: 'expected a number ≥ 0' },
      { kind: 'invalid', path: 'ramps.r.anchors.1.lightness', message: 'expected a number from 0 to 1' },
    ]);
  });

  it('sorts by its hue on the circle, however the hue is written', () => {
    const ramp = (hue: number) => derive({ name: 'c', ramps: { r: { kind: 'categorical', steps: ['1', '2', '3', '4'], gates: { order: 'hue' }, anchors: [{ name: 'a', hue, lightness: 0.7 }] } } }).tokens;
    expect(ramp(390)).toEqual(ramp(30));
    expect(ramp(-330)).toEqual(ramp(30));
  });
});

describe('a child entry of a name the parent gives in another layer', () => {
  const ramp = { kind: 'lightness', steps: ['400', '500'], lightness: [0.8, 0.4] } as const;
  const parent: ThemeDefinition = {
    name: 'p',
    ramps: { blue: ramp },
    scales: { space: { steps: ['1', '2'], base: 4, step: 4 } },
    semantics: { tb: { ref: 'blue-400' }, 'gold-1': { value: '#000000', type: 'color' } },
    components: { pad: { value: '9px', type: 'dimension' } },
  };
  const child: ThemeDefinition = {
    name: 'c',
    extends: 'p',
    semantics: { 'blue-500': { value: '#ff0000', type: 'color' }, pad: { value: '1px', type: 'dimension' } },
    components: { tb: { value: '#00ff00', type: 'color' } },
    ramps: { space: { kind: 'lightness', steps: ['2'], lightness: [0.5, 0.5] }, gold: { kind: 'lightness', steps: ['1'], lightness: [0.5, 0.5] } },
  };
  const all: Record<string, ThemeDefinition> = { p: parent, c: child };
  const { tokens, issues, provenance } = derive(child, {}, (n) => all[n]);

  it('takes the child entry and drops the parent one, reporting nothing', () => {
    expect(issues).toEqual([]);
    expect(tokens['blue-500'].value).toBe('#ff0000');
    expect(tokens['blue-400'].type).toBe('color');
    expect(tokens.tb.value).toBe('#00ff00');
    expect(tokens.pad.value).toBe('1px');
    expect(provenance['space-2'].layer).toBe('ramps');
    expect(provenance['gold-1'].layer).toBe('ramps');
    expect(tokens['space-1'].type).toBe('dimension');
  });
});

