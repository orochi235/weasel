import { describe, expect, it, vi } from 'vitest';
import type { IdBuffer } from '@weasel-js/renderer';
import { clientFrameSync, type FrameSync } from '../page/frameSync';
import type { AnyRenderWorker } from '../page/liveClients';
import { groupsFor, paintPageRun, paintWorkerRun, readStackIds, sampleStack, snapshotStack, type StackFrame, type StackSurface } from './workerStack';
import { combinedStatus, type RenderWorkerStatus } from '../page/workerHealth';

const RECT = { x: 0, y: 0, width: 1, height: 1 };
const ids = (...data: number[]): IdBuffer => ({ x: 0, y: 0, width: data.length, height: 1, data: Uint32Array.from(data) });
const LOOP = { paintNow: () => true, contentPending: () => false };
const worker = (answer: IdBuffer | null): StackSurface => ({
  by: 'worker', run: { by: 'worker', ids: ['scene'] },
  client: { readIds: () => Promise.resolve(answer) } as unknown as AnyRenderWorker,
});

describe('readStackIds', () => {
  it('repaints all surfaces after a busy worker settles, before any ID read', async () => {
    let settle!: (ok: boolean) => void;
    let pending: Promise<boolean> | null = new Promise((resolve) => { settle = resolve; });
    let owed = true;
    const a = worker(ids(1));
    const b = worker(ids(2));
    if (a.by !== 'worker' || !a.client || b.by !== 'worker' || !b.client) throw new Error('expected workers');
    clientFrameSync.set(a.client, { owesFrame: () => owed, pendingFrame: () => pending } as FrameSync);
    const events: string[] = [];
    const readB = vi.spyOn(b.client, 'readIds').mockImplementation(async () => {
      events.push('read');
      return ids(3);
    });
    const read = readStackIds(() => [a, b], new Map(), RECT, undefined, {
      ...LOOP,
      paintNow: () => { events.push('paint'); owed = false; return true; },
    });
    expect(readB).not.toHaveBeenCalled();
    pending = null;
    settle(true);
    expect((await read)?.data).toEqual(Uint32Array.of(3));
    expect(events).toEqual(['paint', 'read']);
  });

  it('fills a pixel the top canvas left empty from the one under it', async () => {
    expect((await readStackIds(() => [worker(ids(5, 6)), worker(ids(0, 7))], new Map(), RECT, undefined, LOOP))!.data)
      .toEqual(Uint32Array.from([5, 7]));
  });

  it('answers null when a canvas gave no ids, rather than read its pixels as empty', async () => {
    expect(await readStackIds(() => [worker(null), worker(ids(0, 7))], new Map(), RECT, undefined, LOOP)).toBeNull();
    expect(await readStackIds(() => [{ by: 'worker', run: { by: 'worker', ids: ['scene'] }, client: null }], new Map(), RECT, undefined, LOOP)).toBeNull();
  });

  it('answers null when a canvas gave ids over another area than the top one', async () => {
    expect(await readStackIds(() => [worker(ids(5)), worker(ids(0, 7))], new Map(), RECT, undefined, LOOP)).toBeNull();
    const shifted = { ...ids(5, 6), x: 1 };
    expect(await readStackIds(() => [worker(shifted), worker(ids(0, 7))], new Map(), RECT, undefined, LOOP)).toBeNull();
  });
});

describe('readStackIds of a tiled page run', () => {
  it('paints first, in place, when an edit is pending since the frame, and reads the frame it painted', async () => {
    const frameAt = (x: number, built: boolean) => ({
      renderer: { isContextLost: () => false, renderIds: () => ids(x) } as never, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      commands: () => [], built: () => built,
    });
    const page = { by: 'page', run: { by: 'page', ids: ['marks'] }, canvas: null, lease: null } as unknown as StackSurface;
    const frames = new Map([[1, frameAt(1, false)]]);
    let pending = true;
    const loop = { contentPending: () => pending, paintNow: vi.fn(() => { frames.set(1, frameAt(2, false)); pending = false; return true; }) };
    expect((await readStackIds(() => [worker(ids(0)), page], frames, RECT, undefined, loop))!.data).toEqual(Uint32Array.from([2]));
    expect(loop.paintNow).toHaveBeenCalledTimes(1);
    // Nothing pending: the frame is still the one painted, and is read as it is.
    expect((await readStackIds(() => [worker(ids(0)), page], frames, RECT, undefined, loop))!.data).toEqual(Uint32Array.from([2]));
    expect(loop.paintNow).toHaveBeenCalledTimes(1);
  });

  it('answers null, reading no canvas, when it must paint and cannot', async () => {
    const readIds = vi.fn(() => Promise.resolve(ids(3)));
    const frames = new Map([[1, {
      renderer: { isContextLost: () => false, renderIds: () => ids(1) } as never, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      commands: () => [], built: () => false,
    }]]);
    const surfaces = () => [{ by: 'worker', run: { by: 'worker', ids: ['scene'] }, client: { readIds } as unknown as AnyRenderWorker } as StackSurface];
    expect(await readStackIds(surfaces, frames, RECT, undefined, { contentPending: () => true, paintNow: () => false })).toBeNull();
    expect(readIds).not.toHaveBeenCalled();
  });
});

describe('paintWorkerRun', () => {
  it("hands a run's layers the visibility its frame holds for each, by own key", () => {
    let sent: Record<string, unknown> | undefined;
    const client = { update: (u: Record<string, unknown>) => { sent = u; }, sync: () => {} } as unknown as AnyRenderWorker;
    const visibility = Object.fromEntries([['__proto__', false], ['a', true]]) as Record<string, boolean>;
    const frame = { inputs: {}, view: { x: 0, y: 0, scale: 1 }, dims: { width: 1, height: 1, dpr: 1 }, visibility } as unknown as StackFrame;
    paintWorkerRun(client, { by: 'worker', ids: ['__proto__', 'a', 'constructor'] }, frame);
    const shown = sent!.layerVisibility as Record<string, boolean>;
    expect(Object.getPrototypeOf(shown)).toBe(Object.prototype);
    expect(Object.entries(shown)).toEqual([['__proto__', false], ['a', true], ['constructor', true]]);
  });

  const sentFor = (ids: string[], layers: object[], visibility: Record<string, boolean>) => {
    let sent: Record<string, unknown> | undefined;
    const client = { update: (u: Record<string, unknown>) => { sent = u; }, sync: () => {} } as unknown as AnyRenderWorker;
    const frame = { inputs: {}, view: { x: 0, y: 0, scale: 1 }, dims: { width: 1, height: 1, dpr: 1 }, visibility, layers } as unknown as StackFrame;
    paintWorkerRun(client, { by: 'worker', ids }, frame);
    return sent!;
  };

  it('shows each layer as the page would: alwaysOn over an entry, an entry over defaultVisible', () => {
    const sent = sentFor(['scene:a', 'scene:b'], [
      { id: 'scene:a', alwaysOn: true }, { id: 'scene:b', defaultVisible: false },
    ], { 'scene:a': false });
    expect(sent.layerVisibility).toEqual({ 'scene:a': true, 'scene:b': false });
  });

  it('paints nothing of a whole scene layer the page hides', () => {
    expect(sentFor(['scene'], [{ id: 'scene' }], { scene: false }).layerOrder).toEqual([]);
    expect(sentFor(['scene'], [{ id: 'scene' }], {}).layerOrder).toBeUndefined();
  });
});

describe('snapshotStack', () => {
  it('answers null when a worker gives no snapshot, rather than compose the stack without it', async () => {
    const close = vi.fn();
    const answering = (b: ImageBitmap | null): StackSurface => ({
      by: 'worker', run: { by: 'worker', ids: ['scene'] },
      client: { snapshot: () => Promise.resolve(b) } as unknown as AnyRenderWorker,
    });
    const page = { by: 'page', run: { by: 'page', ids: ['a'] }, canvas: { width: 4, height: 4 }, lease: null } as unknown as StackSurface;
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(public width: number, public height: number) {}
      getContext() { return { drawImage: () => {} }; }
      transferToImageBitmap() { return 'composed'; }
    });
    try {
      const bitmap = { width: 4, height: 4, close } as unknown as ImageBitmap;
      expect(await snapshotStack([answering(bitmap), answering(null), page], 4, 4)).toBeNull();
      expect(close).toHaveBeenCalledTimes(1);
      expect(await snapshotStack([{ by: 'worker', run: { by: 'worker', ids: ['scene'] }, client: null }, page], 4, 4)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('closes every bitmap a worker answered with, drawn or not', async () => {
    const close = vi.fn();
    const bitmap = (width: number) => ({ width, height: width, close }) as unknown as ImageBitmap;
    const surface = (b: ImageBitmap): StackSurface => ({
      by: 'worker', run: { by: 'worker', ids: ['scene'] },
      client: { snapshot: () => Promise.resolve(b) } as unknown as AnyRenderWorker,
    });
    const drawImage = vi.fn();
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(public width: number, public height: number) {}
      getContext() { return { drawImage }; }
      transferToImageBitmap() { return 'composed'; }
    });
    try {
      expect(await snapshotStack([surface(bitmap(4)), surface(bitmap(0))], 4, 4)).toBe('composed');
      expect(drawImage).toHaveBeenCalledTimes(1);
      expect(close).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('snapshotStack of a page canvas repainted while a worker is busy', () => {
  it('composes the page canvas as it was at the call, and empties its copy, answered or failed', async () => {
    const drawn: unknown[] = [];
    const copies: { width: number; height: number }[] = [];
    vi.stubGlobal('OffscreenCanvas', class {
      shows: unknown = null;
      constructor(public width: number, public height: number) { copies.push(this); }
      getContext() {
        return { drawImage: (from: { shows?: unknown; frame?: unknown }) => {
          if (this.shows === null && 'frame' in from) this.shows = from.frame;
          else drawn.push(from.shows);
        } };
      }
      transferToImageBitmap() { return 'composed'; }
    });
    try {
      for (const fails of [false, true]) {
        drawn.length = 0;
        copies.length = 0;
        const canvas = { width: 4, height: 4, frame: 'before the pan' };
        let answer!: (b: ImageBitmap) => void;
        const worker: StackSurface = {
          by: 'worker', run: { by: 'worker', ids: ['scene'] },
          client: { snapshot: () => (fails ? Promise.reject(new Error('lost')) : new Promise<ImageBitmap>((r) => { answer = r; })) } as unknown as AnyRenderWorker,
        };
        const page = { by: 'page', run: { by: 'page', ids: ['top'] }, canvas, lease: null } as unknown as StackSurface;
        const shot = snapshotStack([worker, page], 4, 4);
        canvas.frame = 'after the pan';
        if (fails) {
          await expect(shot).rejects.toThrow('lost');
        } else {
          answer({ width: 4, height: 4, close: () => {}, shows: 'worker' } as unknown as ImageBitmap);
          expect(await shot).toBe('composed');
          expect(drawn).toEqual(['worker', 'before the pan']);
        }
        expect(copies[0]).toMatchObject({ width: 0, height: 0 });
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('snapshotStack when a request fails', () => {
  it('closes a bitmap another worker answered with, then throws the failure', async () => {
    const close = vi.fn();
    const answering: StackSurface = {
      by: 'worker', run: { by: 'worker', ids: ['scene'] },
      client: { snapshot: () => Promise.resolve({ width: 4, height: 4, close } as unknown as ImageBitmap) } as unknown as AnyRenderWorker,
    };
    const throwing: StackSurface = {
      by: 'worker', run: { by: 'worker', ids: ['scene'] },
      client: { snapshot: () => { throw new Error('port gone'); } } as unknown as AnyRenderWorker,
    };
    const rejecting: StackSurface = {
      by: 'worker', run: { by: 'worker', ids: ['scene'] },
      client: { snapshot: () => Promise.reject(new Error('lost')) } as unknown as AnyRenderWorker,
    };
    await expect(snapshotStack([throwing, answering], 4, 4)).rejects.toThrow('port gone');
    await expect(snapshotStack([answering, rejecting], 4, 4)).rejects.toThrow('lost');
    expect(close).toHaveBeenCalledTimes(2);
  });
});

describe('combinedStatus', () => {
  const failed: RenderWorkerStatus = { state: 'failed', failure: { reason: 'init', message: 'no webgl2' } };
  it('names the first failure, else starting while any starts, else running', () => {
    expect(combinedStatus([{ state: 'running' }, failed, { state: 'starting' }])).toBe(failed);
    expect(combinedStatus([{ state: 'running' }, { state: 'starting' }])).toEqual({ state: 'starting' });
    expect(combinedStatus([{ state: 'running' }, { state: 'running' }])).toEqual({ state: 'running' });
    expect(combinedStatus([])).toEqual({ state: 'starting' });
  });

  it('answers the same object while nothing changed', () => {
    expect(combinedStatus([{ state: 'running' }])).toBe(combinedStatus([{ state: 'running' }]));
  });
});

describe('paintPageRun', () => {
  it("adds its layers' spans and its renderer's stats to a timed frame", () => {
    const stats = { drawCalls: 2, ms: 1, spans: [{ id: 'a', drawCalls: 2, ms: 1 }], retained: { composited: 0, redrawn: 0, declined: 0, bytes: 0 } };
    const render = vi.fn();
    const renderer = {
      render,
      withImageReads: <T,>(paint: () => T): T => paint(),
      lastFrameStats: () => stats,
    } as unknown as Parameters<typeof paintPageRun>[0];
    const layer = { id: 'a', label: 'a', space: 'screen' as const, draw: () => [{ kind: 'path' as const, path: { kind: 'rect' as const, x: 0, y: 0, width: 1, height: 1 } }] };
    const timed: NonNullable<StackFrame['timed']> = [];
    const frame = {
      layers: [layer], visibility: {}, order: undefined, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      dims: { width: 1, height: 1, dpr: 1 }, cache: new Map(), groups: undefined, paints: () => false,
      retain: false, timed,
    } as unknown as StackFrame;
    paintPageRun(renderer, { by: 'page', ids: ['a'] }, 0, frame, { frames: new Map(), warnedGroups: new Set() });
    expect(timed).toHaveLength(1);
    const run = timed[0]!;
    if ('worker' in run) throw new Error('expected a run the page painted');
    expect(run.spans.map((sp) => sp.id)).toEqual(['a']);
    expect(run.render).toBe(stats);
    expect(render.mock.calls[0]![2]).toEqual({ spans: run.spans });
  });
});

describe('groupsFor', () => {
  it('warns once per stack about a group naming a worker-painted layer, whatever another stack warned', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const groups = [{ id: 'fx', layers: ['scene'] }] as never;
      const ids = new Set(['a']);
      const first = new Set<string>();
      groupsFor(groups, ids, () => false, first);
      groupsFor(groups, ids, () => false, first);
      expect(warn).toHaveBeenCalledTimes(1);
      groupsFor(groups, ids, () => false, new Set());
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      warn.mockRestore();
    }
  });

  it('forgets a group once it is gone, so the set holds only the groups present', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const ids = new Set(['a']);
      const warned = new Set<string>();
      for (let i = 0; i < 50; i++) groupsFor([{ id: `fx${i}`, layers: ['scene'] }] as never, ids, () => false, warned);
      expect([...warned]).toEqual(['fx49']);
      groupsFor(undefined, ids, () => false, warned);
      expect(warned.size).toBe(0);
      groupsFor([{ id: 'fx49', layers: ['scene'] }] as never, ids, () => false, warned);
      expect(warn).toHaveBeenCalledTimes(51);
    } finally {
      warn.mockRestore();
    }
  });
});

describe('sampleStack', () => {
  const sampled = (rgba: number[] | null): StackSurface => ({
    by: 'worker', run: { by: 'worker', ids: ['scene'] },
    client: { sampleColor: () => Promise.resolve(rgba && Uint8ClampedArray.from(rgba)) } as unknown as AnyRenderWorker,
  });

  it("lays each worker's answer over the one under it", async () => {
    expect(await sampleStack([sampled([255, 0, 0, 255]), sampled([0, 0, 0, 0])], { x: 0, y: 0 })).toBe('#ff0000');
    expect(await sampleStack([sampled([255, 0, 0, 255]), sampled([0, 0, 255, 255])], { x: 0, y: 0 })).toBe('#0000ff');
    expect(await sampleStack([sampled([0, 0, 0, 0]), sampled([0, 0, 0, 0])], { x: 0, y: 0 })).toBeNull();
  });

  it('answers null when a worker gave no answer, rather than what the rest would show', async () => {
    expect(await sampleStack([sampled([255, 0, 0, 255]), sampled(null)], { x: 0, y: 0 })).toBeNull();
  });
});
