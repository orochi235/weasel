import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { type PrefGroup, type PrefLeaf, type PrefLineage, type PrefParentOf, type PrefSelection, PREF_ELSE, registerPrefKind } from '@weasel-js/prefs-schema';
import { emptyRecord, recordValue } from './stamp';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';

const byLastSlash: PrefParentOf = (id) => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined);
const WHERE: PrefLineage = { where: byLastSlash };
const at = (where: string) => ({ at: { where } });
const SHARED = at(PREF_ELSE);

const numberOf = (extra: object = {}): PrefLeaf =>
  ({ kind: 'number', name: 'N', description: '', default: 40, scopes: [{ selector: 'where' }], ...extra }) as PrefLeaf;
const gates = (children: Record<string, PrefLeaf | PrefGroup>): PrefGroup => ({ name: 'Gates', admits: ['where'], children });

function make(schema: PrefGroup, initial: [string, unknown][] = [], lineage: PrefLineage | undefined = WHERE) {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
  const store = createPrefsStore(schema, cache, undefined, undefined, 0, undefined, lineage) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { cache, store, heard };
}

/** 20 at `weasel` and 8 at `weasel/ui`, over a default of 40. */
const usual = (extra: object = {}) => make(gates({ max: numberOf(extra) }), [['max', { $by: 'where', $in: { weasel: 20, 'weasel/ui': 8 } }]]);

const LOOK: PrefGroup = {
  name: 'Look',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'dark',
      options: ['dark', 'light', 'types'].map((value) => ({ value, label: value })),
    } as PrefLeaf,
  },
};
/** A pref split by a closed selector of the schema's and then by one the app names. */
const nested = (extra: object = {}): PrefGroup =>
  gates({ look: LOOK, max: numberOf({ scopes: [{ selector: 'look.mode', overrides: ['types'] }, { selector: 'where' }], ...extra }) });

describe('origin', () => {
  it('names who supplied it', () => {
    const { store } = usual();
    expect(store.origin('max', at('weasel/ui/Slider'))).toEqual({ from: 'value', at: { where: 'weasel/ui' } });
    expect(store.origin('max', at('onto'))).toEqual({ from: 'default', at: { where: PREF_ELSE } });
    store.set('max', 5, SHARED);
    expect(store.origin('max', at('onto'))).toEqual({ from: 'value', at: { where: PREF_ELSE } });
    expect(store.origin('max')).toEqual({ from: 'value', at: { where: PREF_ELSE } });
  });

  it('answers for each of two selectors', () => {
    const { store } = make(nested());
    store.set('max', 20, { at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    expect(store.origin('max', at('weasel/ui'))).toEqual({ from: 'value', at: { 'look.mode': PREF_ELSE, where: 'weasel' } });
    store.set('max', 7, { at: { 'look.mode': 'types' } });
    expect(store.origin('max', { at: { 'look.mode': 'types', where: 'weasel/ui' } })).toEqual({ from: 'value', at: { 'look.mode': 'types', where: PREF_ELSE } });
  });

  it('tells a value the schema gives from one stored, before the first write and after', () => {
    const { store } = usual();
    const given = make(gates({ max: numberOf({ defaultScope: { $by: 'where', $in: { weasel: 20 } } }) })).store;
    expect(given.origin('max', at('weasel/ui'))).toEqual({ from: 'proposed', at: { where: 'weasel' } });
    given.set('max', 3, at('onto'));
    expect(given.origin('max', at('weasel/ui'))).toEqual({ from: 'proposed', at: { where: 'weasel' } });
    expect(given.origin('max', at('onto')).from).toBe('value');
    expect(store.origin('max', at('weasel')).from).toBe('value');
    const listed = make(gates({ max: numberOf({ scopes: [{ selector: 'where', overrides: { weasel: 9 } }] }) })).store;
    expect(listed.origin('max', at('weasel/ui'))).toEqual({ from: 'proposed', at: { where: 'weasel' } });
  });

  it('says auto of a pref that is auto, and value of one pinned empty', () => {
    const { store } = make(gates({ max: numberOf({ default: undefined, clearable: true, auto: { on: true, value: 3 } }) }));
    expect(store.origin('max', at('weasel'))).toEqual({ from: 'auto', at: { where: PREF_ELSE } });
    store.setAuto('max', false);
    expect(store.origin('max', at('weasel'))).toEqual({ from: 'value', at: { where: PREF_ELSE } });
    store.set('max', undefined as never);
    expect(store.origin('max', at('weasel')).from).toBe('value');
  });

  it('answers for a pref no selector splits', () => {
    const { store } = make(gates({ plain: numberOf({ scopes: undefined }) }));
    expect(store.origin('plain', at('weasel'))).toEqual({ from: 'default', at: {} });
    store.set('plain', 1);
    expect(store.origin('plain')).toEqual({ from: 'value', at: {} });
    expect(store.origin('nothing')).toEqual({ from: 'default', at: {} });
  });

  it('takes ids that name something every object has', () => {
    const { store } = make(gates({ max: numberOf() }));
    store.set('max', 1, at('__proto__'));
    const origin = store.origin('max', at('__proto__/a'));
    expect([origin.from, origin.at.where]).toEqual(['value', '__proto__']);
    expect(store.origin('max', at('constructor'))).toEqual({ from: 'default', at: { where: PREF_ELSE } });
    expect(store.overrides('max', 'where', SHARED)).toEqual(['__proto__']);
    store.reset('max', at('constructor'));
    expect(store.get('max', at('__proto__'))).toBe(1);
    store.reset('max', at('__proto__'));
    expect(store.isSet('max')).toBe(false);
  });
});

describe('overrides', () => {
  it('lists those below', () => {
    const { store } = usual();
    expect(store.overrides('max', 'where', at('weasel'))).toEqual(['weasel/ui']);
    expect(store.overrides('max', 'where', SHARED)).toEqual(['weasel', 'weasel/ui']);
    expect(store.overrides('max', 'where')).toEqual(['weasel', 'weasel/ui']);
    expect(store.overrides('max', 'where', at('weasel/ui'))).toEqual([]);
    expect(store.overrides('max', 'else', SHARED)).toEqual([]);
  });

  it('still lists an id the app dropped', () => {
    const known: PrefParentOf = (id) => (id === 'weasel/ui' ? 'weasel' : undefined);
    const { store } = make(gates({ max: numberOf() }), [['max', { $by: 'where', $in: { gone: 1, 'weasel/ui': 2 } }]], { where: known });
    expect(store.overrides('max', 'where', SHARED)).toEqual(['gone', 'weasel/ui']);
  });

  it('lists stored ones, then those the schema gives', () => {
    const { store } = make(gates({
      max: numberOf({ scopes: [{ selector: 'where', overrides: { a: 1, b: 2, c: 3 } }], defaultScope: { $by: 'where', $in: { b: 9 } } }),
    }));
    expect(store.overrides('max', 'where', SHARED)).toEqual(['b', 'a', 'c']);
    store.set('max', 5, at('c'));
    expect(store.overrides('max', 'where', SHARED)).toEqual(['c', 'b', 'a']);
  });

  it('reads the split the other selectors lead to', () => {
    const { store } = make(nested(), [['max', { $by: 'look.mode', $in: { types: 7 }, $else: { $by: 'where', $in: { weasel: 20 } } }]]);
    expect(store.overrides('max', 'where', SHARED)).toEqual(['weasel']);
    expect(store.overrides('max', 'where', { at: { 'look.mode': 'types' } })).toEqual([]);
    expect(store.overrides('max', 'look.mode', { at: { 'look.mode': PREF_ELSE } })).toEqual(['types']);
  });
});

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
    store.reset('max', { at: { 'look.mode': 'types' } });
    expect(store.get('max', at('weasel'))).toBe(20);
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

describe('cascade', () => {
  it('clears below in one change', () => {
    const { store, heard } = usual();
    store.set('max', 6, at('onto'));
    store.set('max', 7, at('weasel/ui/Slider'));
    heard.length = 0;
    store.set('max', 12, { ...at('weasel'), cascade: true });
    expect(store.get('max', at('weasel/ui'))).toBe(12);
    expect(heard).toHaveLength(1);
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { onto: 6, weasel: 12 } });
  });

  it('at the shared value clears every option but what the schema gives', () => {
    const { store } = make(gates({ max: numberOf({ defaultScope: { $by: 'where', $in: { weasel: 20 } } }) }));
    store.set('max', 1, at('weasel'));
    store.set('max', 2, at('onto'));
    store.set('max', 3, { ...SHARED, cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { weasel: 20 }, [PREF_ELSE]: 3 });
  });

  it('applies along the selectors at names', () => {
    const own = (n: number) => ({ $by: 'where', $in: { weasel: n, 'weasel/ui': n + 1 } });
    const { store } = make(nested(), [['max', { $by: 'look.mode', $in: { types: own(1) }, $else: own(5) }]]);
    store.set('max', 9, { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true });
    // `types` is below the shared value, so what it holds at `weasel` and below goes too, and with that its whole split.
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: {}, $else: { $by: 'where', $in: { weasel: 9 } } });
    store.set('max', 4, { at: { 'look.mode': 'types', where: 'onto' } });
    store.reset('max', { at: { 'look.mode': PREF_ELSE }, cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: {}, $else: { $by: 'where', $in: { weasel: 9 } } });
  });

  it('clears the option written, and those below, where the value is none', () => {
    const { store } = usual({ clearable: true });
    store.set('max', 6, at('onto'));
    store.set('max', undefined as never, { ...at('weasel'), cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { onto: 6 } });
  });

  it('on reset puts the option and every one below back', () => {
    const { store } = usual();
    store.set('max', 6, at('onto'));
    store.reset('max', { ...at('weasel'), cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { onto: 6 } });
  });

  it('below an option a closed list leaves out, clears what follows it', () => {
    const { store } = usual({ scopes: [{ selector: 'where', overrides: ['weasel', 'weasel/ui/Slider'] }] });
    store.set('max', 1, at('weasel/ui/Slider'));
    store.reset('max', { ...at('weasel/ui'), cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { weasel: 20 } });
  });

  it('reaches every option of a selector with no parents at the shared value, and none below another', () => {
    const { store } = make(gates({ max: numberOf() }), [['max', { $by: 'where', $in: { a: 1, 'a/b': 2 } }]], {});
    store.set('max', 3, { ...at('a'), cascade: true });
    expect(store.get('max', at('a/b'))).toBe(2);
    store.set('max', 4, { ...SHARED, cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: {}, [PREF_ELSE]: 4 });
  });
});

it('reset() with no at is as before', () => {
  const { store, cache } = usual();
  expect(store.resetReading('max', undefined)).toEqual({ value: 40, origin: { from: 'default', at: { where: PREF_ELSE } } });
  expect(store.isAtReset('max')).toBe(false);
  store.reset('max');
  expect(cache.has('max')).toBe(false);
  expect(store.isAtReset()).toBe(true);
  store.set('max', 2);
  expect(recordValue(cache.get('max'))).toEqual({ $by: 'where', $in: {}, [PREF_ELSE]: 2 });
  store.reset();
  expect(store.isSet('max')).toBe(false);
});
