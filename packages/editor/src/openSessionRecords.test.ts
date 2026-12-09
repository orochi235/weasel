import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIndexedDbAdapter, createMemoryAdapter, openRecords, type RecordCache } from '@weasel-js/storage';
import { openSessionRecords } from './openSessionRecords';

const SCENE_KEY = 'test:scene';
const HISTORY_KEY = 'test:history';
const DOC_KEY = 'test:doc';
const SET_ASIDE_KEY = `${SCENE_KEY}:set-aside`;

let opened: RecordCache | undefined;

/** Open the session in `database` under the test keys, closing any left open by an earlier call. */
async function openSession(database: string): Promise<RecordCache | undefined> {
  await opened?.close();
  opened = await openSessionRecords({
    storage: createIndexedDbAdapter({ database }), primaryKey: SCENE_KEY, dependentKeys: [HISTORY_KEY, DOC_KEY],
  });
  return opened;
}

const sessionRecords = (): RecordCache | undefined => opened;

async function closeSession(): Promise<void> {
  await opened?.close();
  opened = undefined;
}

afterEach(async () => {
  await closeSession();
  vi.restoreAllMocks();
  localStorage.clear();
});

let databases = 0;
const nextDatabase = () => `editor-open-session-test-${databases++}`;

/** A saved scene told apart by `tag`, stamped `savedAt` unless that is undefined. */
const scene = (tag: string, savedAt?: number) => ({
  version: 3, nodes: [], doc: { tag }, ...(savedAt === undefined ? {} : { savedAt }),
});

async function seedIndexedDb(database: string, entries: Record<string, unknown>): Promise<void> {
  const records = await openRecords({ storage: createIndexedDbAdapter({ database }), prefix: '' });
  for (const [key, value] of Object.entries(entries)) records.set(key, value);
  await records.flush();
  await records.close();
}

const seedLocalStorage = (entries: Record<string, unknown>): void => {
  for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
};

/** The tag of the scene the opened session holds. */
const openedTag = (): unknown => (sessionRecords()?.get(SCENE_KEY) as { doc: { tag: string } } | undefined)?.doc.tag;
const localKeys = (): (string | null)[] => [SCENE_KEY, HISTORY_KEY, DOC_KEY].map((k) => localStorage.getItem(k));

describe("openSessionRecords with a drawing in both IndexedDB and localStorage", () => {
  it('opens the localStorage one when it was saved later, and drops the undo stack and document of the other', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('idb', 1_000), [HISTORY_KEY]: { version: 1 }, [DOC_KEY]: { filename: 'old.svg' } });
    seedLocalStorage({ [SCENE_KEY]: scene('local', 2_000) });

    await openSession(database);
    expect(openedTag()).toBe('local');
    expect(sessionRecords()!.has(HISTORY_KEY)).toBe(false);
    expect(sessionRecords()!.has(DOC_KEY)).toBe(false);
    expect(localKeys()).toEqual([null, null, null]);
  });

  it('opens the IndexedDB one when it was saved later, and clears the older copy from localStorage', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('idb', 2_000) });
    seedLocalStorage({ [SCENE_KEY]: scene('local', 1_000), [DOC_KEY]: { filename: 'old.svg' } });

    await openSession(database);
    expect(openedTag()).toBe('idb');
    expect(localKeys()).toEqual([null, null, null]);
    expect(sessionRecords()!.has(SET_ASIDE_KEY)).toBe(false);
  });

  it('keeps later IndexedDB edits over a moved copy whose localStorage delete did not land', async () => {
    const database = nextDatabase();
    seedLocalStorage({ [SCENE_KEY]: scene('moved', 1_000) });
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    await openSession(database);
    expect(openedTag()).toBe('moved');
    expect(localStorage.getItem(SCENE_KEY)).not.toBeNull();
    removeItem.mockRestore();

    sessionRecords()!.set(SCENE_KEY, scene('edited', 2_000));
    await sessionRecords()!.flush();
    await closeSession();

    await openSession(database);
    expect(openedTag()).toBe('edited');
    expect(localStorage.getItem(SCENE_KEY)).toBeNull();
  });

  it('prefers a stamped copy over one saved before copies were stamped, either way round', async () => {
    const first = nextDatabase();
    await seedIndexedDb(first, { [SCENE_KEY]: scene('idb') });
    seedLocalStorage({ [SCENE_KEY]: scene('local', 1_000) });
    await openSession(first);
    expect(openedTag()).toBe('local');
    await closeSession();

    const second = nextDatabase();
    await seedIndexedDb(second, { [SCENE_KEY]: scene('idb', 1_000) });
    seedLocalStorage({ [SCENE_KEY]: scene('local') });
    await openSession(second);
    expect(openedTag()).toBe('idb');
    expect(localStorage.getItem(SCENE_KEY)).toBeNull();
    expect((sessionRecords()!.get(SET_ASIDE_KEY) as { doc: { tag: string } }).doc.tag).toBe('local');
  });

  it('opens the IndexedDB one when neither is stamped, keeping a different localStorage drawing aside', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('idb') });
    seedLocalStorage({ [SCENE_KEY]: scene('local') });
    await openSession(database);
    expect(openedTag()).toBe('idb');
    expect((sessionRecords()!.get(SET_ASIDE_KEY) as { doc: { tag: string } }).doc.tag).toBe('local');
    expect(localStorage.getItem(SCENE_KEY)).toBeNull();
  });

  it('keeps a second losing localStorage drawing aside beside the first, not over it', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('idb'), [SET_ASIDE_KEY]: scene('first') });
    seedLocalStorage({ [SCENE_KEY]: scene('second') });
    await openSession(database);
    expect((sessionRecords()!.get(SET_ASIDE_KEY) as { doc: { tag: string } }).doc.tag).toBe('first');
    expect((sessionRecords()!.get(`${SET_ASIDE_KEY}:2`) as { doc: { tag: string } }).doc.tag).toBe('second');
    expect(localStorage.getItem(SCENE_KEY)).toBeNull();
  });

  it('clears an unstamped localStorage copy the same as the IndexedDB one without keeping it aside', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('same') });
    seedLocalStorage({ [SCENE_KEY]: scene('same') });
    await openSession(database);
    expect(openedTag()).toBe('same');
    expect(sessionRecords()!.has(SET_ASIDE_KEY)).toBe(false);
    expect(localStorage.getItem(SCENE_KEY)).toBeNull();
  });
});

describe('openSessionRecords', () => {
  it('resolves undefined and leaves the session where it was when the storage will not open', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = createMemoryAdapter();
    storage.list = () => Promise.reject(new DOMException('denied', 'SecurityError'));
    seedLocalStorage({ [SCENE_KEY]: scene('local', 1_000) });
    expect(await openSessionRecords({ storage, primaryKey: SCENE_KEY })).toBeUndefined();
    expect(localStorage.getItem(SCENE_KEY)).not.toBeNull();
  });

  it('moves the session from the fallback it is given', async () => {
    const fallback = createMemoryAdapter();
    await fallback.set(SCENE_KEY, scene('memory', 1_000));
    opened = await openSessionRecords({ storage: createIndexedDbAdapter({ database: nextDatabase() }), primaryKey: SCENE_KEY, fallback });
    expect(openedTag()).toBe('memory');
    expect(await fallback.get(SCENE_KEY)).toBeUndefined();
  });
});

describe('openSessionRecords with part of a session left behind', () => {
  it('drops an undo stack and document left in localStorage without their scene, rather than moving them', async () => {
    const database = nextDatabase();
    seedLocalStorage({ [HISTORY_KEY]: { version: 1 }, [DOC_KEY]: { filename: 'orphan.svg' } });
    await openSession(database);
    expect(sessionRecords()!.has(SCENE_KEY)).toBe(false);
    expect(sessionRecords()!.has(HISTORY_KEY)).toBe(false);
    expect(sessionRecords()!.has(DOC_KEY)).toBe(false);
    expect(localKeys()).toEqual([null, null, null]);
  });

  it('clears an undo stack left in localStorage without its scene when IndexedDB holds one', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [SCENE_KEY]: scene('idb', 1_000) });
    seedLocalStorage({ [HISTORY_KEY]: { version: 1 } });
    await openSession(database);
    expect(openedTag()).toBe('idb');
    expect(sessionRecords()!.has(HISTORY_KEY)).toBe(false);
    expect(localKeys()).toEqual([null, null, null]);
  });

  it('drops an undo stack IndexedDB holds without a scene when a scene moves in from localStorage', async () => {
    const database = nextDatabase();
    await seedIndexedDb(database, { [HISTORY_KEY]: { version: 1 } });
    seedLocalStorage({ [SCENE_KEY]: scene('local', 2_000) });
    await openSession(database);
    expect(openedTag()).toBe('local');
    expect(sessionRecords()!.has(HISTORY_KEY)).toBe(false);
  });

  it("resolves undefined, keeping the IndexedDB scene's undo stack and document, when the newer scene fails to move in", async () => {
    const storage = createMemoryAdapter();
    await storage.set(SCENE_KEY, scene('idb', 1_000));
    await storage.set(HISTORY_KEY, { version: 1 });
    await storage.set(DOC_KEY, { filename: 'kept.svg' });
    const set = storage.set.bind(storage);
    storage.set = (key, value) => ((value as { doc?: { tag?: string } }).doc?.tag === 'local'
      ? Promise.reject(new DOMException('full', 'QuotaExceededError'))
      : set(key, value));
    seedLocalStorage({ [SCENE_KEY]: scene('local', 2_000) });
    opened = await openSessionRecords({ storage, primaryKey: SCENE_KEY, dependentKeys: [HISTORY_KEY, DOC_KEY] });
    expect(opened).toBeUndefined();
    expect((await storage.get(SCENE_KEY) as { doc: { tag: string } }).doc.tag).toBe('idb');
    expect(await storage.get(HISTORY_KEY)).toEqual({ version: 1 });
    expect(await storage.get(DOC_KEY)).toEqual({ filename: 'kept.svg' });
    expect(localStorage.getItem(SCENE_KEY)).not.toBeNull();
  });
});
