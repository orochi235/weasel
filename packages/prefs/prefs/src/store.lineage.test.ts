import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { type PrefGroup, type PrefLeaf, type PrefLineage, prefLeaves, type PrefParentOf, PREF_ELSE } from '@weasel-js/prefs-schema';
import { createDefaultsSource } from './defaultsSource';
import { lineageSource } from './lineageSource';
import { openPrefsSync } from './open';
import { createSnapshots, type SnapshotSource } from './snapshot';
import { checkPrefScopes, prefSelectors } from './splitCheck';
import { recordValue } from './stamp';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';

const byLastSlash: PrefParentOf = (id) => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined);
const num = (name: string, by: string, def: number, extra: object = {}) => ({
  kind: 'number' as const, name, description: '', default: def, scopes: [{ selector: by, ...extra }],
});

const GATES = { name: 'Gates', admits: ['where'], children: { max: num('Max', 'where', 40) } } satisfies PrefGroup;

const MODE = 'look.mode';
/** Dark and dim follow the group `night`; light follows nothing. */
const LOOK = {
  name: 'Look',
  children: {
    look: {
      name: 'Look',
      children: {
        mode: {
          kind: 'enum', name: 'Mode', description: '', default: 'dark',
          options: [{ value: 'dark', label: 'Dark', parent: 'night' }, { value: 'dim', label: 'Dim', parent: 'dark' }, { value: 'light', label: 'Light' }],
          groups: [{ value: 'night', label: 'Night' }],
        },
      },
    },
    gap: num('Gap', MODE, 4),
  },
} satisfies PrefGroup;

const cacheOf = (initial: [string, unknown][] = []) => createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
const make = <S extends PrefGroup>(schema: S, lineage?: PrefLineage, initial: [string, unknown][] = []) => {
  const cache = cacheOf(initial);
  return { cache, store: createPrefsStore(schema, cache, undefined, undefined, 0, undefined, lineage) };
};
const maxAt = (store: PrefsStore<typeof GATES>, where: string) => store.get('max', { at: { where } });

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());
const warnings = (): string[] => warn.mock.calls.map(([text]) => String(text));

describe('a store whose admitted selector has parents', () => {
  it('follows weasel, then all', () => {
    const { store } = make(GATES, { where: byLastSlash });
    store.set('max', 20, { at: { where: 'weasel' } });
    expect(maxAt(store, 'weasel/ui/Slider')).toBe(20);
    expect(maxAt(store, 'onto')).toBe(40);
    store.set('max', 50, { at: { where: PREF_ELSE } });
    expect(maxAt(store, 'onto')).toBe(50);
    expect(maxAt(store, 'weasel/ui/Slider')).toBe(20);
    expect(store.get('max', { at: { where: PREF_ELSE } })).toBe(50);
  });

  it('stores the flat shape', () => {
    const { store, cache } = make(GATES, { where: byLastSlash });
    store.set('max', 20, { at: { where: 'weasel' } });
    store.set('max', 50, { at: { where: PREF_ELSE } });
    const flat = { $by: 'where', $in: { weasel: 20 }, $else: 50 };
    expect(store.scope('max')).toEqual(flat);
    expect(recordValue(cache.get('max'))).toEqual(flat);
  });

  it('folds weights over what each option follows', () => {
    const { store } = make(GATES, { where: byLastSlash }, [['max', { $by: 'where', $in: { weasel: 20 }, $else: 50 }]]);
    expect(store.get('max', { weights: { where: { 'weasel/ui': 1, onto: 1 } } })).toBe(35);
  });

  it('writes at the nearest ancestor a closed list names where it leaves the option out', () => {
    const schema = { ...GATES, children: { max: num('Max', 'where', 40, { overrides: ['weasel', 'onto'] }) } } satisfies PrefGroup;
    const { store } = make(schema, { where: byLastSlash });
    store.set('max', 7, { at: { where: 'weasel/ui' } });
    expect(store.scope('max')).toEqual({ $by: 'where', $in: { weasel: 7 } });
  });

  it('takes ids that name something every object has', () => {
    const { store } = make(GATES, { where: byLastSlash });
    store.set('max', 1, { at: { where: '__proto__' } });
    store.set('max', 2, { at: { where: 'constructor' } });
    expect(maxAt(store, '__proto__/a')).toBe(1);
    expect(maxAt(store, 'constructor/a')).toBe(2);
    expect(maxAt(store, 'toString/a')).toBe(40);
    expect(store.values({ at: { where: '__proto__/a' } })).toEqual({ max: 1 });
  });

  it('is opened with a lineage by openPrefsSync', () => {
    const store = openPrefsSync(GATES, { storage: createMemoryAdapter(), prefix: 'p.', lineage: { where: byLastSlash } });
    store.set('max', 20, { at: { where: 'weasel' } });
    expect(maxAt(store, 'weasel/ui')).toBe(20);
  });
});

describe('a store whose enum selector has parents and groups', () => {
  it('an enum group holds a value and is never chosen', async () => {
    const backing = new Map<string, unknown>();
    const open = () => openPrefsSync(LOOK, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = open();
    store.set('gap', 9, { at: { [MODE]: 'night' } });
    expect(store.get('gap')).toBe(9);
    expect(store.get('gap', { at: { [MODE]: 'dim' } })).toBe(9);
    expect(store.get('gap', { at: { [MODE]: 'light' } })).toBe(4);
    store.set(MODE, 'night' as never);
    expect(store.get(MODE)).toBe('dark');
    await store.close();
    const again = open();
    expect(again.scope('gap')).toEqual({ $by: MODE, $in: { night: 9 } });
    expect(again.get('gap', { at: { [MODE]: 'night' } })).toBe(9);
    again.set('gap', 3, { at: { [MODE]: 'light' } });
    expect(again.scope('gap')).toEqual({ $by: MODE, $in: { light: 3, night: 9 } });
  });

  it("$else names an enum's shared value", () => {
    const { store } = make(LOOK);
    store.set('gap', 5);
    store.set('gap', 6, { at: { [MODE]: PREF_ELSE } });
    expect(store.scope('gap')).toEqual({ $by: MODE, $in: { dark: 5 }, $else: 6 });
    expect(store.get('gap')).toBe(5);
    expect(store.get('gap', { at: { [MODE]: PREF_ELSE } })).toBe(6);
  });

  it('the selector reads its current option at a group or $else', () => {
    const { store } = make(LOOK, undefined, [['gap', { $by: MODE, $in: { night: 9, dark: 1 }, $else: 6 }]]);
    for (const [option, gap] of [['night', 9], [PREF_ELSE, 6]] as const) {
      expect(store.values({ at: { [MODE]: option } })).toEqual({ look: { mode: 'dark' }, gap });
      expect(store.get(MODE, { at: { [MODE]: option } })).toBe('dark');
    }
    store.set(MODE, 'light');
    expect(store.get(MODE, { at: { [MODE]: 'night' } })).toBe('light');
    expect(store.get(MODE, { at: { [MODE]: 'dim' } })).toBe('dim');
  });

  it('writes at a group a closed list leaves out where that group reads', () => {
    const closedTo = (overrides: string[]) => {
      const mode = LOOK.children.look.children.mode;
      const groups = [...mode.groups, { value: 'late', label: 'Late', parent: 'night' }];
      return { name: 'S', children: { mode: { ...mode, groups }, gap: num('Gap', 'mode', 4, { overrides }) } } satisfies PrefGroup;
    };
    const { store: listed } = make(closedTo(['night']));
    listed.set('gap', 7, { at: { mode: 'late' } });
    expect(listed.scope('gap')).toEqual({ $by: 'mode', $in: { night: 7 } });
    const { store: unlisted } = make(closedTo(['light']));
    unlisted.set('gap', 7, { at: { mode: 'late' } });
    expect(unlisted.scope('gap')).toEqual({ $by: 'mode', $in: {}, $else: 7 });
    expect(unlisted.get('gap', { at: { mode: 'late' } })).toBe(7);
  });

  it('$else names the shared value of each of two nested selectors', () => {
    const { mode } = LOOK.children.look.children;
    const size = { ...mode, name: 'Size', default: 's', options: ['s', 'l'].map((value) => ({ value, label: value })), groups: [] };
    const schema = {
      name: 'S', children: { mode, size, gap: { ...num('Gap', 'mode', 4), scopes: [{ selector: 'mode' }, { selector: 'size' }] } },
    } satisfies PrefGroup;
    const { store } = make(schema);
    store.set('gap', 5, { at: { mode: PREF_ELSE } });
    expect(store.scope('gap')).toEqual({ $by: 'mode', $in: {}, $else: { $by: 'size', $in: { s: 5 } } });
    store.set('gap', 6, { at: { mode: PREF_ELSE, size: PREF_ELSE } });
    expect(store.scope('gap')).toEqual({ $by: 'mode', $in: {}, $else: { $by: 'size', $in: { s: 5 }, $else: 6 } });
    store.set('gap', 7, { at: { size: PREF_ELSE } });
    expect(store.scope('gap')).toEqual({ $by: 'mode', $in: { dark: 7 }, $else: { $by: 'size', $in: { s: 5 }, $else: 6 } });
    expect(store.get('gap', { at: { mode: PREF_ELSE, size: 'l' } })).toBe(6);
  });

  it('a selector stored split reads at $else what it splits is read at', () => {
    const { mode } = LOOK.children.look.children;
    const style = { ...mode, name: 'Style', default: 'plain', options: ['plain', 'bold'].map((value) => ({ value, label: value })), groups: [] };
    const schema = { name: 'S', children: { mode, style, gap: num('Gap', 'mode', 4), pad: num('Pad', 'style', 0) } } satisfies PrefGroup;
    const { store } = make(schema, undefined, [
      ['style', { $by: 'mode', $in: { dark: 'bold' }, $else: 'plain' }],
      ['pad', { $by: 'style', $in: { plain: 1, bold: 2 }, $else: 3 }],
    ]);
    const at = { mode: PREF_ELSE };
    expect(store.values({ at })).toEqual({ mode: 'dark', style: 'plain', gap: 4, pad: 1 });
    expect(store.get('style', { at })).toBe('plain');
    expect(store.get('style', { at, weights: {} })).toBe('plain');
    // Named itself, it is what it would be under the rest of `at`.
    expect(store.values({ at: { ...at, style: PREF_ELSE } })).toEqual({ mode: 'dark', style: 'plain', gap: 4, pad: 3 });
    expect(store.values({ at: { style: PREF_ELSE } })).toEqual({ mode: 'dark', style: 'bold', gap: 4, pad: 3 });
  });

  it('reads the same for a schema at its defaults, with no store', () => {
    const schema = {
      ...LOOK, children: { ...LOOK.children, gap: { ...num('Gap', MODE, 4), defaultScope: { $by: MODE, $in: { night: 9 }, $else: 6 } } },
    } satisfies PrefGroup;
    const source = createDefaultsSource(schema);
    expect(source.values()).toEqual({ look: { mode: 'dark' }, gap: 9 });
    expect(source.values({ at: { [MODE]: PREF_ELSE } })).toEqual({ look: { mode: 'dark' }, gap: 6 });
    expect(source.scope('gap')).toEqual(make(schema).store.scope('gap'));
  });
});

describe('values at a scope', () => {
  it('values at a scope is one object until something changes', () => {
    const { store } = make({ ...LOOK, admits: ['where'] }, { where: byLastSlash });
    const read = () => store.values({ at: { [MODE]: 'light', where: 'weasel' } });
    const first = read();
    expect(read()).toBe(first);
    expect(store.values({ at: { where: 'weasel', [MODE]: 'light' } })).toBe(first);
    expect(store.values({ at: { [MODE]: 'dim', where: 'weasel' } })).not.toBe(first);
    store.set('gap', 8, { at: { [MODE]: 'light' } });
    expect(read()).not.toBe(first);
    expect(read()).toEqual({ look: { mode: 'light' }, gap: 8 });
  });
});

/** Parents an app changes while a store is open. */
function livingParents(parents: Record<string, string>) {
  const heard = new Set<() => void>();
  return {
    heard,
    move(id: string, to: string) {
      parents[id] = to;
      for (const changed of [...heard]) changed();
    },
    lineage: {
      where: {
        parentOf: (id: string) => (Object.hasOwn(parents, id) ? parents[id] : undefined),
        subscribe: (changed: () => void) => {
          heard.add(changed);
          return () => void heard.delete(changed);
        },
      },
    } satisfies PrefLineage,
  };
}

describe('parents that change while a store is open', () => {
  const stored: [string, unknown][] = [['max', { $by: 'where', $in: { a: 1, b: 2 } }]];

  it('live parents tell subscribers', async () => {
    const living = livingParents({ x: 'a', y: 'x' });
    const { store } = make(GATES, living.lineage, stored);
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    const now = store.values();
    const atY = store.values({ at: { where: 'y' } });
    expect(atY).toEqual({ max: 1 });
    living.move('x', 'b');
    expect(heard).toEqual([[]]);
    expect(maxAt(store, 'y')).toBe(2);
    expect(store.values({ at: { where: 'y' } })).toEqual({ max: 2 });
    expect(store.values()).toBe(now);
    await store.close();
    expect(living.heard.size).toBe(0);
  });

  it('tells once for a batch that moves a parent and writes', () => {
    const living = livingParents({ x: 'a' });
    const { store } = make(GATES, living.lineage, stored);
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    store.batch(() => {
      living.move('x', 'b');
      expect(maxAt(store, 'x')).toBe(2);
      store.set('max', 9, { at: { where: PREF_ELSE } });
    });
    expect(heard).toEqual([[{ path: 'max', value: 9, origin: 'local' }]]);
  });

  it('names each leaf whose current value the change moved', () => {
    const leaves = prefLeaves(LOOK);
    let parent = 'night';
    const source: SnapshotSource = {
      leaves,
      cache: cacheOf([['gap', { $by: MODE, $in: { night: 9, light: 2 } }]]),
      selectors: prefSelectors(leaves),
      groups: new Map([[MODE, ['night']]]),
      chainOf: (_, option) => [option, parent],
    };
    const snapshots = createSnapshots(source);
    expect(snapshots.reread()).toEqual([]);
    const first = snapshots.current();
    expect(first.byPath.get('gap')).toBe(9);
    expect(snapshots.reread()).toEqual([]);
    expect(snapshots.current()).toBe(first);
    parent = 'light';
    expect(snapshots.reread()).toEqual(['gap']);
    expect(snapshots.current().byPath.get('gap')).toBe(2);
  });

  it('asks for a parent once until a change, and drops only the chains of the selector that changed', () => {
    const living = livingParents({ x: 'a' });
    const parentOf = vi.fn(living.lineage.where.parentOf);
    const plain = vi.fn((_: string) => undefined);
    const lineage = lineageSource(new Map(), new Set(['where', 'who', 'when']), { where: { ...living.lineage.where, parentOf }, who: plain });
    const stop = lineage.subscribe(() => {});
    const read = () => [lineage.chainOf!('where', 'x'), lineage.chainOf!('who', 'x'), lineage.chainOf!('when', 'x')];
    read();
    expect(read()).toEqual([['x', 'a'], ['x'], ['x']]);
    expect(parentOf).toHaveBeenCalledTimes(2);
    expect(plain).toHaveBeenCalledTimes(1);
    living.move('x', 'b');
    expect(read()[0]).toEqual(['x', 'b']);
    expect(plain).toHaveBeenCalledTimes(1);
    stop();
    expect(living.heard.size).toBe(0);
  });
});

describe('what a store says of its lineage', () => {
  const enumOf = (extra: object): PrefLeaf => ({ kind: 'enum', name: 'E', description: '', default: 'a', ...extra }) as PrefLeaf;
  const opt = (value: string, parent?: string) => ({ value, label: value, ...(parent === undefined ? {} : { parent }) });

  it('has no chain where no selector has parents', () => {
    const plain = { ...LOOK, children: { mode: enumOf({ options: [opt('a'), opt('b')] }) } };
    expect(lineageSource(prefLeaves(plain), new Set(['where'])).chainOf).toBeUndefined();
    expect(lineageSource(prefLeaves(plain), new Set(['where']), {}).chainOf).toBeUndefined();
    expect(make(plain).store.chainOf).toBeUndefined();
    expect(make(LOOK).store.chainOf?.(MODE, 'dim')).toEqual(['dim', 'dark', 'night']);
  });

  it('warns once each', () => {
    const schema: PrefGroup = {
      name: 'S', admits: ['where'],
      children: {
        lost: enumOf({ options: [opt('a', 'gone'), opt('b')], groups: [{ value: 'g', label: 'G', parent: 'nowhere' }] }),
        both: enumOf({ options: [opt('a'), opt('b')], groups: [{ value: 'b', label: 'B' }] }),
        kept: enumOf({ options: [opt('a'), opt(PREF_ELSE)] }),
        max: num('Max', 'where', 1),
      },
    };
    expect(checkPrefScopes(schema).map(({ code, at }) => [at, code])).toEqual([['lost', 'parent'], ['lost', 'parent'], ['both', 'group'], ['kept', 'reserved']]);
    const { store } = make(schema, { where: (id) => (id === 'x' ? 'y' : 'x'), both: byLastSlash, elsewhere: byLastSlash });
    for (const about of [/"a" .*"gone"/, /"g" .*"nowhere"/, /group "b"/, /"\$else"/, /lineage.*"both".*enum/, /lineage.*"elsewhere"/]) {
      expect(warnings().filter((text) => about.test(text)), String(about)).toHaveLength(1);
    }
    expect(warnings()).toHaveLength(6);
    for (let i = 0; i < 2; i++) expect(store.get('max' as never, { at: { where: 'x' } })).toBe(1);
    expect(warnings()).toHaveLength(7);
    expect(warnings()[6]).toMatch(/^\[prefs\] the parent of "x"/);
  });

  it('lets a closed list name a group', () => {
    const schema = { ...LOOK, children: { ...LOOK.children, gap: num('Gap', MODE, 4, { overrides: { night: 7 } }) } } satisfies PrefGroup;
    const { store } = make(schema);
    expect(warnings()).toEqual([]);
    expect(store.get('gap')).toBe(7);
    store.set('gap', 8);
    expect(store.scope('gap')).toEqual({ $by: MODE, $in: { night: 8 } });
  });

  it('opens over a schema whose enums lack fields', () => {
    const schema: PrefGroup = {
      name: 'S',
      children: {
        bare: enumOf({}),
        odd: enumOf({ options: [opt('a'), null, opt('b', 'a')], groups: 'night' }),
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'bare' }, { selector: 'odd' }] },
      },
    };
    expect(checkPrefScopes(schema).map(({ code, path }) => [code, path])).toEqual([['not-enum', 'bare']]);
    const { store } = make(schema, undefined, [['gap', { $by: 'odd', $in: { a: 7 } }]]);
    expect(store.get('gap' as never, { at: { odd: 'b' } })).toBe(7);
  });
});
