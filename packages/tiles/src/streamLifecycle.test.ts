import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TileStream } from './stream';

const scheme = createPlaneScheme(100);
const view = (x: number, y: number, w = 300, h = 200): PlaneTileView => ({ box: [x, y, x + w, y + h], pxPerUnit: 1 });

describe('TileStream disposed', () => {
  it('starts no load when an abort listener disposes it during an update', () => {
    const started: string[] = [];
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0, maxConcurrent: 1,
      load: (k, signal) => {
        started.push(scheme.idOf(k));
        signal.addEventListener('abort', () => stream.dispose());
        return new Promise<string>(() => {});
      },
      release: () => {},
    });
    stream.update(view(0, 0, 50, 50));
    expect(started).toHaveLength(1);
    stream.update(view(5000, 5000, 50, 50));
    expect(started).toHaveLength(1);
    expect(stream.inFlight).toBe(0);
    expect(stream.waiting).toBe(0);
  });

  it('lets go of the keys its last view wanted', () => {
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, load: () => new Promise<string>(() => {}), release: () => {},
    });
    stream.update(view(0, 0));
    stream.dispose();
    const kept = stream as unknown as { wanted: readonly unknown[]; wantedIds: { size: number } };
    expect(kept.wanted).toHaveLength(0);
    expect(kept.wantedIds.size).toBe(0);
  });
});

describe('TileStream retries', () => {
  it('queues an aborted load the view wants again in its place, behind nearer tiles', async () => {
    const started: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 1,
      load: (k, signal) => new Promise<string>((_, reject) => {
        started.push(scheme.idOf(k));
        signal.addEventListener('abort', () => queueMicrotask(() => reject(new Error('aborted'))));
      }),
      release: () => {},
    });
    stream.update({ box: [0, 0, 50, 50], pxPerUnit: 1, ring: 0 });
    stream.update({ box: [5000, 5000, 5050, 5050], pxPerUnit: 1, ring: 0 });
    stream.update({ box: [100, 0, 150, 50], pxPerUnit: 1, ring: 1 });
    await new Promise<void>((r) => setTimeout(r, 0));
    expect(started.slice(0, 2)).toEqual(['0/0/0', '0/1/0']);
  });
});

describe('TileStream updated from its own callbacks', () => {
  const flush = () => new Promise<void>((r) => setTimeout(r, 0));

  it('keeps the view an abort listener updates it to, over the view whose update aborted the load', () => {
    const started: string[] = [];
    let onAbort: (() => void) | undefined;
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0, maxConcurrent: 100,
      load: (k, signal) => {
        started.push(scheme.idOf(k));
        signal.addEventListener('abort', () => { const f = onAbort; onAbort = undefined; f?.(); });
        return new Promise<string>(() => {});
      },
      release: () => {},
    });
    const a = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 } as PlaneTileView;
    const b = { box: [5010, 10, 5020, 20], pxPerUnit: 1, ring: 0 } as PlaneTileView;
    const c = { box: [9010, 10, 9020, 20], pxPerUnit: 1, ring: 0 } as PlaneTileView;
    stream.update(a);
    onAbort = () => stream.update(c);
    stream.update(b);
    expect(started).toEqual(['0/0/0', '0/90/0']);
    const kept = stream as unknown as { wanted: readonly PlaneTileKey[] };
    expect(kept.wanted.map((k) => scheme.idOf(k))).toEqual(['0/90/0']);
  });

  it('loads a failed tile again when onError updates the stream to the same view', async () => {
    const started: string[] = [];
    const v = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 } as PlaneTileView;
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0, maxConcurrent: 1,
      load: (k) => {
        started.push(scheme.idOf(k));
        return started.length === 1 ? Promise.reject(new Error('transient')) : new Promise<string>(() => {});
      },
      release: () => {},
      onError: () => stream.update(v),
    });
    stream.update(v);
    await flush();
    expect(started).toEqual(['0/0/0', '0/0/0']);
    expect(stream.inFlight).toBe(1);
  });

  it('releases each tile once when a release during trim updates the stream', async () => {
    const released: string[] = [];
    let nested = false;
    const stream: TileStream<PlaneTileKey, PlaneTileView, string> = new TileStream({
      scheme, level: 0, maxConcurrent: 100, maxHeld: 3,
      load: (k) => Promise.resolve(scheme.idOf(k)),
      release: (k) => {
        released.push(scheme.idOf(k));
        if (nested) {
          nested = false;
          stream.update({ box: [2010, 10, 2290, 90], pxPerUnit: 1, ring: 0 });
        }
      },
    });
    stream.update({ box: [10, 10, 290, 90], pxPerUnit: 1, ring: 0 });
    await flush();
    expect(stream.count).toBe(3);
    nested = true;
    stream.update({ box: [1010, 10, 1290, 90], pxPerUnit: 1, ring: 0 });
    await flush();
    await flush();
    expect(nested).toBe(false);
    expect(new Set(released).size).toBe(released.length);
    expect(stream.count).toBeLessThanOrEqual(3);
  });
});
