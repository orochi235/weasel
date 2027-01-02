import { describe, expect, it, vi } from 'vitest';
import { type PrefSelection, type PrefValueBase, PREF_ELSE, registerPrefKind } from '@weasel-js/prefs-schema';
import { emptyRecord, recordValue } from './stamp';
import { at, gates, LOOK, make, nested, numberOf, SHARED, usual } from './store.origin.fixture';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'scope-reset-gauge': PrefValueBase<'scope-reset-gauge', number> }
}

describe('reset at an option', () => {
  it('follows the parent again', () => {
    const { store } = usual();
    expect(store.isAtReset('max', at('weasel/ui'))).toBe(false);
    expect(store.resetReading('max', at('weasel/ui'))).toEqual({ value: 20, origin: { from: 'value', at: { where: 'weasel' } } });
    store.reset('max', at('weasel/ui'));
    expect(store.get('max', at('weasel/ui'))).toBe(20);
    expect(store.isAtReset('max', at('weasel/ui'))).toBe(true);
    expect(store.get('max', at('weasel'))).toBe(20);
    expect(store.isAtReset('max', at('weasel'))).toBe(false);
  });

  it("at $else leaves every option's own value", () => {
    const { store } = usual();
    store.set('max', 5, SHARED);
    store.reset('max', SHARED);
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { weasel: 20, 'weasel/ui': 8 } });
    expect(store.get('max', at('onto'))).toBe(40);
  });

  it('of the last value deletes the record', () => {
    const { store, cache } = usual();
    store.reset('max', at('weasel'));
    store.reset('max', at('weasel/ui'));
    expect(cache.has('max')).toBe(false);
    expect(store.isSet('max')).toBe(false);
    const two = make(nested());
    two.store.set('max', 3, { at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    two.store.reset('max', { at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    expect(two.store.isSet('max')).toBe(false);
  });

  it('never pins a clearable pref empty', () => {
    const { store } = make(gates({ max: numberOf({ clearable: true }) }));
    store.set('max', 3, at('weasel'));
    store.reset('max', at('weasel'));
    expect(store.isSet('max')).toBe(false);
    expect(store.get('max', at('weasel'))).toBe(40);
  });

  it('puts back the shared value of a pref pinned empty, and leaves the options alone', () => {
    const { store } = make(gates({ max: numberOf({ clearable: true }) }), [['max', emptyRecord(0)]]);
    expect(store.isAtReset('max', at('weasel'))).toBe(true);
    store.reset('max', at('weasel'));
    expect(store.get('max', at('weasel'))).toBeUndefined();
    expect(store.resetReading('max', SHARED)).toEqual({ value: 40, origin: { from: 'default', at: { where: PREF_ELSE } } });
    store.reset('max', SHARED);
    expect(store.isSet('max')).toBe(false);
  });

  it('leaves a pref that starts auto pinned', () => {
    const { store } = make(gates({ max: numberOf({ auto: { on: true, value: 3 } }) }));
    store.reset('max', at('weasel'));
    expect(store.isAuto('max')).toBe(true);
    expect(store.isAtReset('max', SHARED)).toBe(true);
    store.set('max', 9, at('weasel'));
    store.reset('max', { ...SHARED, cascade: true });
    expect(store.isAuto('max')).toBe(false);
    expect(store.get('max', at('weasel'))).toBe(40);
    store.reset('max');
    expect(store.isAuto('max')).toBe(true);
  });

  it('returns to what defaultScope gives the option', () => {
    const { store } = make(gates({ max: numberOf({ defaultScope: { $by: 'where', $in: { weasel: 20 }, [PREF_ELSE]: 6 } }) }));
    store.set('max', 1, at('weasel'));
    store.set('max', 2, SHARED);
    expect(store.resetReading('max', at('weasel'))).toEqual({ value: 20, origin: { from: 'proposed', at: { where: 'weasel' } } });
    store.reset('max', at('weasel'));
    expect(store.get('max', at('weasel'))).toBe(20);
    expect(store.origin('max', at('weasel')).from).toBe('proposed');
    expect(store.get('max', SHARED)).toBe(2);
    store.reset('max', SHARED);
    expect(store.isSet('max')).toBe(false);
  });

  it('gives an option back what defaultScope gives it where the record holds nothing for it', () => {
    const { store } = make(gates({ max: numberOf({ defaultScope: { $by: 'where', $in: { weasel: 20, onto: 4 } } }) }), [['max', { $by: 'where', $in: {} }]]);
    store.reset('max', at('weasel'));
    expect([store.get('max', at('weasel')), store.get('max', at('onto'))]).toEqual([20, 40]);
  });

  it('at an option a closed list leaves out changes nothing', () => {
    const { store, cache, heard } = usual({ scopes: [{ selector: 'where', overrides: ['weasel', 'onto'] }] });
    store.set('max', 11, at('weasel'));
    const record = cache.get('max');
    heard.length = 0;
    expect(store.isAtReset('max', at('weasel/ui'))).toBe(true);
    store.reset('max', at('weasel/ui'));
    expect(cache.get('max')).toBe(record);
    expect(heard).toEqual([]);
  });

  it('leaves alone a value another selector holds, unless at names that one', () => {
    const { store } = make(nested(), [['max', { $by: 'look.mode', $in: { types: 7 }, $else: { $by: 'where', $in: { weasel: 20 } } }]]);
    store.set('look.mode', 'types' as never);
    for (const where of ['weasel', PREF_ELSE]) {
      store.reset('max', at(where));
      expect(store.get('max')).toBe(7);
    }
    store.reset('max', { at: { 'look.mode': 'types', where: 'weasel' } });
    expect(store.get('max', at('onto'))).toBe(7);
    store.reset('max', { at: { 'look.mode': 'types' } });
    expect(store.get('max', at('weasel'))).toBe(20);
  });

  it("puts an option back to its schema's value within a value another selector holds whole", () => {
    const given = { $by: 'look.mode', $in: { types: { $by: 'where', $in: { weasel: 6 } } } };
    const { store } = make(nested({ defaultScope: given }), [['max', { $by: 'look.mode', $in: { types: 7 } }]]);
    store.reset('max', { at: { 'look.mode': 'types', where: 'weasel' } });
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: { types: { $by: 'where', $in: { weasel: 6 }, $else: 7 } } });
  });

  it('has the current option of a selector not named follow again once its own split is empty', () => {
    const { store } = make(nested(), [
      ['look.mode', 'types'], ['max', { $by: 'look.mode', $in: { types: { $by: 'where', $in: {}, $else: 1 } }, $else: 3 }],
    ]);
    store.reset('max', SHARED);
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: {}, $else: 3 });
  });

  it("keeps another option's stored value the schema has no option for now", () => {
    const kept = { $by: 'look.mode', $in: { dark: 1, removed: 3 } };
    const { store, cache } = make(nested({ scopes: [{ selector: 'look.mode' }] }), [['max', kept]]);
    store.reset('max', { at: { 'look.mode': 'dark' } });
    expect(recordValue(cache.get('max'))).toEqual({ $by: 'look.mode', $in: { removed: 3 } });
  });

  it('puts an option of a plain value back to what its list proposes', () => {
    const { store } = make(gates({ max: numberOf({ scopes: [{ selector: 'where', overrides: { weasel: 9, onto: 5 } }] }) }), [['max', 7]]);
    expect(store.get('max', at('weasel'))).toBe(7);
    store.reset('max', at('weasel'));
    expect(['weasel', 'onto', 'other'].map((where) => store.get('max', at(where)))).toEqual([9, 7, 7]);
  });

  it('changes nothing of an option that reads the shared value of defaultScope over what its list proposes', () => {
    const { store } = make(nested({
      scopes: [{ selector: 'look.mode' }, { selector: 'where', overrides: { weasel: 9, onto: 5 } }],
      defaultScope: { $by: 'look.mode', $in: {}, [PREF_ELSE]: 2 },
    }));
    const shared = (where: string) => ({ at: { 'look.mode': PREF_ELSE, where } });
    expect(store.get('max', shared('weasel'))).toBe(2);
    expect(store.resetReading('max', shared('weasel')).value).toBe(2);
    store.set('max', 7, shared('onto'));
    expect(store.origin('max', shared('weasel')).from).toBe('proposed');
    expect(store.isAtReset('max', shared('weasel'))).toBe(true);
    store.reset('max', shared('onto'));
    expect(store.get('max', shared('onto'))).toBe(2);
  });

  it('does nothing where at names no option a selector has', () => {
    const { store } = make(nested(), [['max', 7]]);
    for (const none of [{}, { 'look.mode': 'zz' }, { other: 'a' }] as PrefSelection[]) {
      store.reset('max', { at: none, cascade: true });
      expect(store.get('max')).toBe(7);
      expect(store.isAtReset('max', { at: none })).toBe(true);
      expect(store.resetReading('max', { at: none }).value).toBe(7);
    }
  });
});

describe('reset of a value stored in another shape', () => {
  /** Split by `look.mode`, which the pref no longer declares, and within that by `where`. */
  const legacy = { $by: 'look.mode', $in: { dark: 1 }, $else: { $by: 'where', $in: { weasel: 2 }, $else: 3 } };
  const open = (extra: object = {}) => {
    const opened = make(gates({ look: LOOK, max: numberOf(extra) }), [['max', legacy]]);
    opened.store.set('look.mode', 'light');
    return opened;
  };

  it('puts back an option within a split by a selector no longer declared', () => {
    const { store } = open();
    expect(store.origin('max', at('weasel'))).toEqual({ from: 'value', at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    expect(store.isAtReset('max', at('weasel'))).toBe(false);
    expect(store.resetReading('max', at('weasel')).value).toBe(3);
    store.reset('max', at('weasel'));
    expect(store.scope('max')).toEqual({ ...legacy, $else: { $by: 'where', $in: {}, $else: 3 } });
  });

  it('puts back the shared value and keeps the rest', () => {
    const { store } = open();
    store.reset('max', SHARED);
    expect(store.scope('max')).toEqual({ ...legacy, $else: { $by: 'where', $in: { weasel: 2 } } });
  });

  it('leaves alone what an option of that selector holds, unless at names it', () => {
    const { store } = open();
    store.set('look.mode', 'dark');
    store.reset('max', SHARED);
    expect(store.scope('max')).toEqual(legacy);
    store.reset('max', { at: { 'look.mode': 'dark', where: PREF_ELSE } });
    expect(store.scope('max')).toEqual({ ...legacy, $in: {} });
  });

  it('puts back what a list proposes, and leaves the record readable', () => {
    const { store } = open({ scopes: [{ selector: 'where', overrides: { weasel: 9, onto: 5 } }] });
    store.reset('max', at('weasel'));
    expect(store.scope('max')).toEqual({ ...legacy, $else: { $by: 'where', $in: {}, $else: 3 } });
    expect([store.get('max', at('weasel')), store.get('max', at('other'))]).toEqual([9, 3]);
    expect(store.get('max', { at: { 'look.mode': 'dark' } })).toBe(1);
  });

  it('puts back an option of a value split in the other order', () => {
    const swapped = { $by: 'where', $in: { weasel: { $by: 'look.mode', $in: { types: 1 }, $else: 2 } }, $else: 3 };
    const given = { $by: 'look.mode', $in: { types: 4 }, $else: { $by: 'where', $in: { weasel: 6 }, $else: 8 } };
    const both = { scopes: [{ selector: 'look.mode' }, { selector: 'where' }] };
    const there = { at: { 'look.mode': 'types', where: 'weasel' } };
    const { store } = make(nested(both), [['max', swapped]]);
    store.reset('max', there);
    expect(store.scope('max')).toEqual({ ...swapped, $in: { weasel: { $by: 'look.mode', $in: {}, $else: 2 } } });
    const split = make(nested({ ...both, defaultScope: given }), [['max', swapped]]).store;
    split.reset('max', { at: { 'look.mode': PREF_ELSE, where: PREF_ELSE } });
    expect(split.scope('max')).toEqual({ ...swapped, $else: 8 });
    split.reset('max', { at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    expect(split.scope('max')).toEqual({ $by: 'where', $in: { weasel: { $by: 'look.mode', $in: { types: 1 }, $else: 6 } }, $else: 8 });
  });
});

describe('reset of a value split in another order than its defaultScope', () => {
  const both = { scopes: [{ selector: 'look.mode' }, { selector: 'where' }] };

  it('cascades to what the defaultScope gives an option below', () => {
    const given = { $by: 'look.mode', $in: {}, $else: { $by: 'where', $in: { 'weasel/ui': 6 }, $else: 8 } };
    const { store } = make(nested({ ...both, defaultScope: given }), [['max', { $by: 'where', $in: { weasel: 2 }, $else: 3 }]]);
    store.reset('max', { at: { where: 'weasel' }, cascade: true });
    expect([store.get('max', at('weasel')), store.get('max', at('weasel/ui'))]).toEqual([3, 6]);
  });

  it('leaves nothing more to put back', () => {
    const lists = { scopes: [{ selector: 'where' }, { selector: 'look.mode', overrides: { types: 4 } }] };
    const given = { $by: 'where', $in: { weasel: { $by: 'look.mode', $in: { types: 5 }, $else: 6 } }, $else: 0 };
    const { store } = make(nested({ ...lists, defaultScope: given }), [['max', 3]]);
    const there = { at: { 'look.mode': 'types' } };
    store.reset('max', there);
    expect(store.isAtReset('max', there)).toBe(true);
    expect(store.get('max', { at: { 'look.mode': 'types', where: 'weasel' } })).toBe(store.get('max', there));
  });

  it('has an option follow again once its own split holds only what no read reaches', () => {
    const split = { $by: 'look.mode', $in: { removed: 1 }, $else: 2 };
    const both = { scopes: [{ selector: 'where' }, { selector: 'look.mode' }] };
    const { store } = make(nested(both), [['max', { $by: 'where', $in: { weasel: split }, $else: 3 }]]);
    const there = { at: { where: 'weasel', 'look.mode': PREF_ELSE } };
    store.reset('max', there);
    expect(store.get('max', there)).toBe(3);
    expect(store.isAtReset('max', there)).toBe(true);
  });

  it('of a cascade leaves alone what does not follow an option of a selector no longer declared', () => {
    const stored = { $by: 'look.mode', $in: { light: { $by: 'where', $in: { weasel: 1 } } }, $else: 5 };
    const { store } = make(gates({ look: LOOK, max: numberOf() }), [['max', stored]]);
    store.reset('max', { at: { 'look.mode': 'types', where: PREF_ELSE }, cascade: true });
    expect(store.scope('max')).toMatchObject({ $by: 'look.mode', $in: { light: stored.$in.light } });
    expect(store.get('max', { at: { 'look.mode': 'types' } })).toBe(40);
  });

  it('has an option follow again where only a list of another selector proposes values', () => {
    const lists = { scopes: [{ selector: 'where', overrides: { onto: 5 } }, { selector: 'look.mode' }] };
    const { store } = make(nested(lists), [['max', { $by: 'look.mode', $in: { types: 1 }, $else: 3 }]]);
    const there = { at: { 'look.mode': 'types' } };
    store.reset('max', there);
    expect(store.get('max', there)).toBe(3);
  });
});

describe('reset of a group at an option', () => {
  const schema = gates({ g: { name: 'G', children: { max: numberOf(), min: numberOf(), plain: numberOf({ scopes: undefined }) } } });

  it('skips prefs at does not reach, and tells once', () => {
    const { store, heard } = make(schema);
    for (const path of ['g.max', 'g.min', 'g.plain']) store.set(path, 3, at('weasel'));
    heard.length = 0;
    expect(store.isAtReset('g', at('weasel'))).toBe(false);
    store.reset('g', at('weasel'));
    expect(heard.map((changes) => changes.map(({ path }) => path))).toEqual([['g.max', 'g.min']]);
    expect(store.get('g.plain')).toBe(3);
    expect(store.isAtReset('g', at('weasel'))).toBe(true);
    expect(store.isAtReset('g')).toBe(false);
  });

  it('writes nothing where the check of a kind the app registered throws for one of them', () => {
    let throws = false;
    registerPrefKind('scope-reset-gauge', {
      check: (stored) => {
        if (throws) throw new Error('no');
        return stored;
      },
    });
    const { store } = make(gates({ a: numberOf(), b: numberOf({ kind: 'scope-reset-gauge' }) }));
    for (const path of ['a', 'b']) {
      store.set(path, 1, at('weasel'));
      store.set(path, 2, at('onto'));
    }
    expect(store.get('b', at('onto'))).toBe(2);
    throws = true;
    expect(() => store.reset('', at('weasel'))).toThrow('no');
    throws = false;
    expect(store.get('a', at('weasel'))).toBe(1);
  });

  it('warns of a write to a closed store', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store } = make(schema);
    await store.close();
    store.reset('g', at('weasel'));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
