import { describe, expectTypeOf, it } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import type { PrefAtPath, PrefFieldsOf, PrefGroupAt, PrefGroupPath, PrefPath, PrefValueAt, PrefValueOf, PrefValuesOf, PrefValueBase } from './index';
import type { PrefUnion, PrefGroup } from './index';
import { pref } from './index';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'test-registry': PrefValueBase<'test-registry', string> }
}

const _schema = {
  name: 'Test',
  children: {
    loose: { kind: 'boolean', name: 'Loose', description: '', default: true },
    view: {
      name: 'View',
      children: {
        density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288 },
        grid: {
          name: 'Grid',
          children: {
            color: { kind: 'color', name: 'Color', description: '', default: '#ccc' },
          },
        },
      },
    },
    fill: {
      kind: 'enum',
      name: 'Fill',
      description: '',
      default: 'nonzero',
      options: [
        { value: 'nonzero', label: 'Nonzero' },
        { value: 'evenodd', label: 'Even-odd' },
      ],
    },
    clear: {
      kind: 'enum',
      name: 'Clear',
      description: '',
      default: undefined,
      clearable: true,
      options: [{ value: 'a', label: 'A' }],
    },
    paint: { kind: 'paint', name: 'Paint', description: '', default: { color: '#000' } },
    box: {
      kind: 'object',
      name: 'Box',
      description: '',
      default: {},
      children: { w: { kind: 'number', name: 'W', description: '', default: 0 } },
    },
    custom: { kind: 'test-registry', name: 'Custom', description: '', default: 'select' },
    phases: {
      kind: 'list',
      name: 'Phases',
      description: '',
      default: [],
      item: { kind: 'number', name: 'Phase', description: '', default: 0 },
    },
    grid2: {
      kind: 'list',
      name: 'Rows',
      description: '',
      default: [],
      item: { kind: 'list', name: 'Row', description: '', default: [], item: { kind: 'string', name: 'Cell', description: '', default: '' } },
    },
    limits: {
      kind: 'map',
      name: 'Limits',
      description: '',
      default: {},
      item: { kind: 'number', name: 'Limit', description: '', default: 0 },
    },
    ramp: {
      kind: 'union',
      name: 'Ramp',
      description: '',
      tag: 'type' as const,
      default: { type: 'linear', angle: 90 },
      variants: {
        linear: {
          kind: 'object', name: 'Linear', description: '', default: {},
          children: { angle: { kind: 'number', name: 'Angle', description: '', default: 90 } },
        },
        radial: {
          kind: 'object', name: 'Radial', description: '', default: {},
          children: {
            radius: { kind: 'number', name: 'Radius', description: '', default: 1 },
            look: { name: 'Look', members: { soft: { kind: 'boolean', name: 'Soft', description: '', default: false } } },
          },
        },
      },
    },
    wipe: { kind: 'action', name: 'Wipe', description: '', default: undefined, run: () => {} },
  },
} satisfies PrefGroup;
type Schema = typeof _schema;

describe('PrefPath', () => {
  it('names every leaf by its dotted path, group keys included', () => {
    expectTypeOf<PrefPath<Schema>>().toEqualTypeOf<
      'loose' | 'view.density' | 'view.grid.color' | 'fill' | 'clear' | 'paint' | 'box' | 'custom' | 'phases' | 'grid2' | 'limits' | 'ramp'
    >();
  });

  it('degrades to string on a schema widened to PrefGroup', () => {
    expectTypeOf<PrefPath<PrefGroup>>().toEqualTypeOf<string>();
  });

  it('keeps the prefix on a nested group widened to PrefGroup', () => {
    type Partly = {
      name: 'r';
      children: { tools: PrefGroup; a: { kind: 'boolean'; name: 'A'; description: ''; default: true } };
    };
    expectTypeOf<PrefPath<Partly>>().toEqualTypeOf<'a' | `tools.${string}`>();
  });

  it('includes an object leaf but not its fields', () => {
    expectTypeOf<Extract<PrefPath<Schema>, 'box' | 'box.w'>>().toEqualTypeOf<'box'>();
  });
});

describe('numeric keys', () => {
  const _levels = pref.group('Levels', {
    1: pref.number('Level 1', 5),
    2: pref.group('Level 2', { 3: pref.boolean('Deep', true) }),
  });
  type Levels = typeof _levels;

  it('names a numeric key by the string it is at run time', () => {
    expectTypeOf<PrefPath<Levels>>().toEqualTypeOf<'1' | '2.3'>();
    expectTypeOf<PrefGroupPath<Levels>>().toEqualTypeOf<'2'>();
  });

  it('finds the leaf and the group a numeric segment names', () => {
    expectTypeOf<PrefValueAt<Levels, '1'>>().toEqualTypeOf<number>();
    expectTypeOf<PrefValueAt<Levels, '2.3'>>().toEqualTypeOf<boolean>();
    expectTypeOf<PrefGroupAt<Levels, '2'>['name']>().toEqualTypeOf<string>();
  });

  it('tags a union variant with a numeric key by its string', () => {
    type Union = {
      kind: 'union'; name: ''; description: ''; tag: 'v'; default: unknown;
      variants: { 1: { kind: 'object'; name: ''; description: ''; default: unknown; children: Record<never, never> } };
    };
    expectTypeOf<PrefValueOf<Union>['v']>().toEqualTypeOf<'1'>();
  });
});

describe('PrefAtPath', () => {
  it('finds the leaf at a nested path', () => {
    expectTypeOf<PrefAtPath<Schema, 'view.grid.color'>['kind']>().toEqualTypeOf<'color'>();
  });

  it('does not descend into an object leaf', () => {
    expectTypeOf<PrefAtPath<Schema, 'box.w'>>().toBeNever();
  });
});

describe('PrefValueAt', () => {
  it('types built-in kinds by kind and app-defined kinds by their default', () => {
    expectTypeOf<PrefValueAt<Schema, 'loose'>>().toEqualTypeOf<boolean>();
    expectTypeOf<PrefValueAt<Schema, 'view.density'>>().toEqualTypeOf<number>();
    expectTypeOf<PrefValueAt<Schema, 'view.grid.color'>>().toEqualTypeOf<string>();
    expectTypeOf<PrefValueAt<Schema, 'custom'>>().toEqualTypeOf<string>();
    expectTypeOf<PrefValueAt<Schema, 'fill'>>().toEqualTypeOf<string>();
  });

  it('types a list by what its item holds, however deep', () => {
    expectTypeOf<PrefValueAt<Schema, 'phases'>>().toEqualTypeOf<number[]>();
    expectTypeOf<PrefValueAt<Schema, 'grid2'>>().toEqualTypeOf<string[][]>();
    expectTypeOf<PrefValueAt<Schema, 'limits'>>().toEqualTypeOf<Record<string, number>>();
  });

  it('types a union as each variant\'s fields under its tag, and a widened one by its default', () => {
    type Ramp = PrefValueAt<Schema, 'ramp'>;
    expectTypeOf<Extract<Ramp, { type: 'linear' }>['angle']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Extract<Ramp, { type: 'radial' }>['radius']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Extract<Ramp, { type: 'radial' }>['soft']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Ramp['type']>().toEqualTypeOf<'linear' | 'radial'>();
    expectTypeOf<PrefValueOf<PrefUnion & { default: { type: string } }>>().toEqualTypeOf<{ type: string }>();
  });

  it('adds undefined for a clearable enum or number and leaves a paint open', () => {
    expectTypeOf<PrefValueAt<Schema, 'clear'>>().toEqualTypeOf<string | undefined>();
    expectTypeOf<PrefValueOf<{ kind: 'number'; clearable: true; default: undefined }>>().toEqualTypeOf<number | undefined>();
    expectTypeOf<PrefValueOf<ReturnType<typeof pref.number>>>().toEqualTypeOf<number>();
    expectTypeOf<PrefValueAt<Schema, 'paint'>>().toEqualTypeOf<Paint | null>();
  });
});

describe('PrefFieldsOf', () => {
  it('nests a dotted field key as object editing stores it, merging keys that share a head', () => {
    const _fields = {
      'nib.angle': pref.number('Angle', 45),
      'nib.round': pref.boolean('Round', false),
      width: pref.number('Width', 1),
    };
    type Fields = PrefFieldsOf<typeof _fields>;
    expectTypeOf<NonNullable<Fields['nib']>['angle']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<NonNullable<Fields['nib']>['round']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Fields['width']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<{ nib: { angle: 30 } }>().toMatchTypeOf<Fields>();
    expectTypeOf<Fields>().not.toHaveProperty('nib.angle');
  });
});

describe('an object leaf', () => {
  it('holds its fields, each optional, whatever its default', () => {
    const _stroke = {
      kind: 'object', name: 'Stroke', description: '', default: { width: 1 },
      children: { width: pref.number('Width', 1) },
    } as const;
    expectTypeOf<PrefValueOf<typeof _stroke>>().toEqualTypeOf<PrefFieldsOf<typeof _stroke.children>>();
    expectTypeOf<{ width: 2 }>().toMatchTypeOf<PrefValueOf<typeof _stroke>>();
    expectTypeOf<Record<never, never>>().toMatchTypeOf<PrefValueOf<typeof _stroke>>();
  });

  it('holds the scalar its fromScalar takes', () => {
    type Lifted = { kind: 'object'; children: Record<never, never>; fromScalar: (value: string) => Record<string, unknown> };
    expectTypeOf<string>().toMatchTypeOf<PrefValueOf<Lifted>>();
  });
});

describe('a leaf that reads undefined unset', () => {
  it('adds undefined for an auto leaf with no auto value and an enum defaulting to undefined', () => {
    type Auto = { kind: 'number'; default: number; auto: { on: true } };
    type AutoValued = { kind: 'number'; default: number; auto: { on: true; value: 3 } };
    type Unset = { kind: 'enum'; default: undefined; options: readonly [{ value: 'a' }] };
    expectTypeOf<PrefValueOf<Auto>>().toEqualTypeOf<number | undefined>();
    expectTypeOf<PrefValueOf<AutoValued>>().toEqualTypeOf<number>();
    expectTypeOf<PrefValueOf<Unset>>().toEqualTypeOf<'a' | undefined>();
  });
});

describe('an encoded leaf', () => {
  it('holds what its encoding writes, not the choice its control shows', () => {
    type Italic = {
      kind: 'boolean'; default: boolean;
      encoding: { read: (stored: unknown) => boolean; write: (on: boolean) => 'italic' | 'normal' };
    };
    type Dash = {
      kind: 'enum'; default: 'solid'; options: readonly [{ value: 'solid' }, { value: 'dashed' }];
      encoding: { read: (stored: unknown) => 'solid' | 'dashed' | undefined; write: (option: 'solid' | 'dashed') => unknown };
    };
    expectTypeOf<PrefValueOf<Italic>>().toEqualTypeOf<'italic' | 'normal' | undefined>();
    expectTypeOf<PrefValueOf<Dash>>().toEqualTypeOf<unknown>();
  });
});

describe('PrefValuesOf', () => {
  it('types a built group as the object of its values, nested groups included', () => {
    const _view = pref.group('View', {
      grid: pref.group('Grid', {
        visible: pref.boolean('Shown', true),
        pitch: pref.number('Pitch', 8),
      }),
      mode: pref.enum('Mode', 'fit', ['fit', 'fill']),
      reset: pref.action('view.reset'),
    });
    expectTypeOf<PrefValuesOf<typeof _view>>().toEqualTypeOf<{
      grid: { visible: boolean; pitch: number };
      mode: 'fit' | 'fill';
    }>();
  });
});

it('includes undefined in widened defaults of unsettable kinds', () => {
  expectTypeOf<PrefValueOf<import('./index').PrefEnumBase<'basic' | 'advanced'>>>().toEqualTypeOf<'basic' | 'advanced' | undefined>();
  expectTypeOf<PrefValueOf<import('./index').PrefNumberBase>>().toEqualTypeOf<number | undefined>();
});

it('represents a dotted union tag alongside sibling fields', () => {
  type Union = {
    kind: 'union'; tag: 'paint.type'; default: unknown;
    variants: { linear: { children: { 'paint.gloss': { kind: 'number'; default: number } } } };
  };
  expectTypeOf<{ paint: { type: 'linear'; gloss: number } }>().toMatchTypeOf<PrefValueOf<Union>>();
  expectTypeOf<{ paint: { gloss: number } }>().not.toMatchTypeOf<PrefValueOf<Union>>();
});

it('infers the stored types of encoded and auto preference builders', () => {
  const _toggle = pref.boolean('Italic', false, { encoding: { read: (value) => value === 'italic', write: () => 'italic' } });
  const _mode = pref.enum('Mode', 'basic', ['basic'], { encoding: { read: () => 'basic', write: () => 1 } });
  const _auto = pref.number('Size', 1, { auto: { on: true } });
  const _valued = pref.number('Size', 1, { auto: { on: true, value: 2 } });
  expectTypeOf<PrefValueOf<typeof _toggle>>().toEqualTypeOf<string | undefined>();
  expectTypeOf<PrefValueOf<typeof _mode>>().toEqualTypeOf<number | undefined>();
  expectTypeOf<PrefValueOf<typeof _auto>>().toEqualTypeOf<number | undefined>();
  expectTypeOf<PrefValueOf<typeof _valued>>().toEqualTypeOf<number>();
});
