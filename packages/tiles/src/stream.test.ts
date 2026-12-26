import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TileStream } from './stream';

const scheme = createPlaneScheme(100);
const view = (x: number, y: number, w = 300, h = 200): PlaneTileView => ({ box: [x, y, x + w, y + h], pxPerUnit: 1 });
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

/** A stream over loads the test resolves by hand. */
function setup(maxConcurrent = 2, maxHeld = 20) {
  const pending = new Map<string, { resolve: (p: string) => void; signal: AbortSignal }>();
  const started: string[] = [];
  const released: string[] = [];
  const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
    scheme, level: 0, maxConcurrent, maxHeld,
    load: (k, signal) => new Promise((resolve) => {
      const id = scheme.idOf(k);
      started.push(id);
      pending.set(id, { resolve, signal });
    }),
    release: (k) => { released.push(scheme.idOf(k)); },
  });
  const resolveAll = async () => {
    for (const [id, p] of [...pending]) {
      pending.delete(id);
      p.resolve(id);
    }
    await flush();
  };
  return { stream, pending, started, released, resolveAll };
}

describe('TileStream', () => {
  it('loads the tile nearest the view\'s center first, and no more at once than the cap', () => {
    const { stream, started } = setup(2);
    stream.update(view(0, 0));
    expect(stream.inFlight).toBe(2);
    // The view's center is 150, 100: tile 1/1's center is 150, 150 and 1/0's 150, 50.
    expect(started.every((id) => id.startsWith('0/1/'))).toBe(true);
  });

  it('loads the screen before its ring, and the ring before where a fling lands', async () => {
    const { stream, started, resolveAll } = setup(1, 1000);
    stream.update(view(0, 0), view(2000, 0));
    for (let i = 0; i < 40 && stream.inFlight > 0; i++) await resolveAll();
    const onScreen = new Set(scheme.wanted(view(0, 0), 0).filter((w) => !w.ring).map((w) => scheme.idOf(w.key)));
    const firstOff = started.findIndex((id) => !onScreen.has(id));
    expect(started.slice(0, firstOff).length).toBe(onScreen.size);
    const ahead = new Set(scheme.wanted(view(2000, 0), 0).map((w) => scheme.idOf(w.key)));
    expect(started.findIndex((id) => ahead.has(id))).toBeGreaterThan(firstOff);
  });

  it('wants only what a fling\'s destination shows, not the ring around it', () => {
    const { stream, started } = setup(1000, 1000);
    stream.update(view(0, 0), { box: [5010, 5010, 5020, 5020], pxPerUnit: 1 });
    const near = new Set(scheme.wanted(view(0, 0), 0).map((w) => scheme.idOf(w.key)));
    expect(started.filter((id) => !near.has(id))).toEqual(['0/50/50']);
  });

  it('aborts a load the view stops wanting, and frees what it returns', async () => {
    const { stream, pending, released } = setup(2);
    stream.update(view(0, 0));
    const first = [...pending.values()];
    stream.update(view(5000, 5000));
    expect(first.every((p) => p.signal.aborted)).toBe(true);
    // Still busy at the source, so nothing new starts until they settle.
    expect(stream.inFlight).toBe(2);
    first[0]!.resolve('late');
    await flush();
    expect(released).toHaveLength(1);
    expect(stream.count).toBe(0);
  });

  it('holds no more than its bound once the view moves on', async () => {
    const { stream, resolveAll, released } = setup(8, 20);
    for (let s = 0; s < 30; s++) {
      stream.update(view(s * 300, 0));
      for (let i = 0; i < 10 && stream.inFlight + stream.waiting > 0; i++) {
        await resolveAll();
        stream.update(view(s * 300, 0));
      }
      expect(stream.count).toBeLessThanOrEqual(20);
    }
    expect(released.length).toBeGreaterThan(0);
    stream.dispose();
    expect(stream.count).toBe(0);
  });
});

describe('TileStream views a fixed level cannot serve', () => {
  it('falls back to a coarser level for a view that would want more than maxHeld tiles', () => {
    const { stream, started } = setup(4, 64);
    const far: PlaneTileView = { box: [0, 0, 1e6, 1e6], pxPerUnit: 1e-4 };
    const fine = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 4, maxConcurrent: 4, maxHeld: 64, load: () => new Promise(() => {}), release: () => {},
    });
    expect(() => fine.update(far)).not.toThrow();
    expect(fine.waiting + fine.inFlight).toBeLessThanOrEqual(64);
    expect(fine.waiting + fine.inFlight).toBeGreaterThan(0);
    expect(() => fine.update({ box: [1e18, 1e18, 1e18 + 300, 1e18 + 200], pxPerUnit: 1 })).not.toThrow();
    stream.update(view(0, 0));
    expect(started.every((id) => id.startsWith('0/'))).toBe(true);
  });
});

describe('TileStream coarsening', () => {
  it('steps coarser from its own level when that level already wants more than maxHeld', () => {
    const { stream, started } = setup(1000, 64);
    stream.update({ box: [0, 0, 1000, 1000], pxPerUnit: 1, ring: 0 });
    expect(started).toHaveLength(25);
    expect(started.every((id) => id.startsWith('-1/'))).toBe(true);
  });
});

describe('TileStream coarsening past a long run of levels with as many tiles', () => {
  it('reaches the finest coarser level that fits maxHeld, more than eight levels down', () => {
    const plane = createPlaneScheme(512);
    const started: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme: plane, level: 0, maxConcurrent: 100, maxHeld: 9,
      load: (k) => { started.push(plane.idOf(k)); return new Promise(() => {}); },
      release: () => {},
    });
    // 524288 is a tile edge from level 0 to -10: twelve tiles with the ring there, nine at -11.
    stream.update({ box: [524287, 100, 524289, 102], pxPerUnit: 1 });
    expect(started).toHaveLength(9);
    expect(started.every((id) => id.startsWith('-11/'))).toBe(true);
  });
});

describe('TileStream.dispose', () => {
  it('releases every payload when one release throws', async () => {
    const released: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 16,
      load: (k) => Promise.resolve(scheme.idOf(k)),
      release: (k) => {
        released.push(scheme.idOf(k));
        if (released.length === 1) throw new Error('lost');
      },
    });
    stream.update(view(0, 0));
    await flush();
    const held = stream.count;
    expect(held).toBeGreaterThan(1);
    expect(() => stream.dispose()).toThrow('lost');
    expect(released).toHaveLength(held);
    expect(stream.count).toBe(0);
  });
});

describe('TileStream loads that fail', () => {
  it('treats a load that throws at once as a failed load, freeing its slot', async () => {
    const errors: string[] = [];
    const started: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 1,
      load: (k) => {
        started.push(scheme.idOf(k));
        throw new Error('bad key');
      },
      release: () => {},
      onError: (k) => { errors.push(scheme.idOf(k)); },
    });
    expect(() => stream.update(view(0, 0))).not.toThrow();
    for (let i = 0; i < 40 && stream.inFlight > 0; i++) await flush();
    expect(stream.inFlight).toBe(0);
    expect(errors).toEqual(started);
    expect(started).toHaveLength(scheme.wanted(view(0, 0), 0).length);
  });
});

describe('TileStream views that come back', () => {
  const keyOf = (id: string): PlaneTileKey => {
    const [z, x, y] = id.split('/').map(Number);
    return { z: z!, x: x!, y: y! };
  };

  it('loads a tile wanted again while its aborted load was settling, the source honoring the abort', async () => {
    const pending = new Map<string, { resolve: (p: string) => void }>();
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 2,
      load: (k, signal) => new Promise((resolve, reject) => {
        const id = scheme.idOf(k);
        pending.set(id, { resolve });
        signal.addEventListener('abort', () => queueMicrotask(() => reject(new Error('aborted'))));
      }),
      release: () => {},
    });
    stream.update(view(0, 0));
    const first = [...pending.keys()];
    pending.clear();
    stream.update(view(5000, 5000));
    stream.update(view(0, 0));
    await flush();
    for (let i = 0; i < 40 && stream.inFlight + stream.waiting > 0; i++) {
      for (const [id, p] of [...pending]) { pending.delete(id); p.resolve(id); }
      await flush();
    }
    for (const id of first) expect(stream.payloadOf(keyOf(id))).toBe(id);
  });

  it('keeps what an aborted load returns when the view wants it again', async () => {
    const { stream, pending, released } = setup(2);
    stream.update(view(0, 0));
    const first = [...pending.entries()];
    stream.update(view(5000, 5000));
    stream.update(view(0, 0));
    for (const [id, p] of first) p.resolve(id);
    await flush();
    for (const [id] of first) expect(stream.payloadOf(keyOf(id))).toBe(id);
    expect(released).toHaveLength(0);
  });
});

describe('TileStream throwing callbacks', () => {
  it('frees the load slot when release throws for a load that settled after it was aborted', async () => {
    const pending = new Map<string, (p: string) => void>();
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 1,
      load: (k) => new Promise((resolve) => { pending.set(scheme.idOf(k), resolve); }),
      release: () => { throw new Error('release'); },
    });
    const caught: unknown[] = [];
    const listeners = process.listeners('unhandledRejection');
    process.removeAllListeners('unhandledRejection');
    process.on('unhandledRejection', (e) => { caught.push(e); });
    try {
      stream.update(view(0, 0, 50, 50));
      const [first] = [...pending.keys()];
      stream.update(view(5000, 5000, 50, 50));
      pending.get(first!)!('x');
      await flush();
      await flush();
    } finally {
      process.removeAllListeners('unhandledRejection');
      for (const l of listeners) process.on('unhandledRejection', l);
    }
    expect(caught).toHaveLength(1);
    expect(stream.inFlight).toBe(1);
    expect([...pending.keys()].some((id) => id.startsWith('0/50/'))).toBe(true);
  });
});

describe('TileStream.onChange', () => {
  it('reports settled counts after each update, landing, failure, and dispose', async () => {
    const seen: { count: number; inFlight: number }[] = [];
    let n = 0;
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0, maxConcurrent: 64,
      // Every other tile fails.
      load: (k) => (n++ % 2 === 0 ? Promise.resolve(scheme.idOf(k)) : Promise.reject(new Error('gone'))),
      release: () => {},
      onChange: () => { seen.push({ count: stream.count, inFlight: stream.inFlight }); },
    });
    stream.update(view(0, 0));
    const wanted = scheme.wanted(view(0, 0), 0).length;
    expect(seen).toEqual([{ count: 0, inFlight: wanted }]);
    for (let i = 0; i < 40 && stream.inFlight > 0; i++) await flush();
    expect(seen).toHaveLength(1 + wanted);
    expect(seen.at(-1)).toEqual({ count: Math.ceil(wanted / 2), inFlight: 0 });
    stream.dispose();
    expect(seen.at(-1)).toEqual({ count: 0, inFlight: 0 });
  });
});

describe('TileStream trimming past a throwing release', () => {
  it('releases down to its bound, notifies, and then rethrows the first error', async () => {
    const released: string[] = [];
    let changes = 0;
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxHeld: 3,
      load: (k) => Promise.resolve(scheme.idOf(k)),
      release: (k) => {
        released.push(scheme.idOf(k));
        if (released.length === 1) throw new Error('release');
      },
      onChange: () => { changes++; },
    });
    // Three tiles on screen and three where a fling lands: six held under a bound of three while both are wanted.
    const shown: PlaneTileView = { box: [10, 10, 290, 90], pxPerUnit: 1, ring: 0 };
    stream.update(shown, { box: [1010, 10, 1290, 90], pxPerUnit: 1 });
    await flush();
    expect(stream.count).toBe(6);
    changes = 0;
    expect(() => stream.update(shown)).toThrow('release');
    expect(released).toHaveLength(3);
    expect(stream.count).toBe(3);
    expect(stream.payloadOf({ z: 0, x: 0, y: 0 })).toBe('0/0/0');
    expect(changes).toBe(1);
  });
});

describe('TileStream.waiting', () => {
  it('counts a wanted tile whose load failed until an update asks for it again, and nothing after dispose', async () => {
    const seen: { count: number; inFlight: number; waiting: number }[] = [];
    let fail = true;
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0,
      load: (k) => (fail ? Promise.reject(new Error('net')) : Promise.resolve(scheme.idOf(k))),
      release: () => {},
      onError: () => {},
      onChange: () => { seen.push({ count: stream.count, inFlight: stream.inFlight, waiting: stream.waiting }); },
    });
    const one: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
    stream.update(one);
    await flush();
    expect(seen.at(-1)).toEqual({ count: 0, inFlight: 0, waiting: 1 });
    fail = false;
    stream.update(one);
    await flush();
    expect(seen.at(-1)).toEqual({ count: 1, inFlight: 0, waiting: 0 });
    stream.dispose();
    expect(stream.waiting).toBe(0);
  });
});

describe('TileStream fling destinations near the cap', () => {
  it('counts only what a destination shows when choosing its level, not the ring it never loads', () => {
    const plane = createPlaneScheme(256);
    const started: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme: plane, level: 0, maxConcurrent: 100, maxHeld: 9,
      load: (k) => { started.push(plane.idOf(k)); return new Promise(() => {}); },
      release: () => {},
    });
    stream.update({ box: [100_010, 100_010, 100_020, 100_020], pxPerUnit: 1, ring: 0 }, { box: [10, 10, 300, 100], pxPerUnit: 1 });
    expect(started.filter((id) => !id.startsWith('0/390/'))).toEqual(['0/0/0', '0/1/0']);
  });
});

describe('TileStream level under fractional rings', () => {
  const plane = createPlaneScheme(256);
  /** The level loads land at for `view` under `maxHeld`. */
  const levelLoaded = (v: PlaneTileView, maxHeld: number): number => {
    const started: PlaneTileKey[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme: plane, level: 0, maxConcurrent: 1000, maxHeld,
      load: (k) => { started.push(k); return new Promise(() => {}); },
      release: () => {},
    });
    stream.update(v);
    return started[0]!.z;
  };

  it('passes a coarser level wanting more tiles to reach one that fits', () => {
    // Level 0 wants two tiles here, level -1 four, and level -4 one.
    const v: PlaneTileView = { box: [1561.1, 1125.9, 1562.1, 1126.9], pxPerUnit: 1, ring: 0.25 };
    expect(plane.wanted(v, 0)).toHaveLength(2);
    expect(plane.wanted(v, -1)).toHaveLength(4);
    expect(levelLoaded(v, 1)).toBe(bruteForce(v, 1));
    expect(levelLoaded(v, 1)).toBeLessThan(-1);
  });

  /** The finest level at or coarser than 0 whose wanted tiles fit `cap`. */
  function bruteForce(v: PlaneTileView, cap: number): number {
    for (let z = 0; z >= -64; z--) if (plane.wanted(v, z).length <= cap) return z;
    throw new Error('no level fits');
  }

  it('picks the finest level that fits, as a search of every level does, over varied views and rings', () => {
    let seed = 0x9e3779b9;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 300; i++) {
      // Clear of the axes, so some coarse level holds the view and its ring in a few tiles.
      const x = 100 + rand() * 20000, y = 100 + rand() * 20000;
      const w = 0.5 + rand() * 2000, h = 0.5 + rand() * 2000;
      const v: PlaneTileView = { box: [x, y, x + w, y + h], pxPerUnit: 2 ** (rand() * 4 - 3), ring: Math.round(rand() * 8) / 8 };
      const cap = 9 + Math.floor(rand() * 40);
      // + 0 reads a level of -0, which `Math.ceil` gives for a scale just under 1, as 0.
      expect(levelLoaded(v, cap) + 0, JSON.stringify({ v, cap })).toBe(bruteForce(v, cap) + 0);
    }
  });
});
