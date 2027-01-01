import type { PrefGroup, PrefLeaf, PrefObject, PrefSection } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { autoQuotes } from './autoConfig';
import { f } from './builder';
import { configFromPrefs } from './fromPrefs';
import { schemaNodeAt } from './path';
import { resolveConfigSchema } from './resolve';
import { prefsFromConfig } from './toPrefs';
import { isRowEnabled, isRowVisible } from './visible';

const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;

const SCHEMA: PrefSection = {
  name: 'Box',
  members: {
    'data.title': { kind: 'field', name: 'Title', description: '', default: 'pose.x' } as PrefLeaf,
    layout: {
      name: 'Layout',
      members: {
        'pose.x': num('X', { default: 4, pair: { with: 'pose.y', label: 'Position' } }),
        'pose.y': num('Y'),
      },
    },
    look: {
      name: '',
      members: { 'data.stroke.width': num('Width', { default: 1 }) },
    },
  },
};

describe('f.prefs', () => {
  it('keeps the auto a leaf says, and gives one that says none no `auto`', () => {
    const config = f.prefs({
      name: 'Box',
      members: { a: num('A', { auto: { on: true } }), b: num('B') },
    });
    const resolved = resolveConfigSchema(config, []);
    const leaf = (path: string) => schemaNodeAt(resolved.group, path) as PrefLeaf;
    expect(leaf('a').auto).toEqual({ on: true });
    expect('auto' in leaf('b')).toBe(false);
  });

  it("keeps a leaf's .quote() through a round trip to a prefs schema", () => {
    const once = resolveConfigSchema(f.schema({ count: f.number(3).quote() }), []);
    const back = resolveConfigSchema(f.prefs(prefsFromConfig(once)), []);
    expect(autoQuotes(schemaNodeAt(back.group, 'count') as PrefLeaf)).toBe(true);
  });

  it("keeps an f.custom leaf's validate through a round trip to a prefs schema", () => {
    const validate = () => ['two numbers'];
    const once = resolveConfigSchema(f.schema({ vec: f.custom('vec', [0, 0], validate) }), []);
    const back = f.prefs(prefsFromConfig(once));
    expect((back.nodes.vec as { options: { validate?: unknown } }).options.validate).toBe(validate);
    expect(resolveConfigSchema(back, []).validators?.get('vec')).toBe(validate);
  });

  it('keeps the selectors a schema admits through a round trip to a prefs schema', () => {
    const once = resolveConfigSchema(f.schema({ n: f.number(1) }).admits('doc'), []);
    const back = f.prefs(prefsFromConfig(once));
    expect(back.admitted).toEqual(['doc']);
    expect(resolveConfigSchema(back, []).group.admits).toEqual(['doc']);
  });

  it('nests each leaf at the path its key names, as the config holds it', () => {
    const config = f.prefs(SCHEMA);
    expect(config.defaults()).toEqual({
      data: { title: 'pose.x', stroke: { width: 1 } },
      pose: { x: 4, y: 0 },
    });
    const resolved = resolveConfigSchema(config, []);
    expect(schemaNodeAt(resolved.group, 'pose.x')).toMatchObject({
      kind: 'number',
      name: 'X',
      default: 4,
      pair: { with: 'pose.y' },
    });
    expect(schemaNodeAt(resolved.group, 'data.title')).toMatchObject({ kind: 'field' });
  });

  it('draws no heading for a segment of a path, which no group of the schema named', () => {
    const resolved = resolveConfigSchema(f.prefs(SCHEMA), []);
    expect((schemaNodeAt(resolved.group, 'pose') as PrefGroup).name).toBe('');
    expect((schemaNodeAt(resolved.group, 'data.stroke') as PrefGroup).name).toBe('');
  });

  it('keeps a named section as a heading over its leaves, and an unnamed one as none', () => {
    const resolved = resolveConfigSchema(f.prefs(SCHEMA), []);
    expect(resolved.sections).toEqual([
      { at: 'pose', label: 'Layout', paths: ['pose.x', 'pose.y'] },
    ]);
  });

  it('leaves an encoded leaf out of the defaults, whose default is the option it reads as and not a stored value', () => {
    const skew = {
      kind: 'boolean',
      name: 'Skew',
      description: '',
      default: false,
      encoding: {
        read: (v: unknown) => v !== undefined,
        write: (on: boolean) => (on ? [1, 0] : undefined),
      },
    } as unknown as PrefLeaf;
    const config = f.prefs({ name: '', members: { 'pose.skew': skew, 'pose.x': num('X') } });
    expect(config.defaults()).toEqual({ pose: { x: 0 } });
    expect(f.schema(config.nodes).defaults()).toEqual({ pose: { x: 0 } });
  });

  it('takes a leaf at the root of the schema as it is', () => {
    const config = f.prefs({ name: '', members: { gap: num('Gap', { default: 2 }) } });
    expect(config.defaults()).toEqual({ gap: 2 });
    expect(resolveConfigSchema(config, []).group.children.gap).toMatchObject({
      kind: 'number',
      name: 'Gap',
    });
  });

  describe("a section's conditions", () => {
    const GATED: PrefSection = {
      name: '',
      members: {
        mode: {
          kind: 'enum',
          name: 'Mode',
          description: '',
          default: 'a',
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ],
        },
        stroke: {
          name: 'Stroke',
          showIf: { path: 'mode', is: 'a' },
          enableIf: { path: 'data.stroke.on' },
          members: {
            'data.stroke.on': {
              kind: 'boolean',
              name: 'On',
              description: '',
              default: false,
            } as PrefLeaf,
            'data.stroke.width': num('Width', {
              enableIf: { path: 'data.stroke.width', above: -1 },
            }),
            more: {
              name: 'More',
              members: { 'data.stroke.dash': num('Dash') },
            },
          },
        },
      },
    };
    const resolved = resolveConfigSchema(f.prefs(GATED), []);
    const config = (mode: string, on: boolean) => ({
      mode,
      data: { stroke: { on, width: 1, dash: 0 } },
    });

    it('hides every leaf in the section while its showIf does not hold', () => {
      for (const path of ['data.stroke.on', 'data.stroke.width', 'data.stroke.dash']) {
        expect(isRowVisible(resolved, path, config('a', true))).toBe(true);
        expect(isRowVisible(resolved, path, config('b', true))).toBe(false);
      }
      expect(isRowVisible(resolved, 'mode', config('b', true))).toBe(true);
    });

    it('disables every leaf in the section while its enableIf does not hold, and keeps the leaf its own condition', () => {
      for (const path of ['data.stroke.width', 'data.stroke.dash']) {
        expect(isRowEnabled(resolved, path, config('a', true))).toBe(true);
        expect(isRowEnabled(resolved, path, config('a', false))).toBe(false);
      }
      expect(schemaNodeAt(resolved.group, 'data.stroke.width')).toMatchObject({
        enableIf: { all: [{ path: 'data.stroke.on' }, { path: 'data.stroke.width', above: -1 }] },
      });
    });

    it('leaves the switch its enableIf reads live, so the section can be turned back on', () => {
      expect(isRowEnabled(resolved, 'data.stroke.on', config('a', false))).toBe(true);
    });
  });
  it("leaves a section's switch live inside a group's object leaf, where its key is relative", () => {
    const grid: PrefSection = {
      name: '',
      members: {
        grid: {
          kind: 'object',
          name: 'Grid',
          description: '',
          default: { on: false, size: 8 },
          group: {},
          children: {
            lines: {
              name: 'Lines',
              enableIf: { path: 'grid.on', is: true },
              members: {
                on: { kind: 'boolean', name: 'On', description: '', default: false } as PrefLeaf,
                size: num('Size', { default: 8 }),
              },
            },
          },
        } as unknown as PrefLeaf,
      },
    };
    const resolved = resolveConfigSchema(f.prefs(grid), []);
    const off = { grid: { on: false, size: 8 } };
    expect(isRowEnabled(resolved, 'grid.on', off)).toBe(true);
    expect(isRowEnabled(resolved, 'grid.size', off)).toBe(false);
  });
  describe('a dotted key and a member at its prefix', () => {
    const group = (children: Record<string, PrefLeaf>): PrefLeaf =>
      ({
        kind: 'object',
        name: 'Grid',
        description: '',
        default: {},
        group: {},
        children: { inner: { name: '', members: children } },
      }) as unknown as PrefLeaf;
    const rows = (members: PrefSection['members']) => {
      const schema = f.prefs({ name: '', members });
      const shape = schema.nodes as Record<string, { children?: Record<string, unknown> }>;
      return Object.keys(shape.grid?.children ?? {}).sort();
    };

    it('places a group after a dotted key under it without dropping that key', () => {
      expect(rows({ 'grid.extra': num('Extra'), grid: group({ size: num('Size') }) })).toEqual([
        'extra',
        'size',
      ]);
    });

    it('places a group before a dotted key under it the same way', () => {
      expect(rows({ grid: group({ size: num('Size') }), 'grid.extra': num('Extra') })).toEqual([
        'extra',
        'size',
      ]);
    });

    it('merges a dotted key and a group whose branches under it are named apart', () => {
      const view = {
        kind: 'object',
        name: 'View',
        description: '',
        default: {},
        group: {},
        children: {
          grid: {
            kind: 'object',
            name: 'Grid',
            description: '',
            default: {},
            group: {},
            children: { opacity: num('Opacity') },
          },
        },
      } as unknown as PrefLeaf;
      for (const members of [
        { 'view.grid.color': num('Color'), view },
        { view, 'view.grid.color': num('Color') },
      ]) {
        const resolved = resolveConfigSchema(f.prefs({ name: '', members }), []);
        expect(schemaNodeAt(resolved.group, 'view.grid.color')).toMatchObject({ name: 'Color' });
        expect(schemaNodeAt(resolved.group, 'view.grid.opacity')).toMatchObject({
          name: 'Opacity',
        });
      }
    });

    it('throws where a leaf and a branch both claim the path', () => {
      expect(() =>
        f.prefs({ name: '', members: { grid: num('G'), 'grid.size': num('S') } }),
      ).toThrow(/grid/);
      expect(() =>
        f.prefs({ name: '', members: { 'grid.size': num('S'), grid: num('G') } }),
      ).toThrow(/grid/);
    });
  });
  it("lands the root section's own conditions on its rows", () => {
    const resolved = resolveConfigSchema(
      f.prefs({
        name: '',
        showIf: { path: 'enabled', is: true },
        members: {
          enabled: { kind: 'boolean', name: 'On', description: '', default: false } as PrefLeaf,
          size: num('Size'),
        },
      }),
      [],
    );
    expect(isRowVisible(resolved, 'size', { enabled: false, size: 0 })).toBe(false);
    expect(isRowVisible(resolved, 'size', { enabled: true, size: 0 })).toBe(true);
  });

  it("keeps the way to a section's switch inside an object leaf enabled, and disables the rest", () => {
    const resolved = resolveConfigSchema(
      f.prefs({
        name: '',
        members: {
          gated: {
            name: 'Gated',
            enableIf: { path: 'settings.enabled', is: true },
            members: {
              settings: {
                kind: 'object',
                name: 'Settings',
                description: '',
                default: { enabled: false, size: 1 },
                children: {
                  enabled: { kind: 'boolean', name: 'On', description: '', default: false },
                  size: num('Size', { default: 1 }),
                },
              } as unknown as PrefLeaf,
              other: num('Other'),
            },
          },
        },
      }),
      [],
    );
    const off = { settings: { enabled: false, size: 1 }, other: 0 };
    expect(isRowEnabled(resolved, 'settings', off)).toBe(true);
    expect(isRowEnabled(resolved, 'other', off)).toBe(false);
    expect(schemaNodeAt(resolved.group, 'settings')).toMatchObject({
      children: { size: { enableIf: { path: 'settings.enabled', is: true } } },
    });
    expect(
      (schemaNodeAt(resolved.group, 'settings') as PrefObject).children.enabled,
    ).not.toHaveProperty('enableIf');
  });

  it("reads a group's own group-relative condition, and its fields', from that group", () => {
    const back = resolveConfigSchema(
      f.prefs({
        name: '',
        members: {
          on: { kind: 'boolean', name: 'Root on', description: '', default: true } as PrefLeaf,
          grid: {
            kind: 'object',
            name: 'Grid',
            description: '',
            default: { on: false, size: 8 },
            group: {},
            enableIf: { from: 'group', path: 'on' },
            children: {
              on: { kind: 'boolean', name: 'On', description: '', default: false },
              size: num('Size', { default: 8, showIf: { from: 'group', path: 'on' } }),
            },
          } as unknown as PrefLeaf,
        },
      }),
      [],
    );
    const at = (on: boolean) => ({ on: true, grid: { on, size: 8 } });
    expect(isRowEnabled(back, 'grid.size', at(false))).toBe(false);
    expect(isRowEnabled(back, 'grid.size', at(true))).toBe(true);
    expect(isRowVisible(back, 'grid.size', at(false))).toBe(false);
  });

  it('keeps valueless rows out of the defaults through a round trip, at the root and in a group', () => {
    const schema = f.schema({
      run: f.action(() => {}),
      on: f.boolean(false),
      gap: f.number(1).clearable(),
      rule: f.separator(),
      tank: f.group({ note: f.label('Note'), fill: f.boolean(true), go: f.action(() => {}) }),
    });
    expect(Reflect.ownKeys(schema.defaults())).toEqual(['on', 'gap', 'tank']);
    const out = prefsFromConfig(resolveConfigSchema(schema, []));
    const tank = out.members.tank as PrefObject;
    expect(Reflect.ownKeys(tank.default as object)).toEqual(['fill']);
    const back = configFromPrefs(out).defaults() as Record<string, Record<string, unknown>>;
    expect(Reflect.ownKeys(back)).toEqual(['on', 'gap', 'tank']);
    expect(Reflect.ownKeys(back.tank)).toEqual(['fill']);
  });

  it('gives each call of defaults() its own copy of a list default', () => {
    const tags = { kind: 'list', name: 'Tags', description: '', default: ['a'], item: num('Tag') };
    const schema = f.prefs({ name: '', members: { tags: tags as unknown as PrefLeaf } });
    const first = schema.defaults() as { tags: string[] };
    first.tags.push('b');
    expect((schema.defaults() as { tags: string[] }).tags).toEqual(['a']);
    expect(tags.default).toEqual(['a']);
  });
});
