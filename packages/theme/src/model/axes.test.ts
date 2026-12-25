import { describe, expect, it } from 'vitest';
import { axisScheme, derivableAxisChoices, enumerateAxisChoices, fullAxisChoice, isByAxis, pick, axisChoiceKey, type AxisDefs } from './axes';
import { overrideKey } from './dtcg/axesExtension';
import type { LightnessRampDef, ThemeDefinition } from './definition';

const AXES: AxisDefs = {
  mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } },
  density: { default: 'comfortable', values: { comfortable: {}, compact: {} } },
};

describe('axes', () => {
  it('fills missing and unknown axis values with defaults', () => {
    expect(fullAxisChoice(AXES, { mode: 'light', density: 'nope' })).toEqual({ mode: 'light', density: 'comfortable' });
  });

  it('reads an axis value named like an Object.prototype member as unknown', () => {
    expect(fullAxisChoice(AXES, { mode: 'toString', density: 'constructor' })).toEqual({ mode: 'dark', density: 'comfortable' });
    expect(pick({ by: 'mode', dark: 1, light: 2 }, { mode: 'toString' })).toEqual({ ok: false, axis: 'mode', value: 'toString' });
  });

  it('reads a selection that leaves out an axis named constructor as holding no value for it', () => {
    expect(pick({ by: 'constructor', a: 1 }, {})).toEqual({ ok: false, axis: 'constructor', value: '' });
    const axes: AxisDefs = { constructor: { default: 'a', values: { a: {}, b: {} } }, ...AXES };
    expect(overrideKey(axes, { density: 'compact' })).toBe('density=compact');
  });

  it('enumerates the cross product in declaration order', () => {
    expect(enumerateAxisChoices(AXES).map((s) => axisChoiceKey(AXES, s))).toEqual([
      'mode=dark,density=comfortable',
      'mode=dark,density=compact',
      'mode=light,density=comfortable',
      'mode=light,density=compact',
    ]);
  });

  it('recognizes a by object and nothing else', () => {
    expect(isByAxis({ by: 'mode', dark: 1, light: 2 })).toBe(true);
    expect(isByAxis({ value: '#fff', type: 'color' })).toBe(false);
    expect(isByAxis(['a'])).toBe(false);
  });

  it('picks through nested by objects', () => {
    const v = { by: 'mode', dark: { by: 'density', comfortable: 4, compact: 3 }, light: 5 };
    expect(pick(v, fullAxisChoice(AXES, { density: 'compact' }))).toEqual({ ok: true, value: 3 });
    expect(pick(v, fullAxisChoice(AXES, { mode: 'light' }))).toEqual({ ok: true, value: 5 });
  });

  it('reports a missing value instead of throwing', () => {
    expect(pick({ by: 'mode', dark: 1 }, fullAxisChoice(AXES, { mode: 'light' }))).toEqual({
      ok: false, axis: 'mode', value: 'light',
    });
  });

  it('accepts a by nested inside a by in a typed ramp literal', () => {
    const ramp: LightnessRampDef = {
      kind: 'lightness',
      steps: ['50', '100'],
      lightness: [0.9, 0.2],
      chroma: { peak: { by: 'mode', dark: { by: 'density', comfortable: 0.01, compact: 0.02 }, light: 0.03 } },
    };
    expect(pick(ramp.chroma!.peak, fullAxisChoice(AXES, { mode: 'dark', density: 'compact' }))).toEqual({
      ok: true, value: 0.02,
    });
  });

  it('accepts a by nested inside a by in a typed theme definition', () => {
    const def: ThemeDefinition = {
      name: 'test',
      semantics: {
        fg: {
          by: 'mode',
          dark: {
            by: 'density',
            comfortable: { ramp: 'gray', step: '900' },
            compact: { ramp: 'gray', step: '800' },
          },
          light: { ramp: 'gray', step: '100' },
        },
      },
    };
    expect(pick(def.semantics!.fg, fullAxisChoice(AXES, { mode: 'dark', density: 'compact' }))).toEqual({
      ok: true, value: { ramp: 'gray', step: '800' },
    });
  });
});

describe('derivableAxisChoices', () => {
  it('holds an axis with no values at its default, as derive settles it, and leaves out one with no default', () => {
    const axes = {
      mode: { default: 'dark', values: {} },
      density: { default: 'regular', values: { regular: {}, compact: {} } },
      broken: { values: {} },
    } as unknown as AxisDefs;
    expect(enumerateAxisChoices(axes)).toEqual([]);
    expect(derivableAxisChoices(axes)).toEqual([
      { mode: 'dark', density: 'regular' },
      { mode: 'dark', density: 'compact' },
    ]);
    expect(derivableAxisChoices({})).toEqual([{}]);
  });
});

describe('axisScheme on axes loaded malformed', () => {
  it('answers no scheme when the default names none of the values', () => {
    const axes = { density: { default: 'cozy', values: { compact: { scheme: 'dark' } } } } as AxisDefs;
    expect(axisScheme(axes, 'density', 'cozy')).toBeUndefined();
    expect(axisScheme(axes, 'density', 'roomy')).toBeUndefined();
  });

  it('answers no scheme for an axis with no values', () => {
    const axes = { density: { default: 'x' } } as unknown as AxisDefs;
    expect(axisScheme(axes, 'density', 'x')).toBeUndefined();
  });
});

describe('selection keys of values holding "," or "="', () => {
  const axes: AxisDefs = {
    a: { default: 'x', values: { x: {}, 'x,b=y': {} } },
    b: { default: 'z', values: { z: {}, 'y,b=z': {} } },
  };
  const one = { a: 'x', b: 'y,b=z' };
  const other = { a: 'x,b=y', b: 'z' };

  it('give distinct selections distinct keys', () => {
    expect(axisChoiceKey(axes, one)).not.toBe(axisChoiceKey(axes, other));
    expect(overrideKey(axes, one)).not.toBe(overrideKey(axes, other));
  });

  it('leave a plain value as written', () => {
    expect(axisChoiceKey(AXES, { density: 'compact' })).toBe('mode=dark,density=compact');
  });
});
