import { describe, expect, it } from 'vitest';
import { PREF_ELSE } from '@weasel-js/prefs-schema';
import { autoRecord } from './stamp';
import { LOCKS_RECORD } from './layers';
import { createPrefsStore, type PrefChange } from './store';
import { group, layerOf, MODE, number, type Records, storeOver } from './store.notices.fixture';

const by = ($by: string) => ($in: Records, ...rest: [unknown?]) => ({ $by, $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
const where = by('where');
const mode = by('mode');
const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }), m: number() });

/** A store over a near layer and a far one that another writer may write, with `then` run by a listener on far's cache that
 *  heard of each of its changes first. */
const make = (near: Records, far: Records, then: (near: ReturnType<typeof layerOf>, far: ReturnType<typeof layerOf>, name: string) => void, remote = true) => {
  const layers = [layerOf(near), layerOf(far, remote)] as const;
  layers[1].cache.subscribe((changes) => then(...layers, changes[0]!.name));
  const store = storeOver(schema, layers);
  const heard: (readonly [string, unknown, PrefChange['origin']])[][] = [];
  store.subscribe((changes) => heard.push(changes.map(({ path, value, origin }) => [path, value, origin])));
  return { store, near: layers[0], far: layers[1], heard };
};

describe('a write to one layer, heard of after a later one to another', () => {
  it('is told in its own notice, with its own origin', () => {
    const { far, heard } = make({}, { n: 1 }, (near, _, name) => name === 'n' && near.write('m', 1));
    far.write('n', where({ ui: 5 }, 1));
    far.write('n', 2);
    expect(heard).toEqual([[['m', 1, 'local']], [['n', 1, 'remote']], [], [['n', 2, 'remote']]]);
  });

  it('is told as nothing where the later one hides it', () => {
    const { far, heard } = make({}, {}, (near) => near.write('n', 1));
    far.write('n', 5);
    expect(heard).toEqual([[['n', 1, 'local']], []]);
  });

  it('is told where each hides what the other changed', () => {
    const { far, heard } = make({}, {}, (near) => near.write('n', where({ ui: 1 }, 1)));
    far.write('n', where({ ui: 1 }, 1));
    expect(heard).toEqual([[], [['n', 1, 'remote']]]);
  });

  it('tells of the leaves its selector splits, once', () => {
    const { far, heard } = make({ n: mode({ dark: 1, light: 2 }) }, {}, (near) => near.write('m', 3));
    far.write('mode', 'light');
    expect(heard).toEqual([[['m', 3, 'local']], [['mode', 'light', 'remote'], ['n', 2, 'remote']]]);
  });

  it('tells of the leaves its lock changed', () => {
    const { far, heard } = make({ n: 1, m: 1 }, { n: 2 }, (near) => near.write('m', 3));
    far.write(LOCKS_RECORD, ['n']);
    expect(heard).toEqual([[['m', 3, 'local']], [['n', 2, 'remote']]]);
  });

  it('is told once in a batch with it', () => {
    const { store, near, far, heard } = make({}, {}, () => {});
    store.batch(() => {
      far.write('n', 5);
      near.write('n', 1);
      far.write('m', 2);
    });
    expect(heard).toEqual([[['n', 1, 'local'], ['m', 2, 'remote']]]);
  });
});

it.each([true, false])('two writes to one record, the second from a listener, are each told, several layers: %s', (several) => {
  const layer = layerOf({ n: 1 });
  layer.cache.subscribe(([change]) => { if (change!.value === 5) layer.write('n', 6); });
  const store = several ? storeOver(schema, [layerOf(), layer]) : createPrefsStore(schema, layer.cache);
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  layer.write('n', 5);
  expect(heard).toEqual([[{ path: 'n', value: 6, origin: 'local' }], [{ path: 'n', value: 6, origin: 'local' }]]);
});

it('leaves changes through a proposed scope for the selector’s own notice', () => {
  const near = layerOf();
  const far = layerOf({ density: 'light' }, true);
  const schema = group({
    mode: MODE, density: MODE, m: number(),
    n: number({
      scopes: [{ selector: 'mode', overrides: { dark: by('density')({ dark: 7, light: 9 }) } }, { selector: 'density' }],
      defaultScope: mode({}, 4),
    }),
  });
  far.cache.subscribe(([change]) => { if (change!.name === 'density') near.write('m', 3); });
  const store = storeOver(schema, [near, far]);
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  expect(store.get('n')).toBe(9);
  far.write('density', 'dark');
  expect(heard.filter(({ path }) => path === 'n')).toEqual([{ path: 'n', value: 7, origin: 'remote' }]);
});

it('announces locking and unlocking a scope even while its current value stays put', () => {
  const near = layerOf({ n: mode({ light: 8 }, 4) });
  const far = layerOf({ n: 4 });
  const store = storeOver(schema, [near, far]);
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  expect(store.get('n', { at: { mode: 'light' } })).toBe(8);
  far.write(LOCKS_RECORD, ['n']);
  expect(store.get('n', { at: { mode: 'light' } })).toBe(4);
  far.write(LOCKS_RECORD, undefined);
  expect(store.get('n', { at: { mode: 'light' } })).toBe(8);
  expect(heard).toEqual([
    { path: 'n', value: 4, origin: 'local' },
    { path: 'n', value: 4, origin: 'local' },
  ]);
});

it.each([false, true])('names a leaf when a lock changes its Auto state (%s)', (auto) => {
  const near = layerOf({ n: auto ? autoRecord(0) : 4 });
  const far = layerOf({ n: 4 });
  const store = storeOver(group({ n: number({ auto: { value: 4 } }) }), [near, far]);
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  expect(store.isAuto('n')).toBe(auto);
  far.write(LOCKS_RECORD, ['n']);
  expect(store.isAuto('n')).toBe(false);
  expect(heard).toEqual(auto ? [{ path: 'n', value: 4, origin: 'local' }] : []);
});
