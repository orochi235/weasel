import type { PrefGroup, PrefLeaf, PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { ResolvedConfig } from './types';
import { conditionedLeaf } from './visible';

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
