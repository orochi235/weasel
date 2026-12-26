/** Opaque reference to a decoded sound. Mirrors `TextureHandle` in core. */
export interface SoundHandle { readonly id: string }

/** Decoded buffers behind opaque `SoundHandle`s, each held until `free` or `clear`. */
export interface SoundCache {
  load(url: string): Promise<SoundHandle>;
  /** One handle per key of `urls`, in a record with no prototype. */
  loadAll(urls: Record<string, string>): Promise<Record<string, SoundHandle>>;
  decode(bytes: ArrayBuffer): Promise<SoundHandle>;
  /** Take ownership of a buffer the caller already has — a procedural synth,
   *  an OfflineAudioContext render, a recording. Synchronous; nothing to decode. */
  register(buffer: AudioBuffer): SoundHandle;
  buffer(handle: SoundHandle): AudioBuffer | null;
  /** Let go of a handle's buffer. A voice already playing it plays on; one that
   *  comes due later drops as `unready`, and a later `load` of its url fetches it again. */
  free(handle: SoundHandle): void;
  /** `free` every handle. A `load` or `decode` still pending rejects at once rather than store its buffer after
   *  the clear, and a pending fetch is aborted through the `signal` it was given. */
  clear(): void;
}

/** Cancel a response's body unread. A custom `fetchFn` may hand back a response with no body, or one whose cancel
 *  rejects; neither matters to a load already abandoned. */
function dropBody(res: Response): void {
  try {
    res.body?.cancel().catch(() => undefined);
  } catch { /* not a stream that can cancel */ }
}

// Shared by every cache, so a handle names one buffer on the page and another engine's cache never answers it.
let counter = 0;

/** Create a cache that decodes through `ctx`. `load` fetches with `fetchFn`,
 *  returns the existing handle for a url already loaded, and shares one fetch
 *  between concurrent loads of it; a failed load is not cached. */
export function createSoundCache(
  ctx: AudioContext,
  fetchFn: typeof fetch = fetch,
): SoundCache {
  const buffers = new Map<string, AudioBuffer>();
  const byUrl = new Map<string, SoundHandle>();
  const urlById = new Map<string, string>();
  // In-flight loads, so two concurrent `load` calls for one url share a fetch.
  const inflight = new Map<string, Promise<SoundHandle>>();
  // Bumped by `clear`, so a decode that started before it stores nothing.
  let epoch = 0;
  // Aborted and replaced by `clear`: its signal goes to each fetch, and every pending load or decode races it.
  let controller = new AbortController();

  const cleared = (what: string): Error => new Error(`@weasel-js/audio: the cache was cleared while ${what} loaded`);

  /** `work`, unless `signal` aborts first, which rejects at once. `decodeAudioData` cannot be canceled, and a
   *  `fetchFn` may ignore its signal, so whatever `work` settles to after that is dropped, a rejection included. */
  const unlessCleared = <T>(work: Promise<T>, signal: AbortSignal, what: string): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const onAbort = (): void => reject(cleared(what));
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
      work.then(
        (value) => { signal.removeEventListener('abort', onAbort); resolve(value); },
        (err: unknown) => { signal.removeEventListener('abort', onAbort); reject(err); },
      );
    });

  const store = (buffer: AudioBuffer, since: number, what: string): SoundHandle => {
    if (since !== epoch) throw cleared(what);
    const id = `snd_${++counter}`;
    buffers.set(id, buffer);
    return { id };
  };

  const cache: SoundCache = {
    async load(url) {
      const existing = byUrl.get(url);
      if (existing) return existing;
      const pending = inflight.get(url);
      if (pending) return pending;

      const since = epoch;
      const { signal } = controller;
      // Published before `fetchFn` runs: the caller's fetch code may load this url again from inside the call.
      let settle!: { resolve: (handle: SoundHandle) => void; reject: (err: unknown) => void };
      const task = new Promise<SoundHandle>((resolve, reject) => { settle = { resolve, reject }; });
      inflight.set(url, task);
      (async () => {
        const buffer = await unlessCleared((async () => {
          const res = await fetchFn(url, { signal });
          // A `fetchFn` that ignored the abort: read no body for a cache that has let go of it, and let it go.
          if (signal.aborted) {
            dropBody(res);
            throw cleared(url);
          }
          if (!res.ok) throw new Error(`@weasel-js/audio: failed to load ${url} (${res.status})`);
          const bytes = await res.arrayBuffer();
          // Cleared while the body was read: decode nothing.
          if (signal.aborted) throw cleared(url);
          return ctx.decodeAudioData(bytes);
        })(), signal, url);
        const handle = store(buffer, since, url);
        byUrl.set(url, handle);
        urlById.set(handle.id, url);
        return handle;
      })().then(settle.resolve, settle.reject);

      try {
        return await task;
      } finally {
        // Always clear: a failed load must not be cached, or a retry can never
        // succeed for the lifetime of the page.
        if (inflight.get(url) === task) inflight.delete(url);
      }
    },
    async loadAll(urls) {
      const names = Object.keys(urls);
      const handles = await Promise.all(names.map((n) => cache.load(urls[n])));
      // Null-prototype: a misspelled key reads undefined, never an `Object.prototype` member.
      return Object.assign(Object.create(null) as Record<string, SoundHandle>, Object.fromEntries(names.map((n, i) => [n, handles[i]])));
    },
    async decode(bytes) {
      const since = epoch;
      return store(await unlessCleared(ctx.decodeAudioData(bytes), controller.signal, 'a decode'), since, 'a decode');
    },
    register: (buffer) => store(buffer, epoch, 'a buffer'),
    buffer: (handle) => buffers.get(handle.id) ?? null,
    free(handle) {
      buffers.delete(handle.id);
      const url = urlById.get(handle.id);
      if (url === undefined) return;
      urlById.delete(handle.id);
      byUrl.delete(url);
    },
    clear() {
      // Every piece of state first, the abort last: its listeners are the caller's code, and a load they start must
      // find the cleared cache, not join the task being canceled.
      epoch++;
      const old = controller;
      controller = new AbortController();
      inflight.clear();
      buffers.clear();
      byUrl.clear();
      urlById.clear();
      old.abort();
    },
  };
  return cache;
}
