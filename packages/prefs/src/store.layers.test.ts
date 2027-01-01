import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type PrefGroup, type PrefLeaf, type PrefLineage, type PrefSelection, PREF_ELSE, VERSION_RECORD, type PrefValueBase } from '@weasel-js/prefs-schema';
import { LOCKS_RECORD, type PrefCacheLayer, type PrefCacheLayers } from './layers';
import { autoRecord, emptyRecord } from './stamp';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { odd: PrefValueBase<'odd', number> }
}

const WHERE: PrefLineage = { where: (id) => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined) };
const number = (extra: object = {}): PrefLeaf => ({ kind: 'number', name: 'N', description: '', default: 0, ...extra }) as PrefLeaf;
const scoped = (extra: object = {}): PrefLeaf => number({ scopes: [{ selector: 'where' }], ...extra });
const MODE = {
  kind: 'enum', name: 'Mode', description: '', default: 'dark', options: ['dark', 'light', 'dim'].map((value) => ({ value, label: value })),
} as PrefLeaf;
const group = (children: Record<string, PrefLeaf | PrefGroup>): PrefGroup => ({ name: 'G', admits: ['where'], children });
const where = ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ $by: 'where', $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
const at = (id: string) => ({ at: { where: id } });

const NAMES = ['flags', 'project', 'user', 'shipped'] as const;
type Name = (typeof NAMES)[number];
type Records = Partial<Record<Name, Record<string, unknown>>>;

const cacheOf = (records: Record<string, unknown> = {}) =>
  createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: Object.entries(records) });
const storeOf = (schema: PrefGroup, given: PrefCacheLayers | ReturnType<typeof cacheOf>) => {
  const store = createPrefsStore(schema, given, undefined, undefined, 0, undefined, WHERE) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, heard };
};
/** A store of four layers, `flags` and `shipped` fixed, `project` able to lock, and `user` written to. */
const make = (schema: PrefGroup, records: Records = {}, canLock: readonly Name[] = ['project']) => {
  const caches = Object.fromEntries(NAMES.map((name) => [name, cacheOf(records[name])])) as Record<Name, ReturnType<typeof cacheOf>>;
  const layers = NAMES.map((name): PrefCacheLayer => ({
    name, cache: caches[name], ...(name === 'flags' || name === 'shipped' ? { readOnly: true } : {}), ...(canLock.includes(name) ? { canLock: true } : {}),
  }));
  return { caches, ...storeOf(schema, { layers, writes: 'user' }) };
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());
const warnings = (): string[] => warn.mock.calls.map(([text]: unknown[]) => String(text));

describe('a store reading through layers', () => {
  it('the nearest layer with a value answers, then the schema', () => {
    const { store, caches } = make(group({ n: number({ default: 7 }) }), { flags: { n: 1 }, project: { n: 2 }, user: { n: 3 }, shipped: { n: 4 } });
    const reads = () => [store.get('n'), store.values().n, store.origin('n')];
    for (const [i, name] of NAMES.entries()) {
      expect(reads()).toEqual([i + 1, i + 1, { from: 'value', at: {}, layer: name }]);
      expect(store.isSet('n')).toBe(true);
      caches[name].delete('n');
    }
    expect(reads()).toEqual([7, 7, { from: 'default', at: {} }]);
    expect([store.isSet('n'), [...store.unset()]]).toEqual([false, ['n']]);
  });

  it('asks each layer for the option, its ancestors, and the shared value before the next', () => {
    const { store } = make(group({ n: scoped() }), { project: { n: where({ core: 1 }) }, user: { n: where({ ui: 2, 'core/x': 3 }, 4) } });
    expect(['core', 'core/x', 'ui/Slider', 'else'].map((id) => store.get('n', at(id)))).toEqual([1, 1, 2, 4]);
    expect(store.origin('n', at('core/x'))).toEqual({ from: 'value', at: { where: 'core' }, layer: 'project' });
    expect(store.origin('n', at('ui/Slider'))).toEqual({ from: 'value', at: { where: 'ui' }, layer: 'user' });
    expect(store.origin('n', at('else'))).toEqual({ from: 'value', at: { where: PREF_ELSE }, layer: 'user' });
    expect(store.scope('n')).toBe(store.scopes().get('n'));
  });

  it('a layer option reads as if nearer layers weren\'t there', () => {
    const { store, caches } = make(group({ n: scoped() }), { project: { n: where({ ui: 1 }) }, user: { n: where({ ui: 2, 'ui/x': 6 }, 3) }, shipped: { n: 4 } });
    expect(NAMES.map((layer) => store.get('n', { layer, ...at('ui') }))).toEqual([1, 1, 2, 4]);
    expect(NAMES.map((layer) => store.values({ layer }).n)).toEqual([3, 3, 3, 4]);
    expect(store.origin('n', { layer: 'user', ...at('ui') })).toEqual({ from: 'value', at: { where: 'ui' }, layer: 'user' });
    expect(store.overrides('n', 'where', at(PREF_ELSE))).toEqual(['ui']);
    expect(store.overrides('n', 'where', { layer: 'user', ...at(PREF_ELSE) })).toEqual(['ui', 'ui/x']);
    expect(store.scope('n', { layer: 'user' })).toEqual(where({ ui: 2, 'ui/x': 6 }, 3));
    expect([store.scopes({ layer: 'user' }).size, store.scopes({ layer: 'shipped' }).size]).toEqual([1, 0]);

    const views = () => [store.values(), store.values({ layer: 'user' }), store.values({ layer: 'user', ...at('ui') }), store.scopes({ layer: 'user' })];
    const before = views();
    views().forEach((view, i) => expect(view).toBe(before[i]));
    expect(before[2]).toEqual({ n: 2 });
    caches.user.set('n', 5);
    expect(views().map((view, i) => view === before[i])).toEqual([false, false, false, false]);
    expect(store.values({ layer: 'user' }).n).toBe(5);
  });

  it('reads as none were named for a layer the store lacks, warning once a name', () => {
    const { store } = make(group({ n: number() }), { flags: { n: 1 }, user: { n: 3 } });
    expect([store.get('n', { layer: 'usr' }), store.get('n', { layer: 'usr' }), store.values({ layer: 'constructor' }).n]).toEqual([1, 1, 1]);
    expect(warnings()).toHaveLength(2);
    const { store: alone } = storeOf(group({ n: number() }), cacheOf({ n: 1 }));
    expect([alone.get('n', { layer: 'usr' }), alone.get('n', { layer: 'user' })]).toEqual([1, 1]);
    expect(warnings()).toHaveLength(3);
  });

  it('a leaf\'s layers leave the others out', () => {
    const { store, caches, heard } = make(group({ n: number({ layers: ['shipped', 'project'] }) }), { user: { n: 3 }, shipped: { n: 4 } });
    expect([store.get('n'), store.holding('n'), store.stored()]).toEqual([4, ['shipped'], { n: 4 }]);
    // Reading keeps the store's order, whatever order the leaf lists.
    caches.project.set('n', 2);
    expect([store.get('n'), store.holding('n')]).toEqual([2, ['project', 'shipped']]);
    expect(store.get('n', { layer: 'user' })).toBe(4);
    caches.user.set('n', 9);
    expect(heard).toEqual([[{ path: 'n', value: 2, origin: 'local' }], []]);
  });

  it('a leaf naming no layer the store has warns once and reads its default', () => {
    const schema = group({ n: number({ default: 7, layers: ['ledger'] }), m: number() });
    const { store } = make(schema, { user: { n: 3, m: 1 } });
    expect([store.get('n'), store.isSet('n'), store.holding('n'), store.origin('n')]).toEqual([7, false, [], { from: 'default', at: {} }]);
    expect(warnings().filter((text) => text.includes('"n"'))).toHaveLength(1);

    const cache = cacheOf({ n: 3, m: 1 });
    const { store: alone, heard } = storeOf(schema, cache);
    expect([alone.get('n'), alone.isSet('n'), alone.holding('n'), [...alone.unset()], alone.stored()]).toEqual([7, false, [], ['n'], { m: 1 }]);
    expect(warnings().filter((text) => text.includes('"n"'))).toHaveLength(2);
    cache.set('n', 4);
    cache.set('m', 2);
    expect(heard).toEqual([[], [{ path: 'm', value: 2, origin: 'local' }]]);
  });

  describe('auto', () => {
    const auto = (extra: object = {}) => group({ n: scoped({ auto: { value: 50 }, ...extra }) });

    it('is a near mark\'s over a far value', () => {
      const { store } = make(auto(), { project: { n: autoRecord(0) }, user: { n: 3 } });
      expect([store.get('n'), store.isAuto('n'), [...store.auto()]]).toEqual([50, true, ['n']]);
      expect(store.origin('n')).toEqual({ from: 'auto', at: { where: PREF_ELSE }, layer: 'project' });
      expect([store.get('n', { layer: 'user' }), [...store.auto({ layer: 'user' })]]).toEqual([3, []]);
      expect(store.holding('n')).toEqual(['project', 'user']);
    });

    it('is ended by a near value, for every option', () => {
      const { store } = make(auto(), { project: { n: where({ ui: 1 }) }, user: { n: autoRecord(0) }, shipped: { n: 4 } });
      expect([store.isAuto('n'), store.get('n', at('ui')), store.get('n', at('core'))]).toEqual([false, 1, 4]);
      expect(store.origin('n', at('core'))).toEqual({ from: 'value', at: { where: PREF_ELSE }, layer: 'shipped' });
      expect([...store.auto({ layer: 'user' })]).toEqual(['n']);
    });

    it('is the schema\'s start where no layer holds the leaf', () => {
      const { store, caches } = make(auto({ auto: { on: true, value: 50 } }));
      expect([store.isAuto('n'), store.origin('n')]).toEqual([true, { from: 'auto', at: { where: PREF_ELSE } }]);
      caches.shipped.set('n', where({ ui: 1 }));
      expect([store.isAuto('n'), store.get('n', at('ui')), store.get('n')]).toEqual([false, 1, 0]);
    });
  });

  it('a leaf pinned empty is answered with nothing', () => {
    const { store } = make(group({ n: number({ clearable: true, default: undefined }) }), { project: { n: emptyRecord(0) }, user: { n: 3 } });
    expect([store.get('n'), store.isSet('n'), store.holding('n')]).toEqual([undefined, true, ['project', 'user']]);
    expect(store.origin('n')).toEqual({ from: 'value', at: {}, layer: 'project' });
  });

  it('an object or a list is the nearest layer\'s whole', () => {
    const box = { kind: 'object', name: 'B', description: '', default: { w: 0, h: 0 }, children: { w: number(), h: number() } } as PrefLeaf;
    const list = { kind: 'list', name: 'L', description: '', default: [], item: number() } as PrefLeaf;
    const { store } = make(group({ box, list }), { project: { box: { w: 1 }, list: [1] }, user: { box: { w: 2, h: 2 }, list: [2, 3] } });
    expect(store.values()).toEqual({ box: { w: 1 }, list: [1] });
  });

  it('a misfit is passed over and a repairable value is not', () => {
    const schema = group({ n: number({ default: 7, max: 40 }), s: scoped({ default: 7, max: 40 }), k: { kind: 'odd', name: 'K', description: '', default: 1 } as PrefLeaf });
    const odd = { odd: (stored: unknown) => (typeof stored === 'number' && stored % 2 === 1 ? stored : undefined) };
    const { store, caches } = make(schema, {
      project: { n: 'x', s: where({ 'ui/a': 'x', ui: 1, core: 'x' }, 'x') }, user: { n: 99, s: where({ core: 99 }) }, shipped: { s: 5 },
    });
    expect([store.get('n'), store.origin('n').layer, store.holding('n')]).toEqual([40, 'user', ['user']]);
    // A member that doesn't fit leaves the walk to go on: to the parent, then the next layer.
    expect(['ui/a', 'ui', 'core', 'other'].map((id) => store.get('s', at(id)))).toEqual([1, 1, 40, 5]);
    // A value that is the default is still a value.
    caches.project.set('n', 7);
    expect(store.origin('n')).toEqual({ from: 'value', at: {}, layer: 'project' });
    caches.project.set('s', where({ ui: 'x' }));
    expect([store.get('s', at('ui')), store.holding('s', at('core'))]).toEqual([5, ['user', 'shipped']]);

    const layers = [{ name: 'a', cache: cacheOf({ k: 2 }) }, { name: 'b', cache: cacheOf({ k: 3 }), readOnly: true }];
    const checked = createPrefsStore(schema, { layers }, odd);
    expect([checked.get('k'), checked.origin('k').layer]).toEqual([3, 'b']);

    const { store: alone } = storeOf(schema, cacheOf({ n: 'x' }));
    expect([alone.get('n'), alone.isSet('n')]).toEqual([7, true]);
  });

  it('a stored value equal to the proposed one has origin value, and proposed with one layer', () => {
    const schema = group({ n: scoped({ defaultScope: where({ ui: 5 }, 1) }) });
    const { store } = make(schema, { user: { n: where({ ui: 5 }) } });
    expect(store.origin('n', at('ui'))).toEqual({ from: 'value', at: { where: 'ui' }, layer: 'user' });
    expect(store.origin('n', at('core'))).toEqual({ from: 'proposed', at: { where: PREF_ELSE } });
    expect(storeOf(schema, cacheOf({ n: where({ ui: 5 }) })).store.origin('n', at('ui'))).toEqual({ from: 'proposed', at: { where: 'ui' } });
  });

  it('a value the schema proposes stops a layer, and says it answers where none does', () => {
    const schema = group({ n: scoped({ defaultScope: where({ ui: 5 }, 1) }), l: scoped({ scopes: [{ selector: 'where', overrides: { ui: 5 } }] }) });
    const { store, caches } = make(schema, { project: { n: where({}, 2), l: where({}, 2) } });
    for (const path of ['n', 'l']) {
      expect(store.origin(path, at('ui/a'))).toEqual({ from: 'proposed', at: { where: 'ui' } });
      expect([store.get(path, at('ui/a')), store.get(path, at('core')), store.holding(path, at('ui'))]).toEqual([5, 2, []]);
      caches.user.set(path, where({ ui: 3 }));
      expect(store.origin(path, at('ui/a'))).toEqual({ from: 'value', at: { where: 'ui' }, layer: 'user' });
      expect(store.overrides(path, 'where', at(PREF_ELSE))).toEqual(['ui']);
    }
  });

  it('origin names the option that supplied the value, and is read back with its layer', () => {
    const { store } = make(group({ n: scoped({ defaultScope: where({ ui: 5 }) }) }), { project: { n: where({}, 1) }, user: { n: 2 } });
    const origin = store.origin('n', at('ui'));
    expect([store.get('n', at('ui')), origin]).toEqual([2, { from: 'value', at: { where: PREF_ELSE }, layer: 'user' }]);
    expect(store.get('n', { at: origin.at, layer: origin.layer })).toBe(2);
    expect(store.overrides('n', 'where', at(PREF_ELSE))).toEqual(['ui']);
  });

  describe('split by two selectors', () => {
    const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }) });
    const mode = ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ ...where($in, ...rest), $by: 'mode' });

    it('a value hidden everywhere is told as nothing, and scope does not name its option', () => {
      for (const [near, far] of [[where({ ui: mode({ dark: 1 }, 2) }), where({ 'ui/a': 5 })], [mode({ dark: 1 }, 2), where({ ui: 5 })]]) {
        const { store, caches, heard } = make(schema, { project: { n: near } });
        const before = store.scope('n');
        caches.user.set('n', far);
        expect(heard).toEqual([[]]);
        expect(store.scope('n')).toEqual(before);
        expect(store.overrides('n', 'where', at(PREF_ELSE))).toEqual(near === before || 'ui' in near.$in ? ['ui'] : []);
        caches.project.delete('n');
        expect([heard[1]!.map(({ path }) => path), store.scope('n')]).toEqual([['n'], far]);
      }
    });

    it('origin of a value no layer gives is read back alone, as one layer answers it', () => {
      const n = mode({ dark: where({ core: 1 }) }, 7);
      const { store } = make(schema, { project: { n } });
      const read = { at: { where: 'ui', mode: 'dark' } };
      const origin = store.origin('n', read);
      expect([store.get('n', read), origin]).toEqual([0, { from: 'default', at: { mode: 'dark', where: PREF_ELSE } }]);
      expect(origin).toEqual(storeOf(schema, cacheOf({ n })).store.origin('n', read));
      expect(store.get('n', { at: origin.at })).toBe(0);
    });

    it('an option whose split holds only misfits follows its parent', () => {
      const { store, caches } = make(schema, {
        project: { n: where({ ui: 1, 'ui/a': mode({ dark: 'x' }), 'ui/b': mode({ dark: 'x', light: 3 }), core: mode({ dark: 'x' }) }) }, user: { n: 9 },
      });
      expect(['ui/a', 'ui/b', 'core'].map((id) => store.get('n', at(id)))).toEqual([1, 9, 9]);
      expect(store.origin('n', at('ui/a'))).toEqual({ from: 'value', at: { where: 'ui', mode: PREF_ELSE }, layer: 'project' });
      caches.project.set('n', mode({ dark: where({ ui: 'x' }, 'x') }, 4));
      expect(store.get('n', at('ui'))).toBe(4);
      // One that was stored holding nothing keeps its place.
      caches.project.set('n', where({ ui: 1, 'ui/a': mode({}) }));
      expect(store.get('n', at('ui/a'))).toBe(9);
      caches.project.set('n', where({ ui: mode({ dark: 'x' }) }, 'x'));
      expect(store.holding('n')).toEqual(['user']);
    });
  });

  it('an option whose split holds only values for options that can hold none follows its parent', () => {
    const mode = ($in: Record<string, unknown>) => ({ $by: 'mode', $in });
    const by = (overrides?: string[]) => group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode', ...(overrides ? { overrides } : {}) }] }) });
    const read = (schema: PrefGroup, project: unknown) => make(schema, { project: { n: project }, user: { n: 9 } }).store.get('n', at('ui/a'));
    for (const held of [{ dark: 'x' }, { neon: 5 }, { neon: 5, dark: 'x' }]) expect(read(by(), where({ ui: 1, 'ui/a': mode(held) })), JSON.stringify(held)).toBe(1);
    expect(read(by(['dark']), where({ ui: 1, 'ui/a': mode({ light: 5 }) }))).toBe(1);
    expect(read(by(), where({ ui: 1, 'ui/a': mode({}) }))).toBe(9);
    const deep = group({ mode: MODE, size: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'size' }, { selector: 'mode' }] }) });
    expect(read(deep, where({ ui: 1, 'ui/a': { $by: 'size', $in: { dark: mode({ neon: 5 }), gone: 3 } } }))).toBe(1);
    expect(read(deep, where({ ui: 1, 'ui/a': { $by: 'size', $in: { dark: mode({ neon: 5 }) }, [PREF_ELSE]: 4 } }))).toBe(4);
  });

  describe('selectors', () => {
    const schema = group({ look: { name: 'Look', children: { mode: MODE } }, n: number({ scopes: [{ selector: 'look.mode' }] }) });
    const modes = ($in: Record<string, unknown>, rest?: unknown) => ({ $by: 'look.mode', $in, ...(rest === undefined ? {} : { [PREF_ELSE]: rest }) });

    it('a selector\'s current option comes through all the layers and is used by a view from any', () => {
      const { store, caches, heard } = make(schema, { project: { 'look.mode': 'light' }, user: { 'look.mode': 'dim', n: modes({ dark: 1, light: 2, dim: 3 }) } });
      expect([store.get('look.mode'), store.get('n')]).toEqual(['light', 2]);
      expect([store.get('look.mode', { layer: 'user' }), store.get('n', { layer: 'user' })]).toEqual(['dim', 2]);
      expect(store.values({ layer: 'user' })).toEqual({ look: { mode: 'dim' }, n: 2 });
      expect(store.values({ layer: 'shipped' })).toEqual({ look: { mode: 'dark' }, n: 0 });
      expect(store.origin('n', { layer: 'user' })).toEqual({ from: 'value', at: { 'look.mode': 'light' }, layer: 'user' });
      expect(store.get('n', { layer: 'user', at: { 'look.mode': 'dark' } })).toBe(1);
      expect(store.get('look.mode', { layer: 'user', at: { where: 'ui' } })).toBe('dim');
      expect(store.values({ layer: 'user', at: { where: 'ui' } })).toEqual({ look: { mode: 'dim' }, n: 2 });
      caches.project.set('look.mode', 'dark');
      expect(heard).toEqual([[{ path: 'look.mode', value: 'dark', origin: 'local' }, { path: 'n', value: 1, origin: 'local' }]]);
      expect(store.get('n', { layer: 'user' })).toBe(1);
    });

    it('weights resolve each option through the layers', () => {
      const { store } = make(schema, { project: { n: modes({ light: 10 }) }, user: { n: modes({ light: 90, dim: 90 }, 20) } });
      const weights: Record<string, Record<string, number>> = { 'look.mode': { dark: 1, light: 1 } };
      expect(store.get('n', { weights })).toBe(15);
      expect(store.get('n', { weights, layer: 'user' })).toBe(55);
    });
  });

  it('holding asks each layer the same question, whatever hides it', () => {
    const { store, caches } = make(group({ n: scoped() }), {
      flags: { n: 1 }, project: { n: where({ ui: 2 }) }, user: { n: where({}, 3) }, shipped: { n: where({ core: 4 }), [LOCKS_RECORD]: ['n'] },
    }, ['shipped']);
    expect(store.holding('n', at('ui/x'))).toEqual(['flags', 'project', 'user']);
    expect(store.holding('n', at('core'))).toEqual(['flags', 'user', 'shipped']);
    expect(store.holding('n')).toEqual(['flags', 'user']);
    expect([store.get('n'), store.holding('nothing')]).toEqual([0, []]);
    caches.flags.delete('n');
    expect(store.holding('n')).toEqual(['user']);
    const { store: alone } = storeOf(group({ n: scoped(), m: number() }), cacheOf({ n: where({ ui: 2 }) }));
    expect([alone.holding('n', at('ui')), alone.holding('n'), alone.holding('m')]).toEqual([['user'], [], []]);
  });

  it('takes ids that name something every object has', () => {
    const own = (pairs: [string, unknown][]) => Object.fromEntries(pairs);
    const { store } = make(group({ n: scoped() }), { project: { n: where(own([['__proto__', 1]])) }, user: { n: where({ constructor: 2 }, 3) } });
    expect(['__proto__', '__proto__/a', 'constructor', 'toString'].map((id) => store.get('n', at(id)))).toEqual([1, 1, 2, 3]);
    expect(store.overrides('n', 'where', at(PREF_ELSE))).toEqual(['__proto__', 'constructor']);
    expect(store.origin('n', at('__proto__/a')).at.where).toBe('__proto__');
  });

  it('parents changing rereads the fold and every view', () => {
    let parent: string | undefined = 'ui';
    let changed = (): void => {};
    const lineage: PrefLineage = { where: { parentOf: (id) => (id === 'x' ? parent : undefined), subscribe: (tell) => { changed = tell; return () => {}; } } };
    const layers = [{ name: 'a', cache: cacheOf({ n: where({ ui: 1, core: 2 }) }) }, { name: 'b', readOnly: true, cache: cacheOf({ n: where({ x: 8 }, 9) }) }];
    const store = createPrefsStore(group({ n: scoped() }), { layers }, undefined, undefined, 0, undefined, lineage) as PrefsStore<PrefGroup>;
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    const tree = store.values();
    expect([store.get('n', at('x')), store.values(at('x')).n, store.values({ layer: 'b', ...at('x') }).n]).toEqual([1, 1, 8]);
    parent = 'core';
    changed();
    expect([store.get('n', at('x')), store.values(at('x')).n]).toEqual([2, 2]);
    parent = undefined;
    changed();
    expect([store.get('n', at('x')), store.scope('n')]).toEqual([8, where({ ui: 1, core: 2, x: 8 }, 9)]);
    expect([heard, store.values() === tree]).toEqual([[[], []], true]);
  });

  it.each([true, false])('a change heard of after the parents changed is told once, several layers: %s', (several) => {
    let parent: string | undefined;
    let changed = (): void => {};
    const lineage: PrefLineage = { where: { parentOf: (id) => (id === 'x' ? parent : undefined), subscribe: (tell) => { changed = tell; return () => {}; } } };
    const cache = cacheOf({ n: 1 });
    // Ahead of the store, so it hears of the parents before the write.
    cache.subscribe(() => changed());
    const given = several ? { layers: [{ name: 'near', cache: cacheOf(), readOnly: true }, { name: 'far', cache }] } : cache;
    const store = createPrefsStore(group({ n: scoped() }), given, undefined, undefined, 0, undefined, lineage) as PrefsStore<PrefGroup>;
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    const told = (value: number) => [[], [{ path: 'n', value, origin: 'local' }]];
    cache.set('n', 2);
    expect(heard.splice(0)).toEqual(told(2));
    cache.set('n', where({ ui: 5 }, 2));
    expect(heard.splice(0)).toEqual(told(2));
    parent = 'ui';
    cache.set('n', where({ ui: 6 }, 3));
    expect([store.get('n', at('x')), heard.splice(0)]).toEqual([6, told(3)]);
    cache.set('stray', 1);
    expect(heard).toEqual([[], []]);
  });
});

describe('locks', () => {
  const schema = group({ gates: { name: 'Gates', children: { max: number(), min: number({ layers: ['flags', 'user'] }) } }, n: number() });
  const every = (value: number) => ({ 'gates.max': value, 'gates.min': value, n: value });

  it('a lock starts the read at its layer', () => {
    const { store, caches, heard } = make(schema, { flags: every(1), project: { ...every(2), [LOCKS_RECORD]: ['n', 7, null] }, user: every(3) });
    expect([store.get('n'), store.origin('n').layer, store.get('gates.max')]).toEqual([2, 'project', 1]);
    expect(store.layers().map(({ locks }) => locks)).toEqual([[], ['n'], [], []]);
    expect(store.get('n', { layer: 'user' })).toBe(3);
    // Where its layer has no value, what lies behind it answers.
    caches.project.delete('n');
    expect(store.get('n')).toBe(3);
    caches.project.set(LOCKS_RECORD, { $at: 0, value: ['gates.max'] });
    expect([store.get('n'), store.get('gates.max')]).toEqual([1, 2]);
    expect(heard).toEqual([
      [{ path: 'n', value: 3, origin: 'local' }],
      [{ path: 'gates.max', value: 2, origin: 'local' }, { path: 'n', value: 1, origin: 'local' }],
    ]);
  });

  it('a lock by a layer without canLock is ignored with a warning', () => {
    const { store } = make(schema, { flags: every(1), project: { ...every(2), [LOCKS_RECORD]: ['n'] } }, []);
    expect([store.get('n'), store.get('n'), store.layers()[1]!.locks]).toEqual([1, 1, []]);
    expect(warnings().filter((text) => text.includes('project'))).toHaveLength(1);
  });

  it('the farther of two locks holds', () => {
    const { store } = make(schema, { flags: every(1), project: { ...every(2), [LOCKS_RECORD]: ['n'] }, user: { ...every(3), [LOCKS_RECORD]: ['n'] } }, ['project', 'user']);
    expect(store.get('n')).toBe(3);
  });

  it('a group\'s lock reaches its leaves and not one its layer may not hold', () => {
    const { store, caches } = make(schema, { flags: every(1), project: { ...every(2), [LOCKS_RECORD]: ['gates'] }, user: every(3) });
    expect(store.values()).toEqual({ gates: { max: 2, min: 1 }, n: 1 });
    caches.project.set(LOCKS_RECORD, ['']);
    expect(store.values()).toEqual({ gates: { max: 2, min: 1 }, n: 2 });
    caches.project.set(LOCKS_RECORD, ['gate', 'gates.ma']);
    expect(store.values()).toEqual({ gates: { max: 1, min: 1 }, n: 1 });
    caches.project.set(LOCKS_RECORD, 'n');
    expect(store.get('n')).toBe(1);
  });

  it('$locks is in neither stored() nor entries told to subscribers', () => {
    const cache = cacheOf({ n: 1, [LOCKS_RECORD]: ['n'] });
    const { store, heard } = storeOf(schema, cache);
    expect(store.stored()).toEqual({ n: 1 });
    cache.set(LOCKS_RECORD, []);
    expect(heard).toEqual([]);
    const { store: several, caches, heard: told } = make(schema, { project: { n: 1, [LOCKS_RECORD]: ['n'], [VERSION_RECORD]: 2 } });
    expect(several.stored()).toEqual({ n: 1 });
    caches.project.set(LOCKS_RECORD, []);
    expect(told).toEqual([[]]);
    expect(() => createPrefsStore(group({ [LOCKS_RECORD]: number() }), cacheOf())).toThrow(/reserved/);
  });
});

describe('the layers of a store', () => {
  const schema = group({ n: number(), m: number() });
  const layer = (name: string, extra: object = {}): PrefCacheLayer => ({ name, cache: cacheOf(), ...extra });

  it('names must be unique', () => {
    expect(() => createPrefsStore(schema, { layers: [layer('a'), layer('a', { readOnly: true })] })).toThrow(/two layers named "a"/);
  });

  it('throws where a write would have no one place to go', () => {
    const open = (layers: PrefCacheLayer[], writes?: string) => () => createPrefsStore(schema, { layers, ...(writes === undefined ? {} : { writes }) });
    expect(open([])).toThrow(/no layers/);
    expect(open([layer('a')], 'b')).toThrow(/"b"/);
    expect(open([layer('a'), layer('b', { readOnly: true })], 'b')).toThrow(/readOnly/);
    expect(open([layer('a'), layer('b')])).toThrow(/writes/);
    const one = open([layer('a', { readOnly: true }), layer('b')])();
    one.set('n', 4);
    expect([one.writable, one.holding('n')]).toEqual([true, ['b']]);
    const fixed = open([layer('a', { readOnly: true }), layer('b', { readOnly: true })])();
    expect(fixed.writable).toBe(false);
    fixed.set('n', 4);
    expect([fixed.get('n'), fixed.layers().map(({ writable }) => writable)]).toEqual([0, [false, false]]);
    expect(open([layer('a', { readOnly: true })])().writable).toBe(false);
  });

  it('are listed with what can be written now', async () => {
    const layers = [layer('flags', { readOnly: true }), layer('user', { label: 'You' }), layer('org')];
    const store = createPrefsStore(schema, { layers, writes: 'user' });
    expect(store.layers()).toEqual([
      { name: 'flags', label: 'flags', writable: false, locks: [] }, { name: 'user', label: 'You', writable: true, locks: [] },
      { name: 'org', label: 'org', writable: true, locks: [] },
    ]);
    layers[2]!.cache.stopWriting();
    expect([store.layers()[2]!.writable, store.writable]).toEqual([false, true]);
    const alone = createPrefsStore(schema, cacheOf());
    expect(alone.layers()).toEqual([{ name: 'user', label: 'user', writable: true, locks: [] }]);
    await Promise.all([alone.close(), store.close()]);
    expect([...alone.layers(), ...store.layers()].some(({ writable }) => writable)).toBe(false);
  });

  it('hears a change to any of them, telling only of the leaves that read differently', () => {
    const { store, caches, heard } = make(schema, { project: { n: 2 } });
    caches.user.set('n', 3);
    caches.user.set('stray', 3);
    caches.shipped.set('m', 4);
    caches.shipped.set('n', 4);
    caches.project.delete('n');
    expect(heard).toEqual([[], [], [{ path: 'm', value: 4, origin: 'local' }], [], [{ path: 'n', value: 3, origin: 'local' }]]);
    expect(store.stored()).toEqual({ n: 3, m: 4, stray: 3 });
  });

  it('tells of a value stored for an option other than the current one', () => {
    const { caches, heard } = make(group({ n: scoped() }), { project: { n: where({ ui: 1 }) } });
    caches.user.set('n', where({ ui: 2 }));
    caches.user.set('n', where({ core: 2 }));
    expect(heard).toEqual([[], [{ path: 'n', value: 0, origin: 'local' }]]);
  });

  it('flush and close send every layer\'s writes, and a closed store keeps what it read', async () => {
    const kept = [new Map<string, unknown>(), new Map<string, unknown>()];
    const layers = kept.map((backing, i) => ({ name: `l${i}`, cache: createRecordCache({ storage: createMemoryAdapter(backing), prefix: '' }) }));
    const store = createPrefsStore(schema, { layers, writes: 'l0' });
    layers.forEach(({ cache }, i) => cache.set('n', i + 1));
    expect([await store.flush(), kept.map((backing) => backing.get('n'))]).toEqual([true, [1, 2]]);
    await store.whenRead();
    expect(await store.read()).toBe(true);
    layers[1]!.cache.set('m', 5);
    expect([await store.close(), kept[1]!.get('m')]).toEqual([true, 5]);
    layers[0]!.cache.set('n', 9);
    expect([store.get('n'), store.get('n', { layer: 'l1' }), store.get('m'), store.writable, store.closed]).toEqual([1, 2, 5, false, true]);
  });

  it('a scoped reset reads through a layered store without failing', () => {
    const { store } = make(group({ n: scoped() }), { user: { n: where({ ui: 1 }, 2) } });
    expect(store.resetReading('n', at('ui')).value).toBe(2);
    const selection: PrefSelection = { where: 'ui' };
    expect(store.isAtReset('n', { at: selection })).toBe(false);
  });
});
