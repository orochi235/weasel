/** What three apps wrote by hand to keep prefs in several places, done by a store's layers alone. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMemoryAdapter, createRecordCache, type StorageChange, type SyncStorageAdapter } from '@weasel-js/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPrefsSync, pref, type PrefChange, type PrefGroup, prefLeafAt, type PrefLayer, prefStoredReset } from './index';
import { prefsFile } from './node';
import { migratedView } from './readOnlyCaches';

vi.setConfig({ testTimeout: 60_000 });

const closing: (() => unknown)[] = [];
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(async () => {
  for (const close of closing.splice(0).reverse()) await close();
  vi.restoreAllMocks();
});
/** Opens a store as an app does, and closes it after the test. */
const open = <S extends PrefGroup>(schema: S, layers: readonly PrefLayer[], more: { writes?: string; lineage?: Parameters<typeof openPrefsSync>[1]['lineage'] } = {}) => {
  const store = openPrefsSync(schema, { layers, ...more });
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  closing.push(store.close);
  return { store, heard };
};
const until = (check: () => void): Promise<void> => vi.waitFor(check, { timeout: 45_000, interval: 5 });

// Stands in for a storage adapter that renamed some keys to the shown repository's as they passed, told the store of all that
// differed when another was shown, and copied the shared values into each repository the first time.
describe('per-repository keys', () => {
  const SCHEMA = pref.group('Dashboard', {
    map: pref.group('Map', { invert: pref.boolean('Invert', false, { layers: ['repo', 'user'] }) }),
    audits: pref.group('Audits', { colorBy: pref.enum('Color by', 'age', ['age', 'cost', 'kind'], { layers: ['repo', 'user'] }) }),
    theme: pref.enum('Theme', 'dark', ['dark', 'light']),
  });
  const layerOf = (storage: SyncStorageAdapter, repo: string) => ({ storage, prefix: `dash.repo.${repo}/` });
  const opened = (browser: Map<string, unknown>) => {
    const storage = createMemoryAdapter(browser);
    // No repository is shown yet.
    const layers = [{ name: 'repo', values: {} }, { name: 'user', storage, prefix: 'dash.prefs.' }];
    const { store, heard } = open(SCHEMA, layers, { writes: 'user' });
    return { store, heard, show: (repo: string | undefined) => store.setLayer('repo', repo === undefined ? undefined : layerOf(storage, repo)) };
  };

  it('each repository keeps its own, and starts from what is kept for all', async () => {
    const browser = new Map<string, unknown>();
    const { store, heard, show } = opened(browser);
    store.set('audits.colorBy', 'cost');
    store.set('theme', 'light');
    show('weasel');
    expect(store.get('audits.colorBy')).toBe('cost');
    store.set('audits.colorBy', 'kind');
    store.set('map.invert', true);
    heard.length = 0;
    show('blits/2.0');
    expect(Object.fromEntries(heard.map(({ path, value }) => [path, value]))).toEqual({ 'map.invert': false, 'audits.colorBy': 'cost' });
    store.set('theme', 'dark');
    show('weasel');
    expect(store.values()).toEqual({ map: { invert: true }, audits: { colorBy: 'kind' }, theme: 'dark' });
    show(undefined);
    expect(store.values()).toEqual({ map: { invert: false }, audits: { colorBy: 'cost' }, theme: 'dark' });

    expect(await store.flush()).toBe(true);
    const again = opened(browser);
    again.show('weasel');
    expect(again.store.values()).toEqual({ map: { invert: true }, audits: { colorBy: 'kind' }, theme: 'dark' });
  });

  it('hears another tab change the repository shown, and none of the others', async () => {
    const browser = new Map<string, unknown>();
    const [mine, theirs] = [opened(browser), opened(browser)];
    mine.show('weasel');
    theirs.show('blits');
    theirs.store.set('map.invert', true);
    await theirs.store.flush();
    theirs.show('weasel');
    theirs.store.set('audits.colorBy', 'kind');
    await theirs.store.flush();
    await until(() => expect(mine.store.get('audits.colorBy')).toBe('kind'));
    expect(mine.heard.map(({ path }) => path)).toEqual(['audits.colorBy']);
  });
});

/** Settings a server keeps under `names`, as an app's fetches to it: `save` answers with all it holds, or why not. */
class Server {
  isUp = true;
  readonly saved: object[] = [];
  /** Whom it tells of each change, where it does. */
  tell?: (all: Record<string, unknown>) => void;
  constructor(readonly held: Record<string, unknown>, readonly allows: (name: string, value: unknown) => boolean = () => true) {}

  async load(): Promise<Record<string, unknown>> {
    if (!this.isUp) throw new Error('fetch failed');
    return { ...this.held };
  }
  async save(name: string, value: unknown): Promise<{ ok: boolean }> {
    if (!this.isUp) throw new Error('fetch failed');
    this.saved.push({ [name]: value });
    if (!this.allows(name, value)) return { ok: false };
    this.held[name] = value;
    this.tell?.({ ...this.held });
    return { ok: true };
  }
}

/** The adapter an app writes over its server's settings. It answers with what this browser last saw of them, kept in `seen`. */
function serverStorage(schema: PrefGroup, seen: SyncStorageAdapter) {
  let server: Server | undefined;
  const listeners = new Set<{ prefix: string; on: (changes: StorageChange[]) => void }>();
  const plain = (record: unknown): unknown => (record && typeof record === 'object' && 'value' in record ? record.value : record);
  const take = async (all: Record<string, unknown>): Promise<void> => {
    const changes: StorageChange[] = [];
    for (const [name, value] of Object.entries(all)) {
      if (plain(await seen.get(name)) === value) continue;
      await seen.set(name, value);
      changes.push([name, value]);
    }
    for (const { on } of listeners) if (changes.length > 0) on(changes);
  };
  const send = async (name: string, value: unknown, to: Server | undefined): Promise<void> => {
    if (!to || !prefLeafAt(schema, name)) return;
    // Refused: what the server holds is shown again.
    if (!(await to.save(name, value)).ok) await take(await to.load());
  };
  const storage: SyncStorageAdapter = {
    ...seen,
    set: async (name, record) => {
      const to = server;
      await seen.set(name, record);
      await send(name, plain(record), to);
    },
    // The server has no way to forget one, so a reset sends the default.
    delete: async (name) => {
      const to = server;
      await seen.delete(name);
      const leaf = prefLeafAt(schema, name);
      if (leaf) await send(name, prefStoredReset(leaf), to);
    },
    subscribe: (prefix, on) => {
      const listener = { prefix, on };
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return {
    storage, take,
    /** Reads and sets those of `to` from here on. While it is down, what was last seen stands. */
    bind: async (to: Server): Promise<void> => {
      server = to;
      await to.load().then(take, () => {});
    },
  };
}

// Stands in for a storage adapter that sent some prefs' keys to a server and the rest to the browser, kept a copy of the
// server's there as well, and told the store of what the server held.
describe('prefs kept on a server', () => {
  const SCHEMA = pref.group('Runs', {
    delves: pref.number('Delve lanes', 2, { min: 0, layers: ['server'] }),
    delveRefill: pref.boolean('Refill delves', true, { layers: ['server'] }),
    sort: pref.enum('Sort by', 'age', ['age', 'cost']),
  });
  const opened = (seen = new Map<string, unknown>(), user = new Map<string, unknown>()) => {
    const { storage, bind } = serverStorage(SCHEMA, createMemoryAdapter(seen));
    // Opened before `bind` gives it the server, which matters: a store stamps the unstamped records it opens on and writes them
    // back, and to a server already given that would send what was last seen over what it holds since.
    return { ...open(SCHEMA, [{ name: 'server', storage }, { name: 'user', storage: createMemoryAdapter(user) }], { writes: 'user' }), bind, user };
  };

  it('the server\'s are read from it and sent to it, a reset as the default, and the rest stay here', async () => {
    const server = new Server({ delves: 5, delveRefill: true });
    const { store, heard, bind, user } = opened();
    await bind(server);
    expect(heard).toContainEqual({ path: 'delves', value: 5, origin: 'remote' });
    store.set('delves', 6);
    store.set('sort', 'cost');
    expect([await store.flush(), server.saved, [...user.keys()]]).toEqual([true, [{ delves: 6 }], ['sort']]);
    store.reset('delves');
    await store.flush();
    expect([server.held.delves, store.get('delves')]).toEqual([2, 2]);
  });

  it('while the server is down the tab shows what it last saw, and sends what was set once it is back', async () => {
    const seen = new Map<string, unknown>();
    const server = new Server({ delves: 5, delveRefill: false });
    const first = opened(seen);
    await first.bind(server);
    await first.store.close();

    server.isUp = false;
    const { store, bind } = opened(seen);
    expect(store.values()).toEqual({ delves: 5, delveRefill: false, sort: 'age' });
    await bind(server);
    expect(store.get('delves')).toBe(5);
    store.set('delves', 7);
    expect([await store.flush(), store.get('delves')]).toEqual([false, 7]);
    server.isUp = true;
    expect([await store.flush(), server.held, server.saved]).toEqual([true, { delves: 7, delveRefill: false }, [{ delves: 7 }]]);
  });

  it('opening on what was last seen sends none of it over what the server holds since', async () => {
    const seen = new Map<string, unknown>();
    const server = new Server({ delves: 5, delveRefill: false });
    const first = opened(seen);
    await first.bind(server);
    await first.store.close();
    server.held.delves = 9;
    const { store, bind } = opened(seen);
    await bind(server);
    await store.flush();
    expect([store.get('delves'), server.held.delves, server.saved]).toEqual([9, 9, []]);
  });

  it('one the server refuses is shown as the server has it', async () => {
    const server = new Server({ delves: 5, delveRefill: true }, (_, value) => typeof value !== 'number' || value < 20);
    const { store, bind } = opened();
    await bind(server);
    store.set('delves', 50);
    await store.flush();
    await until(() => expect(store.get('delves')).toBe(5));
    expect(server.held.delves).toBe(5);
  });
});

// Stands in for two prefs kept in the browser and in a ledger both: the ledger's were copied over the browser's as the page
// loaded, and each change made here was sent to it.
describe('two prefs shared with a ledger', () => {
  const SCHEMA = pref.group('Settings', {
    inbox: pref.group('Inbox', {
      archiveDone: pref.boolean('Archive what is done', false, { layers: ['ledger'] }),
      order: pref.enum('Order by', 'asked', ['asked', 'due', 'kind'], { layers: ['ledger'] }),
    }),
    seal: pref.string('Seal', ''),
  });

  it('the ledger\'s win, each change goes to it, and those made elsewhere are heard', async () => {
    const ledger = new Server({ 'inbox.archiveDone': true, 'inbox.order': 'due' });
    // Kept by the browser alone, before the ledger had it.
    const browser = createMemoryAdapter(new Map([['inbox.order', 'kind'], ['seal', 'fox']]));
    const { storage, bind, take } = serverStorage(SCHEMA, createMemoryAdapter());
    const { store, heard } = open(SCHEMA, [{ name: 'ledger', storage }, { name: 'user', storage: browser }], { writes: 'user' });
    ledger.tell = (all) => void take(all);
    await bind(ledger);
    expect(store.values()).toEqual({ inbox: { archiveDone: true, order: 'due' }, seal: 'fox' });
    heard.length = 0;

    store.set('inbox.order', 'kind');
    await store.flush();
    expect(ledger.saved).toEqual([{ 'inbox.order': 'kind' }]);
    await ledger.save('inbox.archiveDone', false);
    await until(() => expect(store.get('inbox.archiveDone')).toBe(false));
    expect(heard).toEqual([{ path: 'inbox.order', value: 'kind', origin: 'local' }, { path: 'inbox.archiveDone', value: false, origin: 'remote' }]);
    // What was heard is not sent back.
    await store.flush();
    expect(ledger.saved).toHaveLength(2);
  });
});

// Stands in for a table built in, one in a machine's file over it, one in each repository's file over that, and a command's
// flags in front, each file read again whenever its time changed, and a bad row in one passed over.
describe('gates', () => {
  const HERE = { scopes: [{ selector: 'repo' }] };
  const SCHEMA = { ...pref.group('Stop gates', {
    unseen: pref.group('Unseen', { on: pref.boolean('On', true, HERE), at: pref.number('At', 1, { min: 0, ...HERE }) }),
    found: pref.group('Found', { on: pref.boolean('On', false, HERE), at: pref.number('At', 0.9, { min: 0, max: 1, ...HERE }) }),
    need: pref.number('Gates needed', 1, { min: 1, step: 1, ...HERE }),
    max: pref.number('Most passes', 40, { min: 1, step: 1, ...HERE }),
  }), admits: ['repo'] };
  /** A clone starts from the repository it was made of. */
  const lineage = { repo: (repo: string) => (repo === 'weasel-draw' ? 'weasel' : undefined) };
  let path: string;
  beforeEach(() => {
    const directory = mkdtempSync(join(tmpdir(), 'weasel-gates-'));
    path = join(directory, 'gates.json');
    closing.push(() => rmSync(directory, { recursive: true, force: true }));
  });
  /** One process's gates: the flags its command was given, over the machine's file. */
  const command = (flags: Record<string, unknown> = {}) => {
    const storage = prefsFile(path);
    closing.push(storage.close);
    return open(SCHEMA, [{ name: 'flags', values: flags }, { name: 'machine', label: 'This machine', storage }], { lineage });
  };

  it('flags come first, then the repository\'s row, the one it is a clone of, the machine\'s, and the built-in', () => {
    writeFileSync(path, `{
  "max": { "$by": "repo", "$else": 30, "$in": { "weasel": 12 } },
  "unseen.at": { "$by": "repo", "$in": { "weasel": 0.5 } },
  "need": "several",
  "found.on": true
}
`);
    const { store } = command({ 'found.at': 0.8 });
    const inRepo = (repo: string) => (['max', 'unseen.at', 'need', 'found.on', 'found.at'] as const).map((row) => store.get(row, { at: { repo } }));
    expect(inRepo('weasel')).toEqual([12, 0.5, 1, true, 0.8]);
    expect(inRepo('weasel-draw')).toEqual([12, 0.5, 1, true, 0.8]);
    expect(inRepo('blits')).toEqual([30, 1, 1, true, 0.8]);
    expect(store.origin('max', { at: { repo: 'weasel-draw' } })).toEqual({ from: 'value', at: { repo: 'weasel' }, layer: 'machine' });
    expect(store.origin('found.at', { at: { repo: 'blits' } }).layer).toBe('flags');
  });

  it('a row set for a repository or the machine is written in the one file, and reaches a drain already going', async () => {
    const drain = command({ need: 2 }).store;
    const { store } = command();
    store.set('max', 30);
    store.set('max', 12, { at: { repo: 'weasel' } });
    store.set('need', 3);
    expect(await store.flush()).toBe(true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ $version: 0, max: { $by: 'repo', $else: 30, $in: { weasel: 12 } }, need: { $by: 'repo', $else: 3, $in: {} } });
    await until(() => expect(drain.get('max', { at: { repo: 'weasel' } })).toBe(12));
    expect([drain.get('max', { at: { repo: 'blits' } }), drain.get('need')]).toEqual([30, 2]);
    store.reset('max', { at: { repo: 'weasel' } });
    await store.flush();
    await until(() => expect(drain.get('max', { at: { repo: 'weasel' } })).toBe(30));

    writeFileSync(path, '{ "max": 25 }');
    await until(() => expect([drain.get('max'), store.get('max'), store.get('need')]).toEqual([25, 25, 1]));
  });
});

it('preserves records with an invalid version in a read-only migration', async () => {
  const raw = createRecordCache({ storage: createMemoryAdapter(), prefix: '', initial: [['$version', null], ['limit', 4]] });
  const migration = vi.fn();
  const view = migratedView(raw, [migration]);
  expect(view.get('limit')).toBe(4);
  expect(migration).not.toHaveBeenCalled();
  await view.close();
  await raw.close();
});

it('delivers changes held by a migrated view when its cache sends an empty notice', async () => {
  const raw = createRecordCache({ storage: createMemoryAdapter(), prefix: '', initial: [] });
  const view = migratedView(raw, []);
  const listener = vi.fn();
  view.subscribe(listener);
  raw.seed([['limit', 4]]);
  raw.seed([], 'remote');
  expect(listener).toHaveBeenCalledWith([{ name: 'limit', value: 4, origin: 'remote' }], undefined);
  await view.close();
  await raw.close();
});

it('refreshes layered reads after an override list is replaced', () => {
  const scope = { selector: 'mode', overrides: { dark: 8 } };
  const schema = pref.group('Editor', {
    mode: pref.enum('Mode', 'dark', ['dark', 'light']),
    gap: pref.number('Gap', 0, { scopes: [scope] }),
  });
  const { store } = open(schema, [{ name: 'local', values: {} }, { name: 'shared', values: {} }]);
  expect(store.get('gap')).toBe(8);
  scope.overrides = { dark: 12 };
  expect([store.get('gap'), store.values().gap, store.get('gap', { at: { mode: 'dark' } })]).toEqual([12, 12, 12]);
});
