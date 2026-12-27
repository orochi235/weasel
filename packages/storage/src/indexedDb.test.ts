import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { channelName, createIndexedDbAdapter } from './indexedDb';

let n = 0;
const fresh = (): string => `reopen-${n++}`;

/** The connection the adapter's `index`-th `indexedDB.open` produced. */
const connection = (open: { mock: { results: { value: unknown }[] } }, index = 0): IDBDatabase =>
  (open.mock.results[index]!.value as IDBOpenDBRequest).result;

describe('createIndexedDbAdapter — reopening', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens again after an open that failed', async () => {
    const adapter = createIndexedDbAdapter({ database: fresh() });
    vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new DOMException('no', 'UnknownError');
    });
    await expect(adapter.list('x')).rejects.toThrow('no');
    expect(await adapter.list('x')).toEqual([]);
  });

  it('opens again once the browser closes the connection', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    const db = connection(open);
    db.close();
    db.onclose?.(new Event('close'));
    expect(await adapter.get('a')).toBe(1);
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('opens again when the connection turns out to be closed', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    connection(open).close();
    expect(await adapter.get('a')).toBe(1);
  });

  it('lets another connection delete the database, and opens a new one after', async () => {
    const database = fresh();
    const adapter = createIndexedDbAdapter({ database });
    await adapter.set('a', 1);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(database);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('blocked'));
    });
    expect(await adapter.get('a')).toBeUndefined();
    await adapter.set('a', 2);
    expect(await adapter.get('a')).toBe(2);
  });
});

describe('createIndexedDbAdapter — closing', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(['open', 'still opening'])('closes a connection %s, after the write already asked for lands', async (state) => {
    const open = vi.spyOn(indexedDB, 'open');
    const adapter = createIndexedDbAdapter({ database: fresh() });
    if (state === 'open') await adapter.list('');
    const writing = adapter.set('a', 1);
    adapter.close();
    await writing;
    const opens = open.mock.calls.length;
    const db = connection(open, opens - 1);
    expect(() => db.transaction('records')).toThrow();
    expect(await adapter.get('a')).toBe(1);
    expect(open.mock.calls.length).toBeGreaterThan(opens);
    adapter.close();
  });

  it('keeps the connection it opens next when the closed one hears of a version change', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    const first = connection(open, open.mock.calls.length - 1);
    adapter.close();
    await adapter.get('a');
    const opens = open.mock.calls.length;
    first.onversionchange?.(new Event('versionchange') as IDBVersionChangeEvent);
    await adapter.get('a');
    expect(open).toHaveBeenCalledTimes(opens);
    adapter.close();
  });
});

describe('createIndexedDbAdapter — stores and versions', () => {
  it('adds a second store to a database that already has one', async () => {
    const database = fresh();
    const records = createIndexedDbAdapter({ database, store: 'records' });
    await records.set('a', 1);
    const thumbs = createIndexedDbAdapter({ database, store: 'thumbs' });
    await thumbs.set('a', 2);
    expect(await thumbs.get('a')).toBe(2);
    expect(await records.get('a')).toBe(1);
    await records.set('b', 3);
    expect(await records.list('')).toEqual([['a', 1], ['b', 3]]);
  });

  it('commits a write as soon as its requests are made, and leaves a read to finish on its own', async () => {
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit');
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    await adapter.delete('b');
    expect(commit).toHaveBeenCalledTimes(2);
    expect(await adapter.get('a')).toBe(1);
    expect(await adapter.list('')).toEqual([['a', 1]]);
    expect(commit).toHaveBeenCalledTimes(2);
    commit.mockRestore();
  });

  it('gives each of many stores first used at once in a new database its store', async () => {
    const database = fresh();
    const adapters = Array.from({ length: 8 }, (_, i) => createIndexedDbAdapter({ database, store: `s${i}` }));
    await Promise.all(adapters.map((adapter, i) => adapter.set('k', i)));
    expect(await Promise.all(adapters.map((adapter) => adapter.get('k')))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('opens a database another writer has taken past version 1', async () => {
    const database = fresh();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(database, 3);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('records').put(7, 'k');
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
    const adapter = createIndexedDbAdapter({ database });
    expect(await adapter.get('k')).toBe(7);
  });

  it('lists only the string keys of a store that holds others', async () => {
    const database = fresh();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(database);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('records');
        store.put('number', 5);
        store.put('array', [1, 2]);
        store.put('binary', new Uint8Array([1]));
        store.put('string', '1,2');
        store.put('last', '\uffffz');
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
    const adapter = createIndexedDbAdapter({ database });
    expect(await adapter.list('')).toEqual([['1,2', 'string'], ['\uffffz', 'last']]);
    expect(await adapter.list('\uffff')).toEqual([['\uffffz', 'last']]);
  });
});

describe('createIndexedDbAdapter — a blocked upgrade', () => {
  afterEach(() => vi.restoreAllMocks());

  it('says it is waiting on another connection, and lands once that one closes', async () => {
    const database = fresh();
    // A connection, as another tab's might be, that ignores a request to upgrade.
    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('records');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const thumbs = createIndexedDbAdapter({ database, store: 'thumbs' });
    const written = thumbs.set('a', 1);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(String(warn.mock.calls[0]![0])).toMatch(/waits for another tab/);
    other.close();
    await written;
    expect(await thumbs.get('a')).toBe(1);
  });
});

describe('createIndexedDbAdapter — a request that fails', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects with the request\'s error, not null', async () => {
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      return this.add(value, key);
    });
    await expect(adapter.set('a', 2)).rejects.toMatchObject({ name: 'ConstraintError' });
  });
});

describe('createIndexedDbAdapter — telling other tabs', () => {
  it('sends the value it stored, not the caller\'s object as it is by the time the write commits', async () => {
    const database = fresh();
    const writer = createIndexedDbAdapter({ database });
    const peer = createIndexedDbAdapter({ database });
    const heard: unknown[] = [];
    const stop = peer.subscribe!('', (changes) => heard.push(...changes));
    const value = { n: 1 };
    const written = writer.set('k', value);
    value.n = 2;
    await written;
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    expect(heard).toEqual([['k', { n: 1 }]]);
    expect(await peer.get('k')).toEqual({ n: 1 });
    stop();
  });
});

describe('createIndexedDbAdapter — databases and stores whose names run together', () => {
  it('tells a subscriber only of writes to its own database and store', async () => {
    const database = fresh();
    const writer = createIndexedDbAdapter({ database: `${database}:archive`, store: 'records' });
    const other = createIndexedDbAdapter({ database, store: 'archive:records' });
    const heard: unknown[] = [];
    const stop = other.subscribe!('', (changes) => heard.push(...changes));
    const peer = createIndexedDbAdapter({ database: `${database}:archive`, store: 'records' });
    const heardByPeer: unknown[] = [];
    const stopPeer = peer.subscribe!('', (changes) => heardByPeer.push(...changes));
    await writer.set('k', 1);
    await vi.waitFor(() => expect(heardByPeer).toHaveLength(1));
    expect(heard).toEqual([]);
    stop();
    stopPeer();
  });
});

describe('createIndexedDbAdapter — its channel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('holds no channel open once its last subscriber stops, nor after a write with none', async () => {
    const opened: { closed: boolean }[] = [];
    const Real = BroadcastChannel;
    vi.stubGlobal(
      'BroadcastChannel',
      class extends Real {
        state = { closed: false };
        constructor(name: string) {
          super(name);
          opened.push(this.state);
        }
        override close(): void {
          this.state.closed = true;
          super.close();
        }
      },
    );
    const adapter = createIndexedDbAdapter({ database: fresh() });
    const stopA = adapter.subscribe!('', () => {});
    const stopB = adapter.subscribe!('a', () => {});
    expect(opened).toEqual([{ closed: false }]);
    stopA();
    stopA();
    expect(opened).toEqual([{ closed: false }]);
    stopB();
    expect(opened).toEqual([{ closed: true }]);
    await adapter.set('k', 1);
    expect(opened).toEqual([{ closed: true }, { closed: true }]);
  });
});

describe('createIndexedDbAdapter — a channel that fails', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const refuse = (): never => {
    throw new DOMException('refused', 'SecurityError');
  };
  const close = vi.fn();
  it.each([
    ['cannot be made', class { constructor() { refuse(); } }, 0],
    ['will not post', class { postMessage = refuse; close = close; }, 3],
  ])('lands a set and a delete, and warns once, where a channel %s', async (_, Channel, closes) => {
    close.mockClear();
    vi.stubGlobal('BroadcastChannel', Channel);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const adapter = createIndexedDbAdapter({ database: fresh() });
    await adapter.set('a', 1);
    await adapter.set('b', 2);
    await adapter.delete('a');
    expect(await adapter.list('')).toEqual([['b', 2]]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(closes);
  });
});

describe('createIndexedDbAdapter — a late announcement', () => {
  it('hands its subscriber what the database holds, not the older value announced', async () => {
    const database = fresh();
    const writer = createIndexedDbAdapter({ database });
    const peer = createIndexedDbAdapter({ database });
    const heard: unknown[] = [];
    const stop = peer.subscribe!('', (changes) => heard.push(...changes));
    await writer.set('k', 2);
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    // A tab suspended before announcing its earlier commit of 1 announces it now.
    const late = new BroadcastChannel(channelName(database, 'records'));
    late.postMessage([['k', 1]]);
    late.close();
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    expect(heard).toEqual([
      ['k', 2],
      ['k', 2],
    ]);
    stop();
  });
});

describe('createIndexedDbAdapter — a subscriber whose adapter also writes', () => {
  const announcing = (database: string) => {
    const channel = new BroadcastChannel(channelName(database, 'records'));
    return { say: (key: string, value: unknown) => channel.postMessage([[key, value]]), stop: () => channel.close() };
  };
  const listening = (database: string) => {
    const adapter = createIndexedDbAdapter({ database });
    const heard: unknown[] = [];
    const stop = adapter.subscribe!('', (changes) => heard.push(...changes));
    return { adapter, heard, stop };
  };

  it('is not told of its own value when a change announced for the key landed before it', async () => {
    const database = fresh();
    const { adapter, heard, stop } = listening(database);
    const peer = announcing(database);
    await adapter.set('k', 'ours');
    await adapter.set('gone', 'ours');
    await adapter.delete('gone');
    peer.say('k', 'theirs');
    peer.say('gone', 'theirs');
    // Read back after both, so its arrival says they have been.
    const writer = createIndexedDbAdapter({ database });
    await writer.set('last', 1);
    await vi.waitFor(() => expect(heard).toContainEqual(['last', 1]));
    expect(heard).toEqual([['last', 1]]);
    peer.stop();
    stop();
  });

  it('is told of another writer\'s value stored over its own, though an older one is announced last', async () => {
    const database = fresh();
    const { adapter, heard, stop } = listening(database);
    await adapter.set('k', 'ours');
    const writer = createIndexedDbAdapter({ database });
    await writer.set('k', { n: 2 });
    const peer = announcing(database);
    peer.say('k', { n: 1 });
    await vi.waitFor(() => expect(heard).toContainEqual(['k', { n: 2 }]));
    await writer.delete('k');
    await vi.waitFor(() => expect(heard).toContainEqual(['k', undefined]));
    peer.stop();
    stop();
  });

  describe('while its read keeps failing past 30 s of announcements', () => {
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    /** Fail every read of the database until the answer is called, and move the clock on 31 s once one has failed. */
    const failReads = async (also: () => Promise<void>): Promise<() => void> => {
      vi.useFakeTimers({ toFake: ['Date'] });
      const get = vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(() => {
        throw new DOMException('busy', 'UnknownError');
      });
      await also();
      await vi.waitFor(() => expect(get).toHaveBeenCalled());
      vi.setSystemTime(Date.now() + 31_000);
      return () => get.mockRestore();
    };

    it('tells of what the database holds for a key it wrote once an announcement for it was dropped', async () => {
      const database = fresh();
      const { adapter, heard, stop } = listening(database);
      const writer = createIndexedDbAdapter({ database });
      const peer = announcing(database);
      await adapter.set('k', 'ours');
      const restore = await failReads(async () => {
        await writer.set('k', 'theirs');
        await adapter.set('k', 'ours');
      });
      // A newer announcement drops the one heard 31 s before; the value it named cannot be compared any more.
      peer.say('k', 'never stored');
      await new Promise((r) => setTimeout(r, 20));
      restore();
      await vi.waitFor(() => expect(heard).toContainEqual(['k', 'ours']), { timeout: 6000 });
      peer.stop();
      stop();
    });

    it('tells of another writer\'s value for a key it did not write', async () => {
      const database = fresh();
      const { heard, stop } = listening(database);
      const writer = createIndexedDbAdapter({ database });
      const peer = announcing(database);
      const restore = await failReads(() => writer.set('j', 'theirs'));
      peer.say('j', 'never stored');
      await new Promise((r) => setTimeout(r, 20));
      restore();
      await vi.waitFor(() => expect(heard).toContainEqual(['j', 'theirs']), { timeout: 6000 });
      peer.stop();
      stop();
    });
  });

  it('is told of another writer\'s value that cannot be compared', async () => {
    const database = fresh();
    const { adapter, heard, stop } = listening(database);
    const key = await webcrypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt']);
    await adapter.set('k', 'ours');
    await createIndexedDbAdapter({ database }).set('k', key);
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    stop();
  });
});

describe('createIndexedDbAdapter — a database that is gone while a subscriber listens', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads an announced change at the next announcement, not on a timer', async () => {
    const database = fresh();
    const open = vi.spyOn(indexedDB, 'open');
    const adapter = createIndexedDbAdapter({ database });
    const heard: string[] = [];
    const stop = adapter.subscribe!('', (changes) => heard.push(...changes.map(([key]) => key)));
    await adapter.list('');
    const db = connection(open);
    const channel = new BroadcastChannel(channelName(database, 'records'));
    const real = indexedDB;
    vi.stubGlobal('indexedDB', undefined);
    db.close();
    db.onclose?.(new Event('close'));
    channel.postMessage([['a', 1]]);
    await new Promise((r) => setTimeout(r, 20));
    vi.stubGlobal('indexedDB', real);
    // Past the 100 ms a retry first waits.
    await new Promise((r) => setTimeout(r, 200));
    expect(heard).toEqual([]);
    channel.postMessage([['b', 2]]);
    await vi.waitFor(() => expect(heard).toEqual(['a', 'b']));
    channel.close();
    stop();
  });
});
