/**
 * `<SceneViewCanvas worker>` paints its scene from a worker: the canvas is handed over with
 * `transferControlToOffscreen`, and the page sends the worker scene changes, never draw commands.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createElement, createRef, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  SceneViewCanvas, asNodeId, createScene, scenePickIds, startSceneRenderWorker,
  type FollowedClock, type WorkerCanvasHandle, type WorkerTileOptions,
} from '@weasel-js/core';
import { createClock } from '@weasel-js/clock';
import { bitmapSrc } from '@weasel-js/renderer';

type Pose = { x: number; y: number; width: number; height: number };
const solid = (color: string) => ({ fill: { paint: { kind: 'solid' as const, color } } });
type Data = Record<string, unknown>;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function pixel(handle: WorkerCanvasHandle, x: number, y: number): Promise<number[] | null> {
  const bitmap = await handle.snapshot();
  if (!bitmap) return null;
  const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
  c.drawImage(bitmap, 0, 0);
  return [...c.getImageData(x, y, 1, 1).data];
}

/** Wait, a frame at a time, until the pixel at (x, y) is `rgb`. */
async function until(handle: WorkerCanvasHandle, x: number, y: number, rgb: number[]): Promise<number[] | null> {
  let last: number[] | null = null;
  for (let i = 0; i < 300; i++) {
    last = await pixel(handle, x, y);
    if (last && rgb.every((c, k) => Math.abs(last![k]! - c) <= 8) && last[3]! > 240) return last;
    await frame();
  }
  return last;
}

/** Wait, a frame at a time, until the pixel at (x, y) passes `ok`; `null` if it never does. */
async function near(handle: WorkerCanvasHandle, x: number, y: number, ok: (p: number[]) => boolean): Promise<number[] | null> {
  for (let i = 0; i < 300; i++) {
    const p = await pixel(handle, x, y);
    if (p && ok(p)) return p;
    await frame();
  }
  return null;
}

interface MountOptions {
  alphaFor?: (id: string) => number;
  clock?: FollowedClock;
  /** Data for the two nodes, `a` at the left and `b` at the right. */
  a?: Data;
  b?: Data;
  tiles?: Record<string, WorkerTileOptions>;
  workerTimeout?: number;
}

function mount({ alphaFor, clock, tiles, workerTimeout, a = solid('#ff0000'), b = solid('#00ff00') }: MountOptions = {}) {
  const scene = createScene<Data, 'main', Pose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: a },
      { id: asNodeId('b'), kind: 'mark', layer: 'main', pose: { x: 60, y: 10, width: 30, height: 30 }, data: b },
    ],
  });
  const sent: unknown[] = [];
  const start = () => {
    const worker = new Worker(new URL('./testing/sceneRender.worker.ts', import.meta.url), { type: 'module' });
    const post = worker.postMessage.bind(worker) as (m: unknown, t: Transferable[]) => void;
    worker.postMessage = ((m: unknown, t: Transferable[] = []) => { sent.push(m); post(m, t); }) as Worker['postMessage'];
    return worker;
  };
  const handle = createRef<WorkerCanvasHandle>();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  flushSync(() => root!.render(createElement(StrictMode, null, createElement(SceneViewCanvas<Data, 'main', Pose>, {
    scene, view: VIEW, width: 100, height: 50, dpr: 1, worker: start, workerRef: handle, alphaFor, clock, tiles, workerTimeout,
  }))));
  return { scene, sent, handle, canvas: host.querySelector('canvas')! };
}

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const FRAME_KEYS = new Set(['type', 'id', 'scene', 'overrides', 'view', 'size', 'layers', 'cull', 'lod', 'tiles', 'tileBudget', 'extraCommands', 'scroll', 'alpha', 'ghosts', 'at', 'animations']);

describe('a tiled layer of a scene view painted by a worker', () => {
  it('shows what it would live, and an edit, from tiles the worker bakes itself', async () => {
    // A frame unanswered for the timeout counts as lost, and the next sends everything again, tiles too
    // (startSceneRenderWorker.failure.test.ts). A busy fleet node can hold an answer past the 10 s default, so
    // no frame times out here, and the count below is of what the page sends when nothing is lost.
    const { scene, sent, handle } = mount({ tiles: { main: { tilePx: 64, fadeMs: 0 } }, workerTimeout: Infinity });
    expect(await until(handle.current!, 25, 25, [255, 0, 0])).toEqual([255, 0, 0, 255]);
    expect(await until(handle.current!, 75, 25, [0, 255, 0])).toEqual([0, 255, 0, 255]);
    scene.update(asNodeId('b'), { data: solid('#0000ff') });
    expect(await until(handle.current!, 75, 25, [0, 0, 255])).toEqual([0, 0, 255, 255]);
    // Past the edit's rebake, the frames the tiles asked for end.
    let settled = sent.length;
    let quiet = 0;
    for (let i = 0; i < 600 && quiet < 10; i++) {
      await frame();
      quiet = sent.length === settled ? quiet + 1 : 0;
      settled = sent.length;
    }
    expect(quiet).toBe(10);
    expect(sent.filter((m) => (m as { tiles?: unknown }).tiles)).toHaveLength(1);
  });
});

describe('a scene view painted by a worker', () => {
  it('draws into the transferred canvas, and the page sends only what changed', async () => {
    const { scene, sent, handle, canvas } = mount();
    expect(await until(handle.current!, 25, 25, [255, 0, 0])).toEqual([255, 0, 0, 255]);
    expect(await until(handle.current!, 75, 25, [0, 255, 0])).toEqual([0, 255, 0, 255]);
    // The page holds no context on the canvas: it was handed to the worker.
    expect(() => canvas.getContext('2d')).toThrow();
    expect(sent.filter((m) => (m as { type: string }).type === 'init')).toHaveLength(1);

    const before = sent.length;
    scene.update(asNodeId('b'), { data: solid('#0000ff') });
    expect(await until(handle.current!, 75, 25, [0, 0, 255])).toEqual([0, 0, 255, 255]);

    const frames = sent.filter((m) => (m as { type: string }).type === 'frame') as Record<string, unknown>[];
    for (const f of frames) {
      for (const key of Object.keys(f)) expect(FRAME_KEYS).toContain(key);
      expect(f.extraCommands ?? null).toBeNull();
    }
    const later = sent.slice(before).filter((m) => (m as { scene?: unknown }).scene) as { scene: { nodes?: { id: string }[]; reset?: unknown } }[];
    expect(later.length).toBeGreaterThan(0);
    for (const f of later) {
      expect(f.scene.reset).toBeUndefined();
      expect(f.scene.nodes!.map((n) => n.id)).toEqual(['b']);
    }
  });

  it('follows a moved node', async () => {
    const { scene, handle } = mount();
    expect(await until(handle.current!, 25, 25, [255, 0, 0])).toEqual([255, 0, 0, 255]);
    scene.setPose(asNodeId('a'), { x: 10, y: 10, width: 10, height: 10 });
    const cleared = await (async () => {
      for (let i = 0; i < 300; i++) {
        const p = await pixel(handle.current!, 25, 25);
        if (p && p[3]! < 16) return p;
        await frame();
      }
      return null;
    })();
    expect(cleared).not.toBeNull();
    expect(await until(handle.current!, 15, 15, [255, 0, 0])).toEqual([255, 0, 0, 255]);
  });

  it('dims a node by the alpha the page computes', async () => {
    const { handle } = mount({ alphaFor: (id) => (id === 'b' ? 0 : 1) });
    expect(await until(handle.current!, 25, 25, [255, 0, 0])).toEqual([255, 0, 0, 255]);
    expect((await pixel(handle.current!, 75, 25))![3]).toBeLessThan(16);
  });

  it('plays a worker animation on the page clock, through seeks forward and back', async () => {
    const clock = createClock({ duration: 1000 });
    const { handle } = mount({ clock, a: { shape: 'rect', ...solid('#ffffff') } });
    expect(await until(handle.current!, 25, 25, [255, 255, 255])).toEqual([255, 255, 255, 255]);
    handle.current!.animator.play('red-to-blue', { id: 'a' });
    clock.clock.sync(0);
    expect(await until(handle.current!, 25, 25, [255, 0, 0])).toEqual([255, 0, 0, 255]);
    clock.clock.seek(500);
    const mid = await near(handle.current!, 25, 25, (p) => p[0]! < 235 && p[2]! > 20);
    expect(mid![0]).toBeGreaterThan(20);
    expect(mid![2]).toBeLessThan(235);
    // Back short of the start, where the tween would end: it plays backward and keeps running.
    clock.clock.seek(50);
    const back = await near(handle.current!, 25, 25, (p) => p[0]! > 215 && p[2]! < 40);
    expect(back).not.toBeNull();
    clock.clock.seek(950);
    expect(await near(handle.current!, 25, 25, (p) => p[2]! > 215 && p[0]! < 40)).not.toBeNull();
    // At its end the tween releases its colors, as on the page, and the node shows its own fill.
    clock.clock.seek(1000);
    expect(await until(handle.current!, 25, 25, [255, 255, 255])).toEqual([255, 255, 255, 255]);
  });

  it('draws a bitmap the page made, under the name the page gave it', async () => {
    const paper = new OffscreenCanvas(8, 8);
    const c = paper.getContext('2d')!;
    c.fillStyle = '#ffff00';
    c.fillRect(0, 0, 8, 8);
    const made = paper.transferToImageBitmap();
    const { handle } = mount({ b: { image: { src: bitmapSrc(made) } } });
    expect(await until(handle.current!, 75, 25, [255, 255, 0])).toEqual([255, 255, 0, 255]);
    // The page's own bitmap stays whole: the worker was sent a copy.
    expect(made.width).toBe(8);
  });
});

describe('a scene painted by a worker a host drives itself', () => {
  it('reads ids in the page\'s numbering, after an insert and a remove too', async () => {
    const scene = createScene<Data, 'main', Pose>({
      systemLayers: [{ id: 'main' }],
      initial: ['a', 'b', 'c'].map((k, i) => ({
        id: asNodeId(k), kind: 'mark' as const, layer: 'main' as const, pose: { x: 5 + 30 * i, y: 10, width: 20, height: 30 }, data: solid('#ff0000'),
      })),
    });
    // The page numbers c and b before the worker paints anything, as a pick of them would.
    const ids = scenePickIds(scene);
    ids.pickIdOf('c');
    ids.pickIdOf('b');
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const worker = new Worker(new URL('./testing/sceneRender.worker.ts', import.meta.url), { type: 'module' });
    const client = startSceneRenderWorker(worker, canvas, { scene, view: VIEW, width: 100, height: 50, dpr: 1 });
    const named = async (x: number, y: number, want: string | null) => {
      let last: string | null = null;
      for (let i = 0; i < 300; i++) {
        client.sync();
        const read = await client.readIds({ x, y, width: 0, height: 0 });
        last = read ? ids.idOfPickId(read.data[0] ?? 0) : null;
        if (last === want) return last;
        await frame();
      }
      return last;
    };
    try {
      expect(await named(15, 20, 'a')).toBe('a');
      expect(await named(45, 20, 'b')).toBe('b');
      expect(await named(75, 20, 'c')).toBe('c');
      scene.add({ id: asNodeId('d'), kind: 'mark', layer: 'main', pose: { x: 5, y: 42, width: 90, height: 6 }, data: solid('#0000ff') });
      scene.remove(asNodeId('b'));
      expect(await named(50, 45, 'd')).toBe('d');
      expect(await named(45, 20, null)).toBeNull();
      expect(await named(75, 20, 'c')).toBe('c');
    } finally {
      client.dispose();
      canvas.remove();
    }
  });
});
