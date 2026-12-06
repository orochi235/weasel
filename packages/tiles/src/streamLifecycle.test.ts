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
