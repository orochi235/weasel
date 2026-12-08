import type { PrefLeaf, PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { ResolvedConfig } from './types';
import { conditionedLeaf, isRowVisible } from './visible';

const leaf = (extra: Record<string, unknown>): PrefLeaf =>
  ({ name: '', description: '', ...extra }) as unknown as PrefLeaf;

const resolvedOf = (children: Record<string, PrefLeaf>): ResolvedConfig => ({
  group: { name: '', children },
  sections: [],
  showIf: new Map(),
  renderers: {},
  dialogs: {},
});

describe('a condition reading a value the config does not spell out', () => {
  it('reads an object field the stored object omits as that field’s default', () => {
    const object = leaf({
      kind: 'object',
      name: 'Object',
      default: {},
      children: {
        enabled: leaf({ kind: 'boolean', name: 'Enabled', default: true }),
        details: leaf({
          kind: 'string',
          name: 'Details',
          default: '',
          showIf: { path: 'object.enabled', is: true },
        }),
      },
    });
    const resolved = resolvedOf({ object });
    const { leaf: drawn } = conditionedLeaf(resolved, 'object', object, { object: {} });
    expect(Object.keys((drawn as PrefObject).children)).toEqual(['enabled', 'details']);
  });

  it('reads an entry of a list', () => {
    const resolved = resolvedOf({
      levels: leaf({
        kind: 'list',
        name: 'Levels',
        default: [],
        item: leaf({ kind: 'number', name: 'Level', default: 0 }),
      }),
      deep: leaf({
        kind: 'number',
        name: 'Deep',
        default: 0,
        showIf: { path: 'levels.0', above: 3 },
      }),
    });
    expect(isRowVisible(resolved, 'deep', { levels: [5], deep: 0 })).toBe(true);
    expect(isRowVisible(resolved, 'deep', { levels: [2], deep: 0 })).toBe(false);
  });
});

describe('a condition reading an unset encoded setting of the schema drawn over', () => {
  it('reads it as its encoding reads nothing stored', () => {
    const over = {
      name: '',
      children: {
        grid: leaf({
          kind: 'boolean',
          name: 'Grid',
          default: true,
          encoding: {
            read: (stored: unknown) => stored === undefined || stored === 'on',
            write: (on: boolean) => (on ? 'on' : 'off'),
          },
        }),
      },
    };
    const resolved = resolvedOf({
      angle: leaf({
        kind: 'number',
        name: 'Angle',
        default: 0,
        showIf: { path: 'grid', is: true },
      }),
    });
    expect(isRowVisible(resolved, 'angle', { angle: 0 }, false, over)).toBe(true);
  });
});

describe('a field an object holds in a section', () => {
  it('is hidden by its own `hidden` flag', () => {
    const style = leaf({
      kind: 'object',
      name: 'Style',
      default: {},
      children: {
        advanced: {
          name: 'Advanced',
          members: { grid: leaf({ kind: 'boolean', name: 'Grid', default: false, hidden: true }) },
        },
      },
    });
    const resolved = resolvedOf({ style });
    expect(isRowVisible(resolved, 'style.grid', { style: {} })).toBe(false);
    expect(isRowVisible(resolved, 'style.grid', { style: {} }, true)).toBe(true);
  });
});
