import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore } from './store';
import { createWeightAxes } from './weightAxes';

const MODE = 'look.mode';

const SCHEMA = {
  name: 'Test',
  children: {
    look: {
      name: 'Look',
      children: {
        mode: {
          kind: 'enum', name: 'Mode', description: '', default: 'dark',
          options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }],
        },
      },
    },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, min: 0, max: 100, scopes: [{ selector: MODE }] },
  },
} satisfies PrefGroup;

describe('createWeightAxes', () => {
  const axes = createWeightAxes({ [MODE]: ['dark', 'light'], 'look.density': ['compact', 'roomy'] });

  it('gives each option of each selector one axis, named by the selector and the option', () => {
    expect(axes.count).toBe(4);
    expect(axes.names).toEqual(['look.mode.dark', 'look.mode.light', 'look.density.compact', 'look.density.roomy']);
  });

  it('turns weights to numbers and back, an option left out reading as 0 and one not listed dropped', () => {
    expect(axes.to({ [MODE]: { light: 1, dusk: 1 } })).toEqual([0, 1, 0, 0]);
    expect(axes.from([0.25, 0.75, 1, 0])).toEqual({ [MODE]: { dark: 0.25, light: 0.75 }, 'look.density': { compact: 1, roomy: 0 } });
  });

  it('reads a store at a point between two options, as an animation over the axes passes it', () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: [['gap', { $by: MODE, $in: { dark: 4, light: 8 } }]] });
    const store = createPrefsStore(SCHEMA, cache);
    const mode = createWeightAxes({ [MODE]: ['dark', 'light'] });
    expect(store.get('gap', { weights: mode.from([0.25, 0.75]) })).toBe(7);
  });

  it('keeps a selector the weights leave out left out, so it reads its own option', () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: [['gap', { $by: MODE, $in: { dark: 12 } }]] });
    const store = createPrefsStore(SCHEMA, cache);
    const weights = axes.from(axes.to({ 'look.density': { roomy: 1 } }));
    expect(weights).toEqual({ 'look.density': { compact: 0, roomy: 1 } });
    expect(store.get('gap', { weights })).toBe(12);
  });

  it('keeps a selector or option named like an Object.prototype member as data', () => {
    const axes = createWeightAxes(JSON.parse('{"__proto__": ["toString"]}') as Record<string, string[]>);
    const weights = axes.from([0.5]);
    expect(Object.getPrototypeOf(weights)).toBe(Object.prototype);
    expect(Object.hasOwn(weights, '__proto__')).toBe(true);
    expect(axes.to(weights)).toEqual([0.5]);
    expect(createWeightAxes({ a: ['constructor'] }).to({ a: {} })).toEqual([0]);
  });

  it('gives each axis its selector and option as its path, so a dot in either does not join them to another', () => {
    const dotted = createWeightAxes({ mode: ['grid.compact'], 'mode.grid': ['roomy'] });
    expect(dotted.names).toEqual(['mode.grid.compact', 'mode.grid.roomy']);
    expect(dotted.paths).toEqual([['mode', 'grid.compact'], ['mode.grid', 'roomy']]);
  });
});
