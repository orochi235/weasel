import { describe, expect, it } from 'vitest';
import { TileCache, tileMeets } from './cache';
import { createPlaneScheme } from './scheme';

describe('TileCache', () => {
  it('keeps a payload put again in its own place, freeing it only when replaced by another', () => {
    const freed: string[] = [];
    const cache = new TileCache<{ z: number; x: number; y: number }, { name: string }>(createPlaneScheme(256), {
      bytesOf: () => 1, release: (p) => { freed.push(p.name); },
    });
    const key = { z: 0, x: 0, y: 0 };
    const a = { name: 'a' };
    cache.put(key, a, 1, 0);
    cache.put(key, a, 2, 0);
    expect(freed).toEqual([]);
    expect(cache.bytes).toBe(1);
    cache.put(key, { name: 'b' }, 3, 0);
    expect(freed).toEqual(['a']);
  });

  it('carries a replaced tile\'s arrival forward, so a rebake mid-fade keeps fading', () => {
    const cache = new TileCache<{ z: number; x: number; y: number }, object>(createPlaneScheme(256), {
      bytesOf: () => 1, release: () => {},
    });
    const key = { z: 0, x: 0, y: 0 };
    cache.put(key, {}, 1, 100);
    expect(cache.put(key, {}, 2, 150)?.bornAt).toBe(100);
  });

  it('grows a box by its pad even where the pad is smaller than a coordinate\'s precision', () => {
    const scheme = createPlaneScheme(512);
    const key = { z: 50, x: 2 ** 49, y: 0 };
    const left = scheme.boundsOf(key)[0]!;
    expect(tileMeets(scheme, key, [left - 1, 0, left, 1e-13], 1)).toBe(true);
    expect(tileMeets(scheme, key, [left - 1, 0, left, 1e-13], 0)).toBe(false);
  });
});

describe('TileCache throwing callbacks', () => {
  const key = { z: 0, x: 0, y: 0 };

  it('keeps the tile it holds when sizing its replacement throws, and frees the replacement', () => {
    const freed: string[] = [];
    const cache = new TileCache<typeof key, { name: string }>(createPlaneScheme(256), {
      bytesOf: (p) => { if (p.name === 'bad') throw new Error('size'); return 1; },
      release: (p) => { freed.push(p.name); throw new Error('release'); },
    });
    cache.put(key, { name: 'a' }, 1, 0);
    expect(() => cache.put(key, { name: 'bad' }, 2, 0)).toThrow('size');
    expect(cache.get('0/0/0')?.payload.name).toBe('a');
    expect(cache.bytes).toBe(1);
    expect(freed).toEqual(['bad']);
  });

  it('keeps a payload it holds when sizing it again throws', () => {
    const freed: string[] = [];
    let bad = false;
    const cache = new TileCache<typeof key, string>(createPlaneScheme(256), {
      bytesOf: () => { if (bad) throw new Error('size'); return 1; },
      release: (p) => { freed.push(p); },
    });
    cache.put(key, 'a', 1, 0);
    bad = true;
    expect(() => cache.put(key, 'a', 2, 0)).toThrow('size');
    expect(freed).toEqual([]);
    expect(cache.get('0/0/0')?.payload).toBe('a');
  });

  it('frees every tile and the floor when one release throws on clear', () => {
    const freed: string[] = [];
    const cache = new TileCache<typeof key, { name: string }>(createPlaneScheme(256), {
      bytesOf: () => 1,
      release: (p) => { freed.push(p.name); if (p.name === 'a') throw new Error('release'); },
    });
    cache.put(key, { name: 'a' }, 1, 0);
    cache.put({ z: 0, x: 1, y: 0 }, { name: 'b' }, 1, 0);
    cache.pinFloor(['0/0/0']);
    expect(() => cache.clear()).toThrow('release');
    expect(freed).toEqual(['a', 'b']);
    expect(cache.count).toBe(0);
    expect(cache.bytes).toBe(0);
    expect(cache.isFloor('0/0/0')).toBe(false);
  });

  it('holds and counts the new tile when releasing the one it replaces throws', () => {
    const freed: string[] = [];
    const cache = new TileCache<typeof key, { name: string }>(createPlaneScheme(256), {
      bytesOf: (p) => p.name.length,
      release: (p) => { freed.push(p.name); if (p.name === 'a') throw new Error('release'); },
    });
    cache.put(key, { name: 'a' }, 1, 0);
    expect(() => cache.put(key, { name: 'bb' }, 2, 0)).toThrow('release');
    expect(cache.get('0/0/0')?.payload.name).toBe('bb');
    expect(cache.bytes).toBe(2);
    expect(cache.count).toBe(1);
    cache.clear();
    expect(freed).toEqual(['a', 'bb']);
    expect(cache.bytes).toBe(0);
  });

  it('frees and uncounts a tile put at the same key from inside a release', () => {
    const freed: string[] = [];
    const cache: TileCache<typeof key, { name: string }> = new TileCache<typeof key, { name: string }>(createPlaneScheme(256), {
      bytesOf: (p) => p.name.length,
      release: (p) => {
        freed.push(p.name);
        if (p.name === 'a') cache.put(key, { name: 'ccc' }, 2, 0);
      },
    });
    cache.put(key, { name: 'a' }, 1, 0);
    const held = cache.put(key, { name: 'bb' }, 2, 0);
    expect(held?.payload.name).toBe('ccc');
    expect(cache.get('0/0/0')?.payload.name).toBe('ccc');
    expect(cache.bytes).toBe(3);
    expect(cache.count).toBe(1);
    expect(freed).toEqual(['a', 'bb']);
  });
});

describe('TileCache trim', () => {
  const scheme = createPlaneScheme(256);
  const a = { z: 0, x: 0, y: 0 }, b = { z: 0, x: 1, y: 0 };
  const setup = () => new TileCache<typeof a, string>(scheme, { bytesOf: () => 1, release: () => {}, maxBytes: 1, minCount: 1 });

  it('evicts a tile that arrived this frame but was not drawn, keeping one drawn', () => {
    const cache = setup();
    cache.put(a, 'a', 1, 0)!.drawnAt = 1;
    cache.put(b, 'b', 2, 0);
    cache.get('0/0/0')!.drawnAt = 2;
    cache.trim(2, 0);
    expect(cache.get('0/0/0')).toBeDefined();
    expect(cache.get('0/1/0')).toBeUndefined();
  });

  it('keeps a tile drawn this frame whose payload is put again', () => {
    const cache = setup();
    cache.put(b, 'b', 1, 0);
    cache.put(a, 'a', 1, 0)!.drawnAt = 5;
    cache.put(a, 'a', 5, 0);
    cache.put(b, 'b', 5, 0)!.drawnAt = 5;
    cache.trim(5, 0);
    expect(cache.count).toBe(2);
    cache.put(a, 'a2', 5, 0);
    cache.trim(5, 0);
    expect(cache.get('0/0/0')).toBeUndefined();
  });

  it('frees each tile once when a release during trim replaces a tile the trim has yet to reach', () => {
    const freed: string[] = [];
    const cache: TileCache<typeof a, string> = new TileCache<typeof a, string>(scheme, {
      bytesOf: () => 1, maxBytes: 0, minCount: 1,
      release: (p) => { freed.push(p); if (p === 'a') cache.put(b, 'd', 5, 0); },
    });
    cache.put(a, 'a', 1, 0);
    cache.put(b, 'b', 2, 0);
    cache.trim(5, 0);
    expect(freed).toEqual(['a', 'b']);
    expect(cache.get('0/1/0')?.payload).toBe('d');
    expect(cache.count).toBe(1);
    expect(cache.bytes).toBe(1);
  });
});

describe('TileCache eviction walks', () => {
  const scheme = createPlaneScheme(256);
  const k = (x: number) => ({ z: 0, x, y: 0 });
  type Key = ReturnType<typeof k>;

  it('evicts past a release that throws until the bound is met, then rethrows the first error', () => {
    const freed: string[] = [];
    const cache = new TileCache<Key, string>(scheme, {
      bytesOf: () => 1, maxBytes: 1, minCount: 1,
      release: (p) => { freed.push(p); if (p === 'a') throw new Error('first'); if (p === 'b') throw new Error('second'); },
    });
    for (const [x, p] of [[0, 'a'], [1, 'b'], [2, 'c'], [3, 'd']] as const) cache.put(k(x), p, x + 1, 0);
    expect(() => cache.trim(10, 0)).toThrow('first');
    expect(freed).toEqual(['a', 'b', 'c']);
    expect(cache.count).toBe(1);
    expect(cache.bytes).toBe(1);
    expect(cache.get('0/3/0')?.payload).toBe('d');
  });

  it('keeps a tile a release pins to the floor and evicts the next one instead', () => {
    const freed: string[] = [];
    const cache: TileCache<Key, string> = new TileCache<Key, string>(scheme, {
      bytesOf: () => 1, maxBytes: 1, minCount: 1,
      release: (p) => { freed.push(p); if (p === 'a') cache.pinFloor(['0/1/0']); },
    });
    for (const [x, p] of [[0, 'a'], [1, 'b'], [2, 'c']] as const) cache.put(k(x), p, x + 1, 0);
    cache.trim(10, 0);
    expect(freed).toEqual(['a', 'c']);
    expect(cache.get('0/1/0')?.payload).toBe('b');
  });

  it('evicts a tile a release unpins after the walk passed it', () => {
    const freed: string[] = [];
    const cache: TileCache<Key, string> = new TileCache<Key, string>(scheme, {
      bytesOf: () => 1, maxBytes: 1, minCount: 1,
      release: (p) => { freed.push(p); if (p === 'b') cache.pinFloor(['0/2/0']); },
    });
    for (const [x, p] of [[0, 'a'], [1, 'b'], [2, 'c']] as const) cache.put(k(x), p, x + 1, 0);
    cache.pinFloor(['0/0/0']);
    cache.trim(10, 0);
    expect(freed).toEqual(['b', 'a']);
    expect(cache.count).toBe(1);
    expect(cache.get('0/2/0')?.payload).toBe('c');
  });

  it('frees on clear a tile a release put in place of one the clear had yet to reach', () => {
    const freed: string[] = [];
    let once = true;
    const cache: TileCache<Key, string> = new TileCache<Key, string>(scheme, {
      bytesOf: () => 1,
      release: (p) => { freed.push(p); if (p === 'a' && once) { once = false; cache.put(k(1), 'b2', 5, 0); } },
    });
    cache.put(k(0), 'a', 1, 0);
    cache.put(k(1), 'b', 1, 0);
    cache.clear();
    expect(freed).toEqual(['a', 'b', 'b2']);
    expect(cache.count).toBe(0);
    expect(cache.bytes).toBe(0);
  });
});

describe('TileCache put answering what is held', () => {
  const key = { z: 0, x: 0, y: 0 };

  it('answers no tile when the release of the payload it replaces clears the cache', () => {
    const freed: string[] = [];
    const cache: TileCache<typeof key, string> = new TileCache<typeof key, string>(createPlaneScheme(256), {
      bytesOf: () => 1,
      release: (p) => { freed.push(p); if (p === 'a') cache.clear(); },
    });
    cache.put(key, 'a', 1, 0);
    expect(cache.put(key, 'b', 2, 0)).toBeUndefined();
    expect(freed).toEqual(['a', 'b']);
    expect(cache.count).toBe(0);
  });

  it('installs a tile stale when given the frame an edit met its bake in', () => {
    const cache = new TileCache<typeof key, string>(createPlaneScheme(256), { bytesOf: () => 1, release: () => {} });
    const held = cache.put(key, 'a', 5, 0, 3);
    expect(held?.stale).toBe(true);
    expect(held?.dirtiedAt).toBe(3);
  });
});
