import { describe, expect, it } from 'vitest';
import { pick, type AxisDefs } from '../../model/axes';
import type { ThemeDefinition } from '../../model/definition';
import { tokenAt } from '../../model/chainTokens';
import { bake, bakeChain } from '../bake';
import { derive } from './derive';

const P: ThemeDefinition = {
  name: 'p',
  axes: {
    mode: { default: 'dark', values: { dark: {}, light: {} } },
    density: { default: 'comfortable', values: { comfortable: {}, compact: {} } },
  },
  ramps: { gray: { kind: 'lightness', steps: ['50', '800'], lightness: [0.97, 0.2] } },
  semantics: {
    surface: { ramp: 'gray', step: { by: 'mode', dark: '800', light: '50' } },
    line: { ref: 'surface', alpha: 0.2, type: 'color' },
    gap: { by: 'mode', dark: { by: 'density', comfortable: { value: '4px', type: 'dimension' }, compact: { value: '3px', type: 'dimension' } }, light: { value: '4px', type: 'dimension' } },
    glow: { by: 'mode', dark: { value: '#ffffff', type: 'color' } },
  },
  pins: { 'gray-800': '#181a1e' },
};
const defs: Record<string, ThemeDefinition> = { p: P };

describe('bake', () => {
  const baked = bake(P);

  it('keeps references and splits only what varies', () => {
    expect(baked.tokens.surface).toEqual({
      by: 'mode',
      dark: { type: 'color', value: '{gray-800}' },
      light: { type: 'color', value: '{gray-50}' },
    });
    expect(baked.tokens.line).toEqual({ type: 'color', value: '{surface}', alpha: 0.2 });
    expect(baked.tokens['gray-800']).toEqual({ type: 'color', value: '#181a1e' });
  });

  it("keeps a pin's scope, as defineTheme does", () => {
    const scoped = bake({ ...P, pins: { 'gray-800': { value: '#181a1e', scope: ['density'] } } });
    expect(scoped.tokens['gray-800']).toEqual({ type: 'color', value: '#181a1e', scope: ['density'] });
  });

  it('nests a two-axis token in axis declaration order', () => {
    expect(baked.tokens.gap).toEqual({
      by: 'mode',
      dark: { by: 'density', comfortable: { type: 'dimension', value: '4px' }, compact: { type: 'dimension', value: '3px' } },
      light: { by: 'density', comfortable: { type: 'dimension', value: '4px' }, compact: { type: 'dimension', value: '4px' } },
    });
  });

  it('leaves out a branch the definition never produced', () => {
    expect(baked.tokens.glow).toEqual({ by: 'mode', dark: { type: 'color', value: '#ffffff' } });
  });

  it('leaves out a nested branch with nothing under it', () => {
    const dim = (value: string) => ({ value, type: 'dimension' });
    const sparse: ThemeDefinition = {
      ...P,
      semantics: { gap: { by: 'mode', dark: { by: 'density', comfortable: dim('4px'), compact: dim('3px') } } },
    };
    expect(bake(sparse).tokens.gap).toEqual({
      by: 'mode',
      dark: { by: 'density', comfortable: { type: 'dimension', value: '4px' }, compact: { type: 'dimension', value: '3px' } },
    });
  });

  it('orders tokens by layer, then definition order, even where the default selection lacks one', () => {
    const halo: ThemeDefinition = {
      ...P,
      semantics: { surface: P.semantics!.surface, halo: { by: 'mode', light: { value: '#000000', type: 'color' } }, line: P.semantics!.line },
    };
    expect(Object.keys(bake(halo).tokens)).toEqual(['gray-50', 'gray-800', 'surface', 'halo', 'line']);
  });

  it('orders tokens by definition order when neighbors exist only at different selections', () => {
    const dim = (value: string) => ({ value, type: 'dimension' });
    const split: ThemeDefinition = {
      name: 's',
      axes: P.axes,
      semantics: { a: dim('1px'), b: { by: 'mode', dark: dim('1px') }, x: { by: 'mode', light: dim('1px') }, c: dim('1px') },
    };
    expect(Object.keys(bake(split).tokens)).toEqual(['a', 'b', 'x', 'c']);
  });

  it('orders ramp steps across every branch of by-varying steps', () => {
    const steps = { by: 'mode', dark: ['50', '800'], light: ['50', '900'] };
    const varied: ThemeDefinition = { name: 'v', axes: P.axes, ramps: { gray: { ...P.ramps!.gray, steps } } };
    expect(Object.keys(bake(varied).tokens)).toEqual(['gray-50', 'gray-800', 'gray-900']);
  });

  it('records the step names a seed gives, not the seed', () => {
    const seeded: ThemeDefinition = { name: 'v', axes: P.axes, seeds: { s: '500' }, ramps: { gray: { ...P.ramps!.gray, steps: ['{seeds.s}', '800'] } } };
    expect(bake(seeded).ramps).toEqual({ gray: ['500', '800'] });
  });

  it('serializes to JSON and back unchanged', () => {
    expect(JSON.parse(JSON.stringify(baked))).toEqual(baked);
  });

  it('keeps only what a child changes', () => {
    const child = bake({ name: 'c', extends: 'p', pins: { 'gray-800': '#222222' } }, (n) => defs[n]);
    expect(child).toMatchObject({ name: 'c', extends: 'p' });
    expect(Object.keys(child.tokens)).toEqual(['gray-800']);
    expect(child.axes).toEqual(P.axes);
  });

  describe('a child that adds an axis value', () => {
    const dim = (value: string) => ({ value, type: 'dimension' });
    const twoModes: AxisDefs = { mode: { default: 'dark', values: { dark: {}, light: {} } } };
    const threeModes: AxisDefs = { mode: { default: 'dark', values: { dark: {}, light: {}, hc: {} } } };
    const parent: ThemeDefinition = { name: 'p1', axes: twoModes, semantics: { gap: { by: 'mode', dark: dim('4'), light: dim('5') } } };
    const lookup = (n: string) => ({ p1: parent })[n];

    const withHc = (hc: string): ThemeDefinition => ({
      name: 'c2',
      extends: 'p1',
      axes: threeModes,
      semantics: { gap: { by: 'mode', dark: dim('4'), light: dim('5'), hc: dim(hc) } },
    });

    it('keeps a token whose value at the new axis value differs from the parent default', () => {
      expect(pick(bake(withHc('6'), lookup).tokens.gap, { mode: 'hc' })).toEqual({ ok: true, value: { type: 'dimension', value: '6' } });
    });

    it('drops a token that equals the parent default at the new value, which the parent supplies there', () => {
      const chain = bakeChain(withHc('4'), lookup);
      expect(chain[1].tokens).toEqual({});
      expect(tokenAt(chain, 'gap', { mode: 'hc' })).toEqual({ type: 'dimension', value: '4' });
    });

    it('bakes to no tokens when it overrides nothing, leaving the new value to fall through', () => {
      expect(bake({ name: 'c3', extends: 'p1', axes: threeModes }, lookup).tokens).toEqual({});
    });

    it('derives an inherited by-mode entry at the parent default where the child adds a value, as the runtime reads it', () => {
      const got = derive({ name: 'c3', extends: 'p1', axes: threeModes }, { mode: 'hc' }, lookup);
      expect(got.issues).toEqual([]);
      expect(got.tokens.gap).toMatchObject({ value: '4' });
    });

    it("runs a child's own rule over an inherited by-mode color at the parent default there", () => {
      const colors: ThemeDefinition = {
        name: 'p2',
        axes: twoModes,
        ramps: { gray: { kind: 'lightness', steps: ['50', '900'], lightness: [0.97, 0.16] } },
        semantics: { surface: { ramp: 'gray', step: { by: 'mode', dark: '900', light: '50' } } },
      };
      const child: ThemeDefinition = { name: 'c4', extends: 'p2', axes: threeModes, semantics: { ink: { ramp: 'gray', contrast: { min: 4.5, against: ['surface'] } } } };
      const got = derive(child, { mode: 'hc' }, () => colors);
      expect(got.issues).toEqual([]);
      expect(got.tokens.ink.value).toBe('{gray-50}');
      expect(pick(bake(child, () => colors).tokens.ink, { mode: 'hc' })).toMatchObject({ ok: true, value: { value: '{gray-50}' } });
    });
  });

  it("lists an inherited ramp whose steps the child's seeds change, and no inherited ramp they leave alone", () => {
    const parent: ThemeDefinition = {
      name: 'sp',
      seeds: { a: '100', b: '900' },
      ramps: {
        gray: { kind: 'lightness', steps: ['{seeds.a}', '{seeds.b}'], lightness: [0.9, 0.2] },
        blue: { kind: 'lightness', steps: ['1', '2'], lightness: [0.9, 0.2] },
      },
    };
    const child = bake({ name: 'sc', extends: 'sp', seeds: { a: '050', b: '950' } }, (n) => ({ sp: parent })[n]);
    expect(child.ramps).toEqual({ gray: ['050', '950'] });
  });

  it('lists no ramp whose name derive drops as unsafe', () => {
    const def: ThemeDefinition = { name: 'u', ramps: { 'a.b': { kind: 'lightness', steps: ['500'], lightness: [0.9, 0.2] }, ok: { kind: 'lightness', steps: ['500'], lightness: [0.9, 0.2] } } };
    expect(bake(def).ramps).toEqual({ ok: ['500'] });
  });
});
