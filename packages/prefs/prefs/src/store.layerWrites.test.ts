import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREF_ELSE } from '@weasel-js/prefs-schema';
import { LOCKS_RECORD } from './layers';
import { autoRecord, emptyRecord, recordValue } from './stamp';
import { alone, at, make, mode, NAMES, scoped, told, where } from './store.layerWrites.fixture';
import { group, MODE, number } from './store.notices.fixture';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());
const warnings = (): string[] => warn.mock.calls.map(([text]: unknown[]) => String(text));

describe('the layer a write goes to', () => {
  it.each([
    ['the one `writes` names', {}, undefined, 'user'],
    ['the first the leaf lists that can be written', { layers: ['shipped', 'gone', 'project', 'user'] }, undefined, 'project'],
    ['the one it names', {}, 'project', 'project'],
  ])('is %s, and no other changes', (_, extra, layer, target) => {
    const { store, entries } = make(group({ n: number(extra) }), { flags: { m: 1 }, project: { n: 2 }, user: { n: 3 }, shipped: { n: 4 } });
    const before = entries();
    store.set('n', 9, { layer });
    store.set('n', 8, { layer });
    const after = entries();
    for (const name of NAMES) {
      if (name === target) expect(after[name]).toEqual([['n', { $at: 0, value: 8 }]]);
      else expect(after[name]).toEqual(before[name]);
    }
    store.reset('n', { layer });
    expect(entries()[target]).toEqual([]);
  });

  it('is told of once for a batch over two', () => {
    const { store, heard } = make(group({ n: number(), m: number() }));
    store.batch(() => {
      store.set('n', 1, { layer: 'project' });
      store.set('m', 2);
    });
    expect(heard).toEqual([[...told('n', 1), ...told('m', 2)]]);
  });
});

describe('what a write stores in one of several layers', () => {
  const defaultScope = where({ ui: 5, core: 6 }, 1);

  it('is only the option it lands on', () => {
    const schema = group({ n: scoped({ defaultScope }) });
    const { store, held } = make(schema);
    store.set('n', 9, at('ui'));
    expect(held()).toEqual({ user: where({ ui: 9 }) });
    const { store: one, cache } = alone(schema);
    one.set('n', 9, at('ui'));
    expect(recordValue(cache.get('n'))).toEqual(where({ ui: 9, core: 6 }, 1));
  });

  it('copies nothing from another layer or an auto value', () => {
    const schema = group({ n: scoped({ clearable: true, auto: { value: where({ core: 7 }, 8) } }) });
    for (const record of [undefined, autoRecord(0)]) {
      const { store, held } = make(schema, { project: { n: where({ core: 1 }) }, user: { n: record }, shipped: { n: where({ core: 2 }, 3) } });
      store.set('n', 9, at('ui'));
      expect(held().user).toEqual(where({ ui: 9 }));
      expect([store.get('n', { ...at('core'), layer: 'user' }), store.get('n', { layer: 'user' })]).toEqual([2, 3]);
    }
  });

  it('keeps a plain value where the options that read it would stop reading it', () => {
    const list = { scopes: [{ selector: 'where', overrides: { ui: 5, core: 6 } }] };
    for (const extra of [{ defaultScope }, list]) {
      const { store, held } = make(group({ n: scoped(extra) }), { user: { n: 3 } });
      store.set('n', 9, at('ui'));
      expect(held()).toEqual({ user: where({ ui: 9, core: 3 }, 3) });
    }
  });

  it('goes on into a split the schema gives, without copying it', () => {
    const { store, held } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }], defaultScope: where({ ui: mode({ dark: 1, light: 2 }) }, 3) }) }));
    store.set('n', 9, { at: { where: 'ui', mode: 'dark' } });
    expect(held()).toEqual({ user: where({ ui: mode({ dark: 9 }) }) });
    expect(store.get('n', { at: { where: 'ui', mode: 'light' } })).toBe(2);
  });

  it('keeps only the options a closed list names', () => {
    const listed = (...overrides: string[]) => ({ selector: 'where', overrides });
    const { store, held } = make(group({ n: number({ scopes: [listed('ui')] }) }), { user: { n: where({ core: 5, ui: 1 }) } });
    store.set('n', 2, at('ui'));
    expect(held().user).toEqual(where({ ui: 2 }));
    store.set('n', where({ core: 5, ui: 3 }));
    expect(held().user).toEqual(where({ ui: 3 }));
    store.set('n', where({ core: 5 }));
    expect([held(), store.isSet('n', { layer: 'user' })]).toEqual([{}, false]);
    // An option whose own split loses all it held follows again.
    const inner = make(group({ mode: MODE, n: number({ scopes: [listed('ui', 'ui/a'), { selector: 'mode', overrides: ['dark'] }] }) }));
    inner.store.set('n', where({ ui: 1, 'ui/a': mode({ light: 5 }) }));
    expect([inner.held().user, inner.store.get('n', at('ui/a'))]).toEqual([where({ ui: 1 }), 1]);
  });

  it('makes a value split in another order over, by what it reads under the current options', () => {
    const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }) });
    const record = { n: mode({ dark: 2, light: 4 }, 3) };
    const { store, held } = make(schema, { user: record });
    const { store: one } = alone(schema, record);
    for (const each of [store, one]) {
      each.set('n', 9, at('ui'));
      expect([each.get('n', at('ui')), each.get('n', { at: { where: 'core', mode: 'light' } })]).toEqual([9, 2]);
    }
    expect(held().user).toEqual(where({ ui: 9 }, 2));
  });

  it('does not take the default for a value split in another order that holds none', () => {
    const { store, held } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }) }), { user: { n: mode({ light: 4 }) }, shipped: { n: 6 } });
    store.set('n', 9, at('ui'));
    expect(held().user).toEqual(where({ ui: 9 }));
    expect(store.get('n', at('core'))).toBe(6);
  });

  it('with a cascade, puts the options below back to nothing', () => {
    const { store, held } = make(group({ n: scoped() }), { user: { n: where({ ui: 1, 'ui/a': 2, 'ui/a/b': 3, core: 4 }) }, shipped: { n: where({ 'ui/a': 7 }) } });
    store.set('n', 9, { ...at('ui'), cascade: true });
    expect(held().user).toEqual(where({ ui: 9, core: 4 }));
    expect(store.get('n', at('ui/a/b'))).toBe(9);
  });

  it('is the whole of a scope given as the value', () => {
    const { store, held } = make(group({ n: scoped() }), { user: { n: where({ core: 4 }, 5) }, shipped: { n: 6 } });
    store.set('n', where({ ui: 1 }));
    expect([held().user, store.get('n', at('core'))]).toEqual([where({ ui: 1 }), 6]);
  });

  it('is under the option every layer together selects', () => {
    const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'mode' }] }) });
    const { store, held } = make(schema, { project: { mode: 'light' }, user: { mode: 'dark' } });
    store.set('n', 9, { layer: 'user' });
    expect(held()).toEqual({ user: mode({ light: 9 }) });
  });

  it('takes ids that name something every object has', () => {
    const { store, caches, held } = make(group({ n: scoped() }), { shipped: { n: 6 } });
    store.set('n', 1, at('__proto__'));
    store.set('n', 2, at('constructor'));
    const members = (held().user as { $in: object }).$in;
    expect(Object.entries(members)).toEqual([['__proto__', 1], ['constructor', 2]]);
    expect([store.get('n', at('__proto__')), store.get('n', at('toString'))]).toEqual([1, 6]);
    store.reset('n', at('__proto__'));
    store.reset('n', at('constructor'));
    expect(caches.user.has('n')).toBe(false);
  });
});

describe('a write a nearer layer hides', () => {
  it('is stored, told as nothing, and warned of once a path', () => {
    const { store, heard, held } = make(group({ n: scoped(), m: number() }), { flags: { n: where({ ui: 1 }) } });
    store.set('n', 9, at('ui'));
    expect([store.get('n', at('ui')), held().user, heard]).toEqual([1, where({ ui: 9 }), [[]]]);
    store.set('n', 8, at('ui'));
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('"flags"');
    store.set('n', 9, at('core'));
    store.set('m', 9);
    expect(warnings()).toHaveLength(1);
  });

  it.each(['user', 'shipped'])('is warned of where a nearer layer decides that the leaf is not auto, though "%s" gives the value read', (behind) => {
    const { store } = make(group({ n: scoped({ auto: {} }) }), { flags: { n: where({ ui: 1 }) }, [behind]: { n: 3 } });
    store.setAuto('n', true);
    expect([store.isAuto('n'), store.isAuto('n', { layer: 'user' }), warnings()]).toEqual([false, true, [expect.stringContaining('"flags"')]]);
    store.setAuto('n', false);
    store.setAuto('n', true);
    expect(warnings()).toHaveLength(1);
  });

  it('is warned of where a nearer layer marks the leaf auto', () => {
    const { store } = make(group({ n: scoped({ auto: { value: where({ ui: 4 }) } }) }), { flags: { n: autoRecord(0) } });
    store.set('n', 9, at('core'));
    expect([store.isAuto('n'), warnings()]).toEqual([true, [expect.stringContaining('"flags"')]]);
  });

  it('is not warned of where the layer was named, or the value read is the one written', () => {
    const { store } = make(group({ n: number(), m: number({ auto: {} }) }), { flags: { n: 9, m: 5 } });
    store.set('n', 3, { layer: 'user' });
    store.set('n', 9);
    store.reset('n');
    expect(warnings()).toEqual([]);
    store.setAuto('m', true);
    expect(warnings()).toHaveLength(1);
  });
});

describe('clearing in one of several layers', () => {
  it('pins a leaf empty in that layer only', () => {
    const { store, caches, held } = make(group({ n: number({ clearable: true, default: undefined }) }), { user: { n: 3 }, shipped: { n: 4 } });
    store.set('n', undefined);
    expect([caches.user.get('n'), held().shipped, store.get('n')]).toEqual([emptyRecord(0), 4, undefined]);
    store.set('n', undefined, { layer: 'project' });
    store.reset('n');
    expect([store.get('n'), store.get('n', { layer: 'user' })]).toEqual([undefined, 4]);
  });

  it('stores nothing at one option of a clearable leaf, which hides what lies behind', () => {
    const schema = group({ n: scoped({ clearable: true }) });
    const { store, held } = make(schema, { user: { n: where({ core: 1 }) }, shipped: { n: where({ ui: 4 }, 5) } });
    store.set('n', undefined, at('ui'));
    expect(held().user).toEqual(where({ core: 1, ui: null }));
    expect([store.get('n', at('ui/a')), store.origin('n', at('ui/a')), store.holding('n', at('ui'))]).toEqual([undefined, { from: 'value', at: { where: 'ui' }, layer: 'user' }, ['user', 'shipped']]);
    expect([store.get('n', at('core')), store.get('n')]).toEqual([1, 5]);
    const { store: one } = alone(schema, { n: where({ core: 1, ui: null }, 5) });
    expect([one.get('n', at('ui')), one.origin('n', at('ui')).from, one.holding('n', at('ui')), one.get('n')]).toEqual([undefined, 'value', ['user'], 5]);
    // What `scope` answers is written back as it reads.
    store.set('n', store.scope('n', { layer: 'user' })!);
    expect(store.get('n', at('ui'))).toBe(undefined);
  });

  it('of one option of a leaf that can\'t be, drops what the option held', () => {
    const { store, caches, held } = make(group({ n: scoped() }), { user: { n: where({ ui: 1, core: 2 }) }, shipped: { n: 4 } });
    store.set('n', undefined as never, at('ui'));
    expect([held().user, store.get('n', at('ui'))]).toEqual([where({ core: 2 }), 4]);
    store.set('n', undefined as never, at('core'));
    expect([caches.user.has('n'), store.get('n', at('core'))]).toEqual([false, 4]);
  });

  it('of one option of a leaf with no default, which can be, leaves that one empty', () => {
    const { store, caches, held } = make(group({ n: scoped({ default: undefined }) }), { user: { n: where({ ui: 1, core: 2 }) }, shipped: { n: 4 } });
    store.set('n', undefined as never, at('ui'));
    expect([held().user, store.get('n', at('ui')), store.get('n', at('core'))]).toEqual([where({ ui: null, core: 2 }), undefined, 2]);
    store.reset('n', at('ui'));
    store.reset('n', at('core'));
    expect([caches.user.has('n'), store.get('n', at('ui'))]).toEqual([false, 4]);
  });

  it('of one option of a leaf pinned empty leaves every option empty', () => {
    const { store } = make(group({ n: scoped({ clearable: true }) }), { user: { n: emptyRecord(0) }, shipped: { n: 4 } });
    store.set('n', undefined, at('ui'));
    expect([store.get('n', at('ui')), store.get('n', at('core'))]).toEqual([undefined, undefined]);
  });
});

describe('resetting one of several layers', () => {
  it('reads what lies behind, and says so beforehand', () => {
    const { store, held } = make(group({ n: scoped() }), { user: { n: where({ ui: 1, 'ui/a': 2 }, 3) }, shipped: { n: where({ ui: 4 }, 5) } });
    const behind = (id: string, value: number, by: string, layer: string) => {
      const expected = { value, origin: { from: 'value', at: { where: by }, layer } };
      expect(store.isAtReset('n', at(id))).toBe(false);
      expect(store.resetReading('n', at(id))).toEqual(expected);
      store.reset('n', at(id));
      expect({ value: store.get('n', at(id)), origin: store.origin('n', at(id)) }).toEqual(expected);
      expect(store.isAtReset('n', at(id))).toBe(true);
    };
    behind('ui/a', 1, 'ui', 'user');
    behind('ui', 3, PREF_ELSE, 'user');
    behind(PREF_ELSE, 5, PREF_ELSE, 'shipped');
    expect(held()).toEqual({ shipped: where({ ui: 4 }, 5) });
    store.set('n', 9, at('ui'));
    expect(store.resetReading('n', { ...at('ui'), layer: 'user' })).toEqual({ value: 4, origin: { from: 'value', at: { where: 'ui' }, layer: 'shipped' } });
    store.reset('n');
    expect([store.get('n', at('ui')), store.isAtReset('n'), store.isAtReset()]).toEqual([4, true, true]);
  });

  it('with a cascade, takes the options below too', () => {
    const { store, held } = make(group({ n: scoped() }), { user: { n: where({ ui: 1, 'ui/a': 2, core: 3 }) }, shipped: { n: where({ 'ui/a': 4 }, 5) } });
    store.reset('n', { ...at('ui'), cascade: true });
    expect([held().user, store.get('n', at('ui')), store.get('n', at('ui/a'))]).toEqual([where({ core: 3 }), 5, 4]);
  });

  it('keeps a value split apart where the schema splits the option for nothing', () => {
    const defaultScope = where({ core: 0, ui: mode({}) }, 5);
    const { store, held } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }], defaultScope }) }), { user: { n: mode({ light: 8 }) } });
    const reads = (id: string) => store.get('n', { at: { where: id, mode: 'light' } });
    expect([reads('core'), reads('ui')]).toEqual([8, 8]);
    store.reset('n', { at: { where: 'core', mode: 'light' } });
    expect([held().user, reads('core'), reads('ui')]).toEqual([mode({ light: where({ ui: 8 }, 8) }), 0, 8]);
  });

  it('counts a value equal to the one behind as the layer\'s own', () => {
    const { store } = make(group({ n: number() }), { user: { n: 4 }, shipped: { n: 4 } });
    expect(store.isAtReset('n')).toBe(false);
    store.reset('n');
    expect(store.isAtReset('n')).toBe(true);
  });

  it('counts what does not fit the leaf as nothing held', () => {
    const { store, caches } = make(group({ n: scoped() }), { user: { n: where({ ui: 'x' }) }, shipped: { n: 4 } });
    expect([store.isAtReset('n'), store.isAtReset('n', at('ui')), store.isSet('n', { layer: 'user' })]).toEqual([true, true, false]);
    store.reset('n');
    expect(caches.user.has('n')).toBe(false);
  });

  it('lets an option whose own split holds nothing more follow again', () => {
    const { store, held } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }) }), { user: { n: where({ ui: 1, 'ui/a': mode({ dark: 2 }) }) } });
    store.reset('n', { at: { where: 'ui/a', mode: 'dark' } });
    expect([held().user, store.get('n', { at: { where: 'ui/a', mode: 'light' } })]).toEqual([where({ ui: 1 }), 1]);
  });

  it('says what a selector would read, under the option it would then be at', () => {
    const { store } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'mode' }] }) }), {
      user: { mode: 'light', n: mode({ dark: 1, light: 2 }) }, shipped: { mode: 'dark' },
    });
    const expected = store.resetReading('mode');
    store.reset('mode');
    expect({ value: store.get('mode'), origin: store.origin('mode') }).toEqual(expected);
    expect([expected.value, store.get('n')]).toEqual(['dark', 1]);
  });

  it('of a group, resets each leaf where a write to it goes, and skips one that is blocked', () => {
    const schema = group({ g: { name: 'G', children: { a: number(), b: number({ layers: ['project'] }), c: number({ layers: ['shipped'] }), d: number() } } as never });
    const every = { 'g.a': 1, 'g.b': 1, 'g.c': 1, 'g.d': 1 };
    const { store, heard, caches } = make(schema, { project: { ...every, [LOCKS_RECORD]: ['g.d'] }, user: every, shipped: every });
    expect(store.isAtReset('g')).toBe(false);
    store.reset('g');
    expect([[...caches.project.entries()].map(([name]) => name), caches.user.entries().map(([name]) => name)]).toEqual([['g.a', 'g.c', 'g.d', LOCKS_RECORD], ['g.b', 'g.c', 'g.d']]);
    expect([heard.length, warnings(), store.isAtReset('g')]).toEqual([1, [], true]);
    store.reset('g', { layer: 'gone' });
    expect(warnings()).toHaveLength(1);
  });
});

describe('auto in one of several layers', () => {
  it('writes a mark even where the leaf starts auto, so a value behind does not show', () => {
    const { store, caches } = make(group({ n: number({ auto: { on: true, value: 50 } }) }), { user: { n: 3 }, shipped: { n: 4 } });
    store.setAuto('n', true);
    expect([caches.user.get('n'), store.get('n'), store.isAuto('n'), store.isAuto('n', { layer: 'shipped' })]).toEqual([autoRecord(0), 50, true, false]);
    store.reset('n');
    expect(store.get('n')).toBe(4);
  });

  it('pins what was read from the layer on, at every option', () => {
    const value = where({ ui: 50 }, 60);
    const { store, held } = make(group({ n: scoped({ auto: { value }, defaultScope: where({ core: 5 }) }) }), { user: { n: autoRecord(0) }, shipped: { n: where({ core: 4 }) } });
    const reads = () => ['ui', 'ui/a', 'core', 'other'].map((id) => store.get('n', at(id)));
    const before = reads();
    store.setAuto('n', false);
    expect([reads(), before, held().user]).toEqual([before, [50, 50, 60, 60], where({ ui: 50, core: 60 }, 60)]);
  });

  it('pins an option that read nothing at nothing, over a value behind', () => {
    const extra = { clearable: true, default: undefined, auto: { value: where({ ui: 3 }) } };
    const { store, held } = make(group({ n: scoped(extra) }), { user: { n: autoRecord(0) }, shipped: { n: 7 } });
    const reads = () => [store.get('n', at('ui')), store.get('n', at('core')), store.get('n')];
    expect(reads()).toEqual([3, undefined, undefined]);
    store.setAuto('n', false);
    expect([reads(), held().user]).toEqual([[3, undefined, undefined], where({ ui: 3 }, null)]);
  });

  it('is settled by what the layer reads, not the whole store', () => {
    const { store, caches } = make(group({ n: number({ auto: { value: 50 } }) }), { project: { n: autoRecord(0) }, user: { n: 3 } });
    store.setAuto('n', false, { layer: 'user' });
    expect(recordValue(caches.user.get('n'))).toBe(3);
    store.setAuto('n', true, { layer: 'user' });
    expect(caches.user.get('n')).toEqual(autoRecord(0));
    store.setAuto('n', false, { layer: 'project' });
    expect([store.get('n'), caches.user.get('n')]).toEqual([50, autoRecord(0)]);
  });
});

describe('a refused write', () => {
  const schema = group({ n: number({ auto: {} }), m: number({ layers: ['shipped', 'gone'] }) });

  it.each([
    ['locked from in front', 'n', undefined, { project: { [LOCKS_RECORD]: ['n'] } }, { why: 'locked', by: 'project' }],
    ['locked from behind', 'n', 'project', { shipped: { [LOCKS_RECORD]: [''] } }, { why: 'locked', by: 'shipped' }],
    ['not in the leaf\'s layers', 'm', undefined, {}, { why: 'layer' }],
    ['to a layer the store lacks', 'n', 'gone', {}, { why: 'layer' }],
    ['to fixed values', 'n', 'flags', {}, { why: 'readOnly' }],
  ] as const)('%s warns once, changes nothing, and is named beforehand', (_, path, layer, records, block) => {
    const { store, heard, entries } = make(schema, { ...records, user: { n: 3, m: 3 } });
    const before = JSON.stringify(entries());
    expect(store.blocked(path, { layer })).toEqual(block);
    expect([store.isAtReset(path, { layer }), store.resetReading(path, { layer })]).toEqual([true, { value: store.get(path, { layer }), origin: store.origin(path, { layer }) }]);
    warn.mockClear();
    store.set(path, 9, { layer });
    store.set(path, 8, { layer });
    store.reset(path, { layer });
    if (path === 'n') store.setAuto(path, true, { layer });
    expect([JSON.stringify(entries()), heard, warnings().length]).toEqual([before, [], 1]);
  });

  it('is not one of the layer that locks, or of a path that is no leaf', () => {
    const { store } = make(schema, { project: { [LOCKS_RECORD]: ['n'] } });
    expect([store.blocked('n', { layer: 'project' }), store.blocked('nothing')]).toEqual([undefined, undefined]);
  });

  it('is one in a store with one layer too', () => {
    const { store, cache } = alone(schema, {}, { name: 'only' });
    expect([store.blocked('n'), store.blocked('n', { layer: 'only' }), store.blocked('m')]).toEqual([undefined, undefined, { why: 'layer' }]);
    store.set('m', 4);
    store.set('n', 4, { layer: 'user' });
    expect([cache.entries(), warnings().filter((text) => text.includes('ignoring')).length]).toEqual([[], 2]);
    store.set('n', 4, { layer: 'only' });
    expect(store.get('n')).toBe(4);
    const { store: fixed } = alone(schema, { n: 2 }, { readOnly: true });
    fixed.set('n', 4);
    fixed.reset();
    expect([fixed.get('n'), fixed.blocked('n'), fixed.blocked('n', { layer: 'user' })]).toEqual([2, { why: 'readOnly' }, { why: 'readOnly' }]);
  });
});
