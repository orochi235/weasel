import type { PrefGroup, PrefLeaf, PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { requireValue } from '../testing/require';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import type { ConfigRule, ResolvedConfig } from './types';
import { conditionedLeaf, isConfigNodeShown, isRowEnabled, isRowVisible } from './visible';

const leaf = (extra: Record<string, unknown>): PrefLeaf =>
  ({ name: '', description: '', ...extra }) as unknown as PrefLeaf;

describe("a compound leaf's dialog", () => {
  it('keeps applying the conditions inside it while its draft turns off its own row', () => {
    const options = leaf({
      kind: 'object',
      name: 'Options',
      default: { on: true, advanced: '' },
      showIf: { path: 'options.on', is: true },
      children: {
        on: leaf({ kind: 'boolean', name: 'On', default: true }),
        advanced: leaf({
          kind: 'string',
          name: 'Advanced',
          default: '',
          showIf: { path: 'expert', is: true },
        }),
      },
    });
    const resolved: ResolvedConfig = {
      group: {
        name: '',
        children: { expert: leaf({ kind: 'boolean', name: 'Expert', default: false }), options },
      },
      sections: [],
      showIf: new Map(),
      renderers: {},
      dialogs: {},
    };
    const draft = { expert: false, options: { on: false, advanced: '' } };
    const { leaf: drawn } = conditionedLeaf(resolved, 'options', options, draft);
    expect(Object.keys((drawn as PrefObject).children)).toEqual(['on']);
  });
});

describe("an alias's compound dialog into another schema", () => {
  const options = leaf({
    kind: 'object',
    name: 'Options',
    default: { on: true, fine: 1, gain: 1 },
    showIf: { path: 'view.options.on', is: true },
    children: {
      on: leaf({ kind: 'boolean', name: 'On', default: true }),
      fine: leaf({ kind: 'number', name: 'Fine', default: 1, showIf: { path: 'view.options.on' } }),
      gain: leaf({
        kind: 'number',
        name: 'Gain',
        default: 1,
        enableIf: { path: 'view.options.on' },
      }),
    },
  });
  const resolved: ResolvedConfig = {
    group: { name: '', children: { opts: leaf({ kind: 'alias', of: 'view.options' }) } },
    sections: [],
    showIf: new Map(),
    renderers: {},
    dialogs: {},
  };
  const alias = leaf({ kind: 'object', name: 'Opts', description: 'Mine' });
  const draft = { view: { open: true, options: { on: false, fine: 1, gain: 1 } } };
  const fieldsOf = (l: PrefLeaf) => Object.keys((l as PrefObject).children);

  it('keeps the target drawn while its draft hides it, applying the conditions inside it', () => {
    const over = {
      name: '',
      children: {
        open: leaf({ kind: 'boolean', name: 'Open', default: true }),
        view: { name: 'View', children: { options } },
      },
    } as PrefGroup;
    const inside = conditionedLeaf(resolved, 'view.options', alias, draft, over, true);
    expect(inside.leaf.name).toBe('Opts');
    expect(inside.leaf.description).toBe('Mine');
    expect(fieldsOf(inside.leaf)).toEqual(['on', 'gain']);
    expect(inside.disabledAt('view.options.gain')).toBe(true);
  });

  it('and so under a group whose own showIf the draft turns off', () => {
    const over = {
      name: '',
      children: {
        view: { name: 'View', showIf: { path: 'view.options.on' }, children: { options } },
      },
    } as PrefGroup;
    const inside = conditionedLeaf(resolved, 'view.options', alias, draft, over, true);
    expect(fieldsOf(inside.leaf)).toEqual(['on', 'gain']);
    expect(inside.disabledAt('view.options.gain')).toBe(true);
  });

  it('and so in a schema of sections', () => {
    const over = {
      name: '',
      members: {
        look: {
          name: 'Look',
          showIf: { path: 'options.on' },
          members: {
            options: {
              ...options,
              showIf: { path: 'options.on' },
              children: {
                ...(options as PrefObject).children,
                fine: leaf({
                  kind: 'number',
                  name: 'Fine',
                  default: 1,
                  showIf: { path: 'options.on' },
                }),
                gain: leaf({
                  kind: 'number',
                  name: 'Gain',
                  default: 1,
                  enableIf: { path: 'options.on' },
                }),
              },
            },
          },
        },
      },
    };
    const inside = conditionedLeaf(
      resolved,
      'options',
      alias,
      { options: { on: false, fine: 1, gain: 1 } },
      over as never,
      true,
    );
    expect(fieldsOf(inside.leaf)).toEqual(['on', 'gain']);
    expect(inside.disabledAt('options.gain')).toBe(true);
  });
});

describe("a compound leaf's dialog, read as its row's status is", () => {
  it('disables its fields once the draft fails an enableIf function on the row', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        options: f
          .object({ on: f.boolean(true), level: f.number(1) })
          .enableIf((c) => (c.options as { on: boolean }).on),
      }),
      [],
    );
    const options = resolved.group.children.options as PrefLeaf;
    const open = conditionedLeaf(resolved, 'options', options, { options: { on: true, level: 1 } });
    expect(open.disabledAt('options.level')).toBe(false);
    const off = conditionedLeaf(resolved, 'options', options, { options: { on: false, level: 1 } });
    expect(off.disabledAt('options.level')).toBe(true);
    expect(isRowEnabled(resolved, 'options', { options: { on: false, level: 1 } })).toBe(false);
  });

  it('keeps a field whose own showIf the draft turns off, and applies the conditions inside it', () => {
    const advanced = leaf({
      kind: 'object',
      name: 'Advanced',
      default: { enabled: true, depth: 1 },
      showIf: { path: 'options.advanced.enabled', is: true },
      children: {
        enabled: leaf({ kind: 'boolean', name: 'Enabled', default: true }),
        depth: leaf({
          kind: 'number',
          name: 'Depth',
          default: 1,
          showIf: { path: 'options.advanced.enabled', is: true },
        }),
      },
    });
    const options = leaf({
      kind: 'object',
      name: 'Options',
      default: { advanced: { enabled: true, depth: 1 } },
      children: { advanced },
    });
    const resolved: ResolvedConfig = {
      group: { name: '', children: { options } },
      sections: [],
      showIf: new Map(),
      renderers: {},
      dialogs: {},
    };
    const draft = { options: { advanced: { enabled: false, depth: 1 } } };
    const { leaf: drawn } = conditionedLeaf(resolved, 'options.advanced', advanced, draft);
    expect(Object.keys((drawn as PrefObject).children)).toEqual(['enabled']);
  });
});

describe('isConfigNodeShown', () => {
  it('honors a condition a config rule settled on the node', () => {
    const schema = f.schema({ advanced: f.boolean(false), depth: f.number(1) });
    const rule: ConfigRule = (ctx) =>
      ctx.path === 'depth' ? { showIf: { path: 'advanced', is: true } } : null;
    const resolved = resolveConfigSchema(schema, [rule]);
    const depth = requireValue(schema.nodes.depth);
    expect(isRowVisible(resolved, 'depth', { advanced: false, depth: 1 })).toBe(false);
    expect(isConfigNodeShown(depth, { advanced: false }, resolved.group, undefined, 'depth')).toBe(
      false,
    );
    expect(isConfigNodeShown(depth, { advanced: true }, resolved.group, undefined, 'depth')).toBe(
      true,
    );
  });
});
