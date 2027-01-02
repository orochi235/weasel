import { describe, expect, it } from 'vitest';
import { type PrefLeaf, type PrefParentOf, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { at, gates, LOOK, make, nested, numberOf, SHARED, usual } from './store.origin.fixture';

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

describe('origin of a selector', () => {
  it('reads back as it was read, with the selector itself in at', () => {
    const { store } = make(nested());
    for (const option of ['light', PREF_ELSE]) {
      const read = { at: { 'look.mode': option } };
      const origin = store.origin('look.mode', read);
      expect(origin).toEqual({ from: 'default', at: { 'look.mode': option } });
      expect(store.get('look.mode', { at: origin.at })).toBe(store.get('look.mode', read));
    }
    expect(store.origin('look.mode', { at: { 'look.mode': 'zz' } })).toEqual({ from: 'default', at: {} });
    store.set('look.mode', 'light');
    expect(store.origin('look.mode', { at: { 'look.mode': 'types' } })).toEqual({ from: 'value', at: { 'look.mode': 'types' } });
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
    const own = (n: number) => ({ $by: 'where', $in: { weasel: n, 'weasel/ui': n + 1, onto: n + 2 } });
    const { store } = make(nested(), [['max', { $by: 'look.mode', $in: { types: own(1) }, $else: own(5) }]]);
    store.set('max', 9, { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true });
    // `types` is below the shared value, so what it holds at `weasel` and below goes too.
    expect(store.scope('max')).toEqual({
      $by: 'look.mode', $in: { types: { $by: 'where', $in: { onto: 3 } } }, $else: { $by: 'where', $in: { weasel: 9, onto: 7 } },
    });
    store.reset('max', { at: { 'look.mode': PREF_ELSE, where: PREF_ELSE }, cascade: true });
    expect(store.isSet('max')).toBe(false);
  });

  it('leaves a value below that also stands for options out of its reach', () => {
    const { store } = make(nested(), [['max', {
      $by: 'look.mode', $in: { types: 7 }, $else: { $by: 'where', $in: { weasel: 20, 'weasel/ui': 8 }, $else: 3 },
    }]]);
    const there = { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true };
    store.set('max', 9, there);
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: { types: 7 }, $else: { $by: 'where', $in: { weasel: 9 }, $else: 3 } });
    store.reset('max', there);
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: { types: 7 }, $else: { $by: 'where', $in: {}, $else: 3 } });
    // With `where` left out, or at its shared value, the whole of `types` is in reach.
    store.set('max', 5, { at: { 'look.mode': PREF_ELSE }, cascade: true });
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: {}, $else: { $by: 'where', $in: {}, $else: 5 } });
  });

  describe('puts back whole an option below that a selector not named splits', () => {
    const at12 = { ...at('weasel'), cascade: true };
    const inner = (list?: string[]) => nested({ scopes: [{ selector: 'where' }, { selector: 'look.mode', ...(list && { overrides: list }) }] });
    const held = (ui: unknown) => ({ $by: 'where', $in: { weasel: 20, 'weasel/ui': ui }, $else: 3 });
    const split = { $by: 'look.mode', $in: { types: 1 }, $else: 8 };

    it.each([
      ['closed', inner(['types']), split],
      ['open', inner(), split],
      ['holding no option apart', inner(), { $by: 'look.mode', $in: {}, $else: 8 }],
      ['holding nothing', inner(), { $by: 'look.mode', $in: {} }],
    ])('%s', (_, schema, ui) => {
      const { store } = make(schema, [['max', held(ui)]]);
      store.set('max', 12, at12);
      expect(store.scope('max')).toEqual({ $by: 'where', $in: { weasel: 12 }, $else: 3 });
      const again = make(schema, [['max', held(ui)]]).store;
      again.reset('max', at12);
      expect(again.scope('max')).toEqual({ $by: 'where', $in: {}, $else: 3 });
    });

    it('the other way round', () => {
      const stored = { $by: 'look.mode', $in: { types: { $by: 'where', $in: { weasel: 1 }, $else: 7 } }, $else: 3 };
      const { store } = make(nested(), [['max', stored]]);
      const there = { at: { 'look.mode': PREF_ELSE }, cascade: true };
      store.set('max', 5, there);
      expect(store.get('max', { at: { 'look.mode': 'types', where: 'onto' } })).toBe(5);
      expect(store.get('max', { at: { 'look.mode': 'types', where: 'weasel' } })).toBe(5);
      const again = make(nested(), [['max', stored]]).store;
      again.reset('max', there);
      expect(again.isSet('max')).toBe(false);
    });
  });

  it('follows both selectors at names through a split by one no longer declared', () => {
    const schema = gates({
      look: LOOK, old: { kind: 'enum', name: 'Old', description: '', default: 'x', options: ['x', 'y'].map((value) => ({ value, label: value })) } as PrefLeaf,
      max: numberOf({ scopes: [{ selector: 'look.mode' }, { selector: 'where' }] }),
    });
    const there = { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true };
    const types = (y: object) => ({ $by: 'look.mode', $in: { types: { $by: 'old', $in: { x: { $by: 'where', $in: { weasel: 1 } }, y } } }, $else: 3 });
    const { store } = make(schema, [['max', types({ $by: 'where', $in: { 'weasel/ui': 2, onto: 4 } })]]);
    store.reset('max', there);
    expect(store.scope('max')).toEqual({ $by: 'look.mode', $in: { types: { $by: 'old', $in: { y: { $by: 'where', $in: { onto: 4 } } } } }, $else: 3 });
    // With nothing left of its split, `types` follows again.
    const emptied = make(schema, [['max', types({ $by: 'where', $in: { 'weasel/ui': 2 } })]]).store;
    emptied.reset('max', there);
    expect(emptied.scope('max')).toEqual({ $by: 'look.mode', $in: {}, $else: 3 });
  });

  it('has an option below follow again once its split holds nothing', () => {
    const { store } = make(nested(), [['max', { $by: 'look.mode', $in: { types: { $by: 'where', $in: { 'weasel/ui': 1 } } }, $else: 3 }]]);
    store.set('max', 9, { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true });
    expect(store.get('max', { at: { 'look.mode': 'types', where: 'weasel/ui' } })).toBe(9);
  });

  it('has an option below hold what defaultScope gives it once its split holds nothing', () => {
    const given = { $by: 'look.mode', $in: { types: 6 } };
    const { store } = make(nested({ defaultScope: given }), [
      ['max', { $by: 'look.mode', $in: { types: { $by: 'where', $in: { weasel: 1 } } }, $else: 3 }],
    ]);
    store.set('max', 9, { at: { 'look.mode': PREF_ELSE, where: 'weasel' }, cascade: true });
    expect(store.get('max', { at: { 'look.mode': 'types', where: 'weasel' } })).toBe(6);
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
