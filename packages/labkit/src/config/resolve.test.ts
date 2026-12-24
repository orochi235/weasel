import type { PrefGroup } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { icon } from '../icons.gen';
import { AUTO } from './auto';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { titleCase } from './rules';
import type { ConfigRule } from './types';

const leafAt = (r: ReturnType<typeof resolveConfigSchema>, k: string) =>
  r.group.children[k] as unknown as Record<string, unknown>;

describe('titleCase', () => {
  it('splits camelCase without shattering acronyms', () => {
    expect(titleCase('cellSize')).toBe('Cell size');
    expect(titleCase('showGrid')).toBe('Show grid');
    expect(titleCase('useHDR')).toBe('Use hdr');
    expect(titleCase('seed')).toBe('Seed');
  });

  it('ends an acronym before the capitalized word after it', () => {
    expect(titleCase('maxURLLength')).toBe('Max url length');
    expect(titleCase('useGPUCache')).toBe('Use gpu cache');
  });
});

describe('resolveConfigSchema', () => {
  it('carries a leaf’s glyph and short forms onto the pref', () => {
    const glyph = icon('ui:add');
    const r = resolveConfigSchema(
      f.schema({ snap: f.boolean(true).icon(glyph).short('Sn', 'S') }),
      [],
    );
    expect(leafAt(r, 'snap')).toMatchObject({ icon: glyph, short: ['Sn', 'S'] });
  });

  it('carries a group’s glyph and lead onto the pref group', () => {
    const glyph = icon('ui:add');
    const r = resolveConfigSchema(
      f.schema({
        tools: f
          .group({ snap: f.boolean(true) })
          .as('bar')
          .icon(glyph)
          .lead('icon'),
      }),
      [],
    );
    expect(r.group.children.tools).toMatchObject({ as: 'bar', icon: glyph, lead: 'icon' });
  });

  it('carries an option’s short forms and disabled state onto the enum', () => {
    const r = resolveConfigSchema(
      f.schema({
        mode: f.enum('fast', ['fast', 'legacy']).labels([
          { value: 'fast', label: 'Fast', short: ['F'] },
          { value: 'legacy', label: 'Legacy', disabled: true },
        ]),
      }),
      [],
    );
    expect(leafAt(r, 'mode').options).toEqual([
      { value: 'fast', label: 'Fast', short: ['F'] },
      { value: 'legacy', label: 'Legacy', disabled: true },
    ]);
  });

  it('titleCases a missing label', () => {
    const r = resolveConfigSchema(f.schema({ cellSize: f.number(20) }), []);
    expect(leafAt(r, 'cellSize').name).toBe('Cell size');
  });

  it('an explicit label beats the built-in rule', () => {
    const r = resolveConfigSchema(f.schema({ cellSize: f.number(20).label('Grid spacing') }), []);
    expect(leafAt(r, 'cellSize').name).toBe('Grid spacing');
  });

  it('carries the default through', () => {
    const r = resolveConfigSchema(f.schema({ cellSize: f.number(20) }), []);
    expect(leafAt(r, 'cellSize').default).toBe(20);
  });

  it('picks a slider when a number has both bounds', () => {
    const r = resolveConfigSchema(f.schema({ a: f.number(1).range(0, 10), b: f.number(1) }), []);
    expect(leafAt(r, 'a').control).toBe('slider');
    expect(leafAt(r, 'b').control).toBeUndefined();
  });

  it('an explicit .input() beats the slider rule', () => {
    const r = resolveConfigSchema(f.schema({ a: f.number(1).range(0, 10).input() }), []);
    expect(leafAt(r, 'a').control).toBe('input');
  });

  it('infers kind from typeof for an f.value leaf', () => {
    const r = resolveConfigSchema(
      f.schema({ on: f.value(true), n: f.value(2), s: f.value('x') }),
      [],
    );
    expect(leafAt(r, 'on').kind).toBe('boolean');
    expect(leafAt(r, 'n').kind).toBe('number');
    expect(leafAt(r, 's').kind).toBe('string');
  });

  it('a consumer rule claims an f.value kind before the built-in', () => {
    const colorByName: ConfigRule = (ctx) => (ctx.key.endsWith('Color') ? { kind: 'color' } : null);
    const r = resolveConfigSchema(f.schema({ tintColor: f.value('#fff') }), [colorByName]);
    expect(leafAt(r, 'tintColor').kind).toBe('color');
  });

  it('a consumer rule infers the kind of an f.value inside an object, which throws only when no rule can', () => {
    const point: ConfigRule = (ctx) =>
      ctx.key === 'point' && ctx.leaf.kind === undefined ? { kind: 'point' } : null;
    const schema = f.schema({ at: f.object({ point: f.value({ x: 1 }) }) });
    const r = resolveConfigSchema(schema, [point]);
    expect(leafAt(r, 'at')).toMatchObject({ children: { point: { kind: 'point' } } });
    expect(() => resolveConfigSchema(schema, [])).toThrow(/"at\.point".*cannot be inferred/);
  });

  it('a consumer rule cannot overwrite a kind the factory settled', () => {
    const forceColor: ConfigRule = () => ({ kind: 'color' });
    const r = resolveConfigSchema(f.schema({ a: f.string('#fff') }), [forceColor]);
    expect(leafAt(r, 'a').kind).toBe('string');
  });

  it('a consumer rule cannot overwrite an explicit annotation', () => {
    const forceLabel: ConfigRule = () => ({ name: 'Forced' });
    const r = resolveConfigSchema(f.schema({ a: f.number(1).label('Mine') }), [forceLabel]);
    expect(leafAt(r, 'a').name).toBe('Mine');
  });

  it('an earlier consumer rule beats a later one', () => {
    const first: ConfigRule = () => ({ name: 'First' });
    const second: ConfigRule = () => ({ name: 'Second' });
    const r = resolveConfigSchema(f.schema({ a: f.number(1) }), [first, second]);
    expect(leafAt(r, 'a').name).toBe('First');
  });

  it('collects sections in first-appearance order', () => {
    const r = resolveConfigSchema(
      f.schema({
        b: f.number(1).section('Two'),
        a: f.number(1).section('One'),
        c: f.number(1).section('Two'),
      }),
      [],
    );
    expect(r.sections).toEqual([
      { at: '', label: 'Two', paths: ['b', 'c'] },
      { at: '', label: 'One', paths: ['a'] },
    ]);
  });

  it('takes `collapsed` from any one leaf under the heading', () => {
    const r = resolveConfigSchema(
      f.schema({
        a: f.number(1).section('Advanced'),
        b: f.number(1).section('Advanced', { collapsed: true }),
        c: f.number(1).section('Plain'),
      }),
      [],
    );
    expect(r.sections).toEqual([
      { at: '', label: 'Advanced', paths: ['a', 'b'], collapsed: true },
      { at: '', label: 'Plain', paths: ['c'] },
    ]);
  });

  it('collects showIf and node renderers by path', () => {
    const r = resolveConfigSchema(
      f.schema({
        showGrid: f.boolean(true),
        seed: f.value(0).showIf((c) => c.showGrid === true),
        custom: f.number(1).render(() => null),
      }),
      [],
    );
    expect(r.showIf.get('seed')?.({ showGrid: false })).toBe(false);
    expect(r.renderers.custom).toBeTypeOf('function');
    expect(r.renderers.seed).toBeUndefined();
  });

  it('every leaf gets a description, since PrefBase requires one', () => {
    const r = resolveConfigSchema(f.schema({ a: f.number(1) }), []);
    expect(leafAt(r, 'a').description).toBe('');
  });

  it('preserves declaration order', () => {
    const r = resolveConfigSchema(f.schema({ z: f.number(1), a: f.number(1) }), []);
    expect(Object.keys(r.group.children)).toEqual(['z', 'a']);
  });
});

describe('resolveConfigSchema / nested groups', () => {
  const nested = () =>
    resolveConfigSchema(
      f.schema({
        showGrid: f.boolean(true),
        grid: f
          .group({
            size: f.number(20).range(5, 80),
            color: f.color('#ffffff').showIf((c) => c.showGrid === true),
          })
          .label('Grid'),
      }),
      [],
    );

  it('emits a nested PrefGroup, not a flattened child', () => {
    const r = nested();
    const grid = r.group.children.grid as PrefGroup;
    expect('children' in grid).toBe(true);
    expect(Object.keys(grid.children)).toEqual(['size', 'color']);
    expect(grid.name).toBe('Grid');
  });

  it('titleCases a group with no label', () => {
    const r = resolveConfigSchema(f.schema({ gridStyle: f.group({ a: f.number(1) }) }), []);
    expect((r.group.children.gridStyle as PrefGroup).name).toBe('Grid style');
  });

  it('runs the rule chain on a nested leaf, keyed by its own segment', () => {
    const r = nested();
    const grid = r.group.children.grid as PrefGroup;
    const size = grid.children.size as unknown as Record<string, unknown>;
    expect(size.name).toBe('Size');
    expect(size.control).toBe('slider');
  });

  it('gives a rule the full dotted path alongside the key', () => {
    const seen: { key: string; path: string }[] = [];
    const spy: ConfigRule = (ctx) => {
      seen.push({ key: ctx.key, path: ctx.path });
      return null;
    };
    resolveConfigSchema(f.schema({ grid: f.group({ size: f.number(1) }) }), [spy]);
    expect(seen).toContainEqual({ key: 'size', path: 'grid.size' });
  });

  it('keys showIf and renderers by the full dotted path', () => {
    const r = nested();
    expect(r.showIf.get('grid.color')?.({ showGrid: false })).toBe(false);
    expect(r.showIf.get('color')).toBeUndefined();
  });

  it('a section inside a group buckets the children of that group', () => {
    const r = resolveConfigSchema(
      f.schema({
        top: f.number(1).section('Outer'),
        grid: f.group({ size: f.number(1).section('Inner'), color: f.color('#fff') }),
      }),
      [],
    );
    expect(r.sections).toEqual([
      { at: '', label: 'Outer', paths: ['top'] },
      { at: 'grid', label: 'Inner', paths: ['grid.size'] },
    ]);
  });

  it('a group can itself sit under a section heading', () => {
    const r = resolveConfigSchema(
      f.schema({ grid: f.group({ size: f.number(1) }).section('Advanced') }),
      [],
    );
    expect(r.sections).toEqual([{ at: '', label: 'Advanced', paths: ['grid'] }]);
  });

  it('rejects a value leaf whose kind nothing can infer, naming it and the fix', () => {
    const schema = f.schema({ grid: f.group({ when: f.value<number | null>(null) }) });
    expect(() => resolveConfigSchema(schema, [])).toThrow(/grid\.when/);
    expect(() => resolveConfigSchema(schema, [])).toThrow(/f\.custom/);
  });

  it('accepts a kindless value leaf once a lab rule supplies its kind', () => {
    const rule: ConfigRule = (ctx) => (ctx.default === null ? { kind: 'number' } : null);
    const schema = f.schema({ when: f.value<number | null>(null) });
    expect(leafAt(resolveConfigSchema(schema, [rule]), 'when').kind).toBe('number');
  });

  it('carries autoResolve and auto onto the resolved leaf', () => {
    const r = resolveConfigSchema(
      f.schema({
        gap: f.number(12).auto(() => 18),
        cols: f.number(3).initial(AUTO),
        bare: f.number(1).auto(),
        plain: f.number(0),
      }),
      [],
    );
    expect(typeof leafAt(r, 'gap').autoResolve).toBe('function');
    expect([leafAt(r, 'gap').auto, leafAt(r, 'cols').auto, leafAt(r, 'bare').auto]).toEqual([
      {},
      { on: true },
      {},
    ]);
    expect(leafAt(r, 'plain').autoResolve).toBeUndefined();
    expect('auto' in leafAt(r, 'plain')).toBe(false);
  });

  it('gives a list of strings a string item, and a typed list the item it was built with', () => {
    const r = resolveConfigSchema(
      f.schema({
        globs: f.list(['a']),
        phases: f.list([0, 1], f.number(0).range(0, 9).label('Phase')).count(2, 2),
      }),
      [],
    );
    expect(leafAt(r, 'globs').item).toMatchObject({ kind: 'string', default: '' });
    expect(leafAt(r, 'phases')).toMatchObject({
      kind: 'list',
      default: [0, 1],
      minItems: 2,
      maxItems: 2,
      item: { kind: 'number', name: 'Phase', default: 0, min: 0 },
    });
  });

  it('infers a list, and what it holds, from an f.value default of one primitive', () => {
    const r = resolveConfigSchema(f.schema({ weights: f.value([1, 2]) }), []);
    expect(leafAt(r, 'weights')).toMatchObject({
      kind: 'list',
      item: { kind: 'number', default: 0 },
    });
    expect(() => resolveConfigSchema(f.schema({ mixed: f.value([1, 'a']) }), [])).toThrow(
      /cannot be inferred/,
    );
  });

  it('resolves an action to a leaf carrying its callback and no value', () => {
    const run = (): void => {};
    const schema = f.schema({ wipe: f.action(run).label('Wipe') });
    expect(leafAt(resolveConfigSchema(schema, []), 'wipe')).toMatchObject({
      kind: 'action',
      name: 'Wipe',
      run,
    });
    expect(schema.defaults()).toEqual({ wipe: undefined });
  });

  it('resolves an object to one leaf whose fields are named for their keys', () => {
    const schema = f.schema({
      stop: f.object({ at: f.number(0.5).range(0, 1), tintColor: f.color('#888888') }),
    });
    expect(schema.defaults()).toEqual({ stop: { at: 0.5, tintColor: '#888888' } });
    expect(leafAt(resolveConfigSchema(schema, []), 'stop')).toMatchObject({
      kind: 'object',
      default: { at: 0.5, tintColor: '#888888' },
      children: {
        at: { kind: 'number', name: 'At', min: 0, max: 1, default: 0.5 },
        tintColor: { kind: 'color', name: 'Tint color' },
      },
    });
  });

  it('resolves a map to a leaf carrying its item', () => {
    const r = resolveConfigSchema(
      f.schema({ limits: f.map({ studio: 8 }, f.number(4).label('Limit')) }),
      [],
    );
    expect(leafAt(r, 'limits')).toMatchObject({
      kind: 'map',
      default: { studio: 8 },
      item: { kind: 'number', name: 'Limit', default: 4 },
    });
  });

  it('resolves a union that starts as its first variant, tagged', () => {
    const schema = f.schema({
      ramp: f.union('type', {
        linear: f.object({ angle: f.number(90) }),
        radial: f.object({ radius: f.number(1) }).label('Round'),
      }),
    });
    expect(schema.defaults()).toEqual({ ramp: { type: 'linear', angle: 90 } });
    expect(leafAt(resolveConfigSchema(schema, []), 'ramp')).toMatchObject({
      kind: 'union',
      tag: 'type',
      variants: {
        linear: {
          kind: 'object',
          name: 'Linear',
          default: { angle: 90 },
          children: { angle: { kind: 'number' } },
        },
        radial: { kind: 'object', name: 'Round', default: { radius: 1 } },
      },
    });
  });
});

describe("a leaf inside another's value", () => {
  const colors: ConfigRule = (ctx) => (/Color$/.test(ctx.key) ? { kind: 'color' } : null);
  const fieldsOf = (r: ReturnType<typeof resolveConfigSchema>, k: string) =>
    (r.group.children[k] as unknown as { children: Record<string, Record<string, unknown>> })
      .children;

  it("answers to the lab's rules and labkit's own, as the same leaf in the schema does", () => {
    const r = resolveConfigSchema(
      f.schema({
        look: f.object({
          fillColor: f.value('#fff'),
          pair: f.value([1, 2]),
          size: f.number(0).range(0, 9),
        }),
      }),
      [colors],
    );
    const fields = fieldsOf(r, 'look');
    expect(fields.fillColor).toMatchObject({ kind: 'color', name: 'Fill color' });
    expect(fields.pair).toMatchObject({ kind: 'list' });
    expect(fields.size).toMatchObject({ control: 'slider' });
  });

  it('reaches the fields of an object inside a list', () => {
    const r = resolveConfigSchema(
      f.schema({ stops: f.list([], f.object({ stopColor: f.value('#000') })) }),
      [colors],
    );
    const item = (r.group.children.stops as unknown as { item: { children: object } }).item;
    expect(item.children).toMatchObject({ stopColor: { kind: 'color' } });
  });

  it('refuses what only a row of its own does', () => {
    expect(() => f.object({ n: f.number(0).showIf(() => true) })).toThrow(/field "n".*\.showIf/);
    expect(() => f.list([], f.number(0).auto())).toThrow(/an item.*\.auto/);
  });
});

describe('an empty key', () => {
  it('is refused, since the empty path names the whole config', () => {
    expect(() => resolveConfigSchema(f.schema({ '': f.number(1) }))).toThrow(
      /config key "" is empty/,
    );
    expect(() => resolveConfigSchema(f.schema({ view: f.group({ '': f.number(1) }) }))).toThrow(
      /under "view"/,
    );
    expect(() => f.object({ '': f.number(0) })).toThrow(/f\.object field "" is empty/);
  });
});
