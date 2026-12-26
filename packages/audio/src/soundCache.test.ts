import { describe, expect, it, vi } from 'vitest';
import { createSoundCache } from './soundCache';
import { createFakeAudioContext } from './testing/fakeAudioContext';

const okFetch = () => vi.fn(async () => ({
  ok: true,
  arrayBuffer: async () => new ArrayBuffer(8),
})) as never;

describe('createSoundCache', () => {
  it('loads a url and returns an opaque handle', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const h = await cache.load('/a.wav');
    expect(typeof h.id).toBe('string');
  });

  it('answers no handle another cache made', () => {
    const ctx = createFakeAudioContext();
    const a = createSoundCache(ctx as never, okFetch());
    const b = createSoundCache(ctx as never, okFetch());
    const handle = a.register(ctx.createBuffer(1, 8, 48000) as never);
    b.register(ctx.createBuffer(1, 8, 48000) as never);
    expect(b.buffer(handle)).toBeNull();
  });

  it('returns the same handle for a repeat load', async () => {
    const ctx = createFakeAudioContext();
    const fetchFn = okFetch();
    const cache = createSoundCache(ctx as never, fetchFn);
    const a = await cache.load('/a.wav');
    const b = await cache.load('/a.wav');
    expect(b.id).toBe(a.id);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent loads of the same url', async () => {
    const ctx = createFakeAudioContext();
    const fetchFn = okFetch();
    const cache = createSoundCache(ctx as never, fetchFn);
    const [a, b] = await Promise.all([cache.load('/a.wav'), cache.load('/a.wav')]);
    expect(a.id).toBe(b.id);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('gives different urls different handles', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const a = await cache.load('/a.wav');
    const b = await cache.load('/b.wav');
    expect(a.id).not.toBe(b.id);
  });

  it('resolves a handle back to its decoded buffer', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const h = await cache.load('/a.wav');
    expect(cache.buffer(h)).toEqual({ duration: 1 });
  });

  it('throws with the url and status on a failed fetch', async () => {
    const ctx = createFakeAudioContext();
    const fetchFn = vi.fn(async () => ({ ok: false, status: 404 })) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    await expect(cache.load('/missing.wav')).rejects.toThrow(/missing\.wav.*404/);
  });

  it('does not cache a failed load, so a retry refetches', async () => {
    const ctx = createFakeAudioContext();
    let calls = 0;
    const fetchFn = vi.fn(async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 500 };
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    await expect(cache.load('/x.wav')).rejects.toThrow();
    await expect(cache.load('/x.wav')).resolves.toBeDefined();
    expect(calls).toBe(2);
  });

  it('maps every name to its own url\'s handle', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const handles = await cache.loadAll({ jump: '/jump.wav', land: '/land.wav' });
    const direct = await cache.load('/land.wav');
    expect(Object.keys(handles)).toEqual(['jump', 'land']);
    expect(handles.land.id).toBe(direct.id);
    expect(handles.jump.id).not.toBe(handles.land.id);
  });

  it('decodes raw bytes without a url', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const h = await cache.decode(new ArrayBuffer(8));
    expect(cache.buffer(h)).toEqual({ duration: 1 });
  });
});

describe('createSoundCache.register', () => {
  it('registers a buffer the caller already holds', () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const buffer = { duration: 2.5 } as never;
    const h = cache.register(buffer);
    expect(cache.buffer(h)).toBe(buffer);
  });

  it('gives each registered buffer its own handle', () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const a = cache.register({ duration: 1 } as never);
    const b = cache.register({ duration: 1 } as never);
    expect(a.id).not.toBe(b.id);
  });

  it('frees a handle\'s buffer, and fetches its url again on the next load', async () => {
    const ctx = createFakeAudioContext();
    const fetchFn = okFetch();
    const cache = createSoundCache(ctx as never, fetchFn);
    const loaded = await cache.load('/a.wav');
    const made = cache.register(ctx.createBuffer(1, 8, 48000) as never);
    cache.free(loaded);
    cache.free(made);
    expect(cache.buffer(loaded)).toBeNull();
    expect(cache.buffer(made)).toBeNull();
    const again = await cache.load('/a.wav');
    expect(again.id).not.toBe(loaded.id);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('clears every handle', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const loaded = await cache.load('/a.wav');
    const made = cache.register(ctx.createBuffer(1, 8, 48000) as never);
    cache.clear();
    expect([cache.buffer(loaded), cache.buffer(made)]).toEqual([null, null]);
  });

  it('loadAll returns a record with no prototype, so a misspelled key reads undefined', async () => {
    const ctx = createFakeAudioContext();
    const cache = createSoundCache(ctx as never, okFetch());
    const handles = await cache.loadAll({ hit: '/hit.wav', __proto__x: '/x.wav' });
    expect(Object.getPrototypeOf(handles)).toBe(null);
    expect(handles.constructor).toBeUndefined();
    expect(Object.keys(handles)).toEqual(['hit', '__proto__x']);
  });

  it('stores nothing from a load that clear overtook, and loads the url afresh after', async () => {
    const ctx = createFakeAudioContext();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const fetchFn = vi.fn(async () => {
      await gate;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    const pending = cache.load('/a.wav');
    cache.clear();
    const fresh = cache.load('/a.wav');
    release();
    await expect(pending).rejects.toThrow(/cleared/);
    const h = await fresh;
    expect(cache.buffer(h)).not.toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('rejects a load whose fetch never settles as soon as the cache clears, and aborts that fetch', async () => {
    const ctx = createFakeAudioContext();
    let signal: AbortSignal | undefined;
    const fetchFn = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<never>(() => {});
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    const first = cache.load('/a.wav');
    const second = cache.load('/a.wav');
    cache.clear();
    await expect(first).rejects.toThrow(/cleared/);
    await expect(second).rejects.toThrow(/cleared/);
    expect(signal?.aborted).toBe(true);
  });

  it('rejects a pending decode at once on clear and drops its late result and late rejection', async () => {
    const ctx = createFakeAudioContext();
    const settle: { ok?: (b: unknown) => void; fail?: (e: unknown) => void }[] = [];
    ctx.decodeAudioData = (() => new Promise((ok, fail) => { settle.push({ ok, fail }); })) as never;
    const cache = createSoundCache(ctx as never, okFetch());
    const loading = cache.load('/a.wav');
    const decoding = cache.decode(new ArrayBuffer(8));
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settle).toHaveLength(2);
    cache.clear();
    await expect(loading).rejects.toThrow(/cleared/);
    await expect(decoding).rejects.toThrow(/cleared/);
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    settle[0].ok!({ duration: 1 });
    settle[1].fail!(new Error('late decode failure'));
    await new Promise((r) => setTimeout(r, 0));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('decodes nothing for a load whose fetch ignored the abort', async () => {
    const ctx = createFakeAudioContext();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const fetchFn = vi.fn(async () => {
      await gate;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    }) as never;
    const decode = vi.spyOn(ctx, 'decodeAudioData');
    const cache = createSoundCache(ctx as never, fetchFn);
    const pending = cache.load('/a.wav');
    cache.clear();
    await expect(pending).rejects.toThrow(/cleared/);
    release();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(decode).not.toHaveBeenCalled();
  });

  it('reads no body from a fetch that ignored the abort, and cancels it', async () => {
    const ctx = createFakeAudioContext();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const cancel = vi.fn(async () => {});
    const arrayBuffer = vi.fn(async () => new ArrayBuffer(8));
    const fetchFn = vi.fn(async () => {
      await gate;
      return { ok: true, body: { cancel }, arrayBuffer };
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    const pending = cache.load('/a.wav');
    cache.clear();
    await expect(pending).rejects.toThrow(/cleared/);
    release();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('tolerates a response with no body, or one whose cancel rejects, once cleared', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    for (const body of [undefined, { cancel: async () => { throw new Error('locked'); } }]) {
      const ctx = createFakeAudioContext();
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const cache = createSoundCache(ctx as never, (async () => {
        await gate;
        return { ok: true, body, arrayBuffer: async () => new ArrayBuffer(8) };
      }) as never);
      const pending = cache.load('/a.wav');
      cache.clear();
      await expect(pending).rejects.toThrow(/cleared/);
      release();
    }
    await new Promise((r) => setTimeout(r, 0));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('shares its fetch with a load of the same url started from inside a synchronous fetchFn', async () => {
    const ctx = createFakeAudioContext();
    let nested: Promise<{ id: string }> | null = null;
    let calls = 0;
    const fetchFn = ((url: string) => {
      calls += 1;
      // A request-start listener, run synchronously by the adapter before it fetches.
      if (calls === 1) nested = cache.load(url);
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    const outer = await cache.load('/a.wav');
    expect(calls).toBe(1);
    expect((await nested!).id).toBe(outer.id);
  });

  it('rejects a load whose fetchFn throws synchronously, and lets a retry fetch again', async () => {
    const ctx = createFakeAudioContext();
    let fail = true;
    const fetchFn = vi.fn(() => {
      if (fail) throw new Error('no network');
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    await expect(cache.load('/a.wav')).rejects.toThrow(/no network/);
    fail = false;
    await expect(cache.load('/a.wav')).resolves.toHaveProperty('id');
  });

  it('starts a fresh fetch for a load made from the abort its clear dispatches', async () => {
    const ctx = createFakeAudioContext();
    let retried: Promise<{ id: string }> | null = null;
    let calls = 0;
    const fetchFn = ((url: string, init: { signal: AbortSignal }) => {
      calls += 1;
      if (calls === 1) {
        // A wrapper that restarts a still-needed sound when the cache lets go of it.
        init.signal.addEventListener('abort', () => { retried = cache.load(url); });
        return new Promise(() => {});
      }
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    const first = cache.load('/a.wav');
    cache.clear();
    await expect(first).rejects.toThrow(/cleared/);
    expect(calls).toBe(2);
    const handle = await retried!;
    expect(cache.buffer(handle)).not.toBeNull();
  });

  it('rejects a load whose fetchFn clears the cache, and loads afresh after', async () => {
    const ctx = createFakeAudioContext();
    let calls = 0;
    const fetchFn = (() => {
      calls += 1;
      if (calls === 1) cache.clear();
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    }) as never;
    const cache = createSoundCache(ctx as never, fetchFn);
    await expect(cache.load('/a.wav')).rejects.toThrow(/cleared/);
    const handle = await cache.load('/a.wav');
    expect(calls).toBe(2);
    expect(cache.buffer(handle)).not.toBeNull();
  });
});
