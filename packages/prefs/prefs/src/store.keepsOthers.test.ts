import { describe, expect, it } from 'vitest';
import { PREF_ELSE, type PrefLeaf } from '@weasel-js/prefs-schema';
import { emptyRecord, recordValue } from './stamp';
import { alone, make, mode, scoped, where } from './store.layerWrites.fixture';
import { group, MODE, number } from './store.notices.fixture';

const shared = { at: { where: PREF_ELSE } };
const ids = ['ui', 'core', PREF_ELSE];

describe('writing or resetting one option of a pref left empty', () => {
  const open = (extra: object = {}, records: Record<string, unknown> = { n: emptyRecord(0) }) => {
    const { store, cache } = alone(group({ n: scoped({ default: 99, clearable: true, ...extra }) }), records);
    return { store, held: () => recordValue(cache.get('n')), reads: () => ids.map((id) => store.get('n', { at: { where: id } })) };
  };

  it('keeps every other option empty', () => {
    const { store, held, reads } = open({}, {});
    store.set('n', undefined, shared);
    expect(reads()).toEqual([undefined, undefined, undefined]);
    store.set('n', 5, { at: { where: 'ui' } });
    expect([reads(), held()]).toEqual([[5, undefined, undefined], where({ ui: 5 }, null)]);
    store.reset('n', { at: { where: 'ui' } });
    expect(reads()).toEqual([undefined, undefined, undefined]);
    store.reset('n', shared);
    expect([reads(), store.isSet('n')]).toEqual([[99, 99, 99], false]);
  });

  it('lets the options follow a value written at the shared one', () => {
    const { store, reads } = open();
    store.set('n', 5, shared);
    expect(reads()).toEqual([5, 5, 5]);
  });

  it('keeps an option empty that a list proposes a value for, or the split default gives one', () => {
    const list = open({ scopes: [{ selector: 'where', overrides: { ui: 1, core: 2 } }] });
    list.store.set('n', 5, { at: { where: 'ui' } });
    expect(list.reads()).toEqual([5, undefined, undefined]);
    const given = open({ defaultScope: where({ core: 6 }, 7) });
    given.store.set('n', 5, { at: { where: 'ui' } });
    expect(given.reads()).toEqual([5, undefined, undefined]);
  });

  it('keeps them empty when a reset gives the option what the schema has for it', () => {
    const { store, held, reads } = open({ defaultScope: where({ ui: 90, core: 6 }, 7) });
    expect(store.resetReading('n', { at: { where: 'ui' } }).value).toBe(90);
    store.reset('n', { at: { where: 'ui' } });
    expect([reads(), held(), store.isAtReset('n', { at: { where: 'ui' } })]).toEqual([[90, undefined, undefined], where({ ui: 90 }, null), true]);
  });

  it('changes nothing when an option that is empty already is cleared', () => {
    const { store, reads } = open({ scopes: [{ selector: 'where', overrides: { ui: 1, core: 2 } }] });
    store.set('n', undefined, { at: { where: 'ui' } });
    expect(reads()).toEqual([undefined, undefined, undefined]);
  });

  it('keeps them empty in one layer of several', () => {
    for (const extra of [{}, { defaultScope: where({ core: 6 }, 7) }, { scopes: [{ selector: 'where', overrides: { ui: 1, core: 2 } }] }]) {
      const { store } = make(group({ n: scoped({ clearable: true, ...extra }) }), { user: { n: emptyRecord(0) }, shipped: { n: where({ core: 3 }, 4) } });
      store.set('n', 5, { at: { where: 'ui' } });
      expect(ids.map((id) => store.get('n', { at: { where: id } }))).toEqual([5, undefined, undefined]);
      store.reset('n', { at: { where: 'ui' } });
      expect(ids.slice(1).map((id) => store.get('n', { at: { where: id } }))).toEqual([undefined, undefined]);
    }
  });

  it('keeps the others empty where the pref is empty only by having no default', () => {
    const { store, reads } = open({ clearable: false, default: undefined, scopes: [{ selector: 'where', overrides: { ui: 1, core: 2 } }] });
    expect(reads()).toEqual([undefined, undefined, undefined]);
    store.set('n', 5, { at: { where: 'ui' } });
    expect(reads()).toEqual([5, undefined, undefined]);
  });
});

describe('writing or resetting where a split shares nothing', () => {
  const LIST = { selector: 'mode', overrides: { dark: 1, light: 50 } };
  const open = (extra: object = {}, records: Record<string, unknown> = {}) => {
    const n = number({ default: 99, scopes: [{ selector: 'where' }, LIST], defaultScope: where({ ui: 7 }), ...extra }) as PrefLeaf;
    const { store, cache } = alone(group({ mode: MODE, n }), records);
    const at = (id: string, option = PREF_ELSE as string) => ({ at: { where: option, mode: id } });
    return { store, at, held: () => recordValue(cache.get('n')), reads: (option?: string) => ['dark', 'light', PREF_ELSE].map((id) => store.get('n', at(id, option))) };
  };

  it('keeps what each option a list proposes a value for reads now', () => {
    const { store, at, held, reads } = open();
    expect(reads()).toEqual([99, 99, 99]);
    store.set('n', 5, at('dark'));
    expect([reads(), held()]).toEqual([[5, 99, 99], where({ ui: 7 }, mode({ dark: 5, light: 99 }))]);
    expect(reads('ui')).toEqual([7, 7, 7]);
    store.reset('n', at('light'));
    expect(reads()).toEqual([5, 50, 99]);
  });

  it('keeps it from a value written at the shared one', () => {
    const { store, at, reads } = open();
    store.set('n', 5, at(PREF_ELSE));
    expect(reads()).toEqual([99, 99, 5]);
  });

  it('keeps an option of a pref with no default empty, clearable or not', () => {
    const clearable = open({ default: undefined, clearable: true });
    clearable.store.set('n', 5, clearable.at('dark'));
    expect([clearable.reads(), clearable.held()]).toEqual([[5, undefined, undefined], where({ ui: 7 }, mode({ dark: 5, light: null }))]);
    const plain = open({ default: undefined });
    plain.store.set('n', 5, plain.at('dark'));
    expect([plain.reads(), plain.held()]).toEqual([[5, undefined, undefined], where({ ui: 7 }, mode({ dark: 5, light: null }))]);
  });

  it('keeps it when a reset gives the option what the schema has for it', () => {
    const { store, at, reads } = open({ defaultScope: where({ ui: 7 }, mode({ dark: 60 })) }, { n: where({ core: 3 }) });
    expect(reads()).toEqual([99, 99, 99]);
    expect(store.resetReading('n', at('dark')).value).toBe(60);
    store.reset('n', at('dark'));
    expect([reads(), store.isAtReset('n', at('dark'))]).toEqual([[60, 99, 99], true]);
  });

  it('puts every option back in a reset that cascades to them', () => {
    const { store, at, reads } = open({ defaultScope: where({ ui: 7 }, mode({ dark: 60 }, 70)) }, { n: where({ core: 3 }) });
    store.reset('n', { ...at(PREF_ELSE), cascade: ['mode'] });
    expect(reads()).toEqual([60, 50, 70]);
  });

  it('changes nothing at a reset the schema gives nothing for', () => {
    const { store, at, held } = open();
    expect(store.isAtReset('n', at('dark'))).toBe(true);
    store.reset('n', at('dark'));
    expect(held()).toBeUndefined();
  });

  it("gives no option of a selector held apart what the schema gives the option a cascade empties", () => {
    const n = number({ default: 99, scopes: [{ selector: 'mode' }, { selector: 'where' }], defaultScope: mode({ light: 74 }) }) as PrefLeaf;
    const { store } = alone(group({ mode: MODE, n }), { n: mode({ light: where({ 'ui/a': 1 }) }, 1) });
    const reads = () => ['ui/a', 'core', PREF_ELSE].map((where) => store.get('n', { at: { mode: 'light', where } }));
    expect(reads()).toEqual([1, 99, 99]);
    store.reset('n', { at: { mode: PREF_ELSE, where: 'ui' }, cascade: true });
    expect(reads()).toEqual([74, 99, 99]);
    expect(store.isAtReset('n', { at: { mode: PREF_ELSE, where: 'ui' }, cascade: true })).toBe(true);
  });

  it('leaves the others alone in one layer of several, storing none of them', () => {
    const n = number({ default: 99, scopes: [{ selector: 'where' }, LIST], defaultScope: where({ ui: 7 }) });
    const { store, held } = make(group({ mode: MODE, n }));
    store.set('n', 5, { at: { where: PREF_ELSE, mode: 'dark' } });
    expect([store.get('n', { at: { where: PREF_ELSE, mode: 'light' } }), held().user]).toEqual([99, where({}, mode({ dark: 5 }))]);
  });
});
