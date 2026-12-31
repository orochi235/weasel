/**
 * `tile-views.spec.ts`'s page half: one scripted zoom and pan over a backdrop of rects, drawn by the main
 * canvas's path, by a `<SceneViewCanvas>` and by one a worker paints, each live and tiled. It uses only
 * what core had before detached views could tile, where `tiles` is a prop they ignore.
 */
import { createElement, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  asNodeId, createScene, createTileHost, defaultDrawOne, defaultPaintBounds, drawLayers, SceneViewCanvas, startSceneRenderWorker,
} from '@weasel-js/core';
import { viewToMat3, WeaselRenderer } from '@weasel-js/renderer';
import { buildSceneLayers } from '../../../packages/core/src/canvas/sceneSlot/buildSceneLayer';
import { wireSceneSlotToScene } from '../../../packages/core/src/canvas/sceneSlot/sceneSlotWiring';
import { sceneToAdapter } from '../../../packages/core/src/canvas/sceneAdapter/sceneAdapter/sceneAdapter';

export interface TileViewsOptions { nodes: number; width: number; height: number; dpr: number; zoom: number; pan: number }
export interface TileViewsRecord { case: string; unit: 'ms'; times: number[]; p95: number; over16: number }
type View = { x: number; y: number; scale: { x: number; y: number } };
type Pose = { x: number; y: number; width: number; height: number };

const PITCH = 10;
/** Frames left out of the figures: the first draws build the scene's index, and a worker takes the whole scene. */
const WARM = 10;

function backdrop(nodes: number) {
  const side = Math.ceil(Math.sqrt(nodes));
  return {
    extent: side * PITCH,
    scene: createScene<Record<string, unknown>, 'main', Pose>({
      systemLayers: [{ id: 'main' }], historyLimit: 1,
      initial: Array.from({ length: nodes }, (_, i) => ({
        id: asNodeId(`n${i}`), kind: 'mark' as const, layer: 'main' as const,
        pose: { x: (i % side) * PITCH, y: Math.floor(i / side) * PITCH, width: 6, height: 6 },
        data: { fill: { paint: { kind: 'solid', color: `rgb(${(i * 37) % 256}, ${(i * 11) % 256}, 160)` } } },
      })),
    }),
  };
}

/** Fit-all to 16x and back, then a pan. */
function pathOver(o: TileViewsOptions, extent: number): View[] {
  const fit = Math.min(o.width, o.height) / extent;
  return Array.from({ length: WARM + o.zoom + o.pan }, (_, i) => {
    const f = Math.max(0, i - WARM);
    const t = f < o.zoom ? 1 - Math.abs(1 - (2 * f) / o.zoom) : 0.5;
    const s = fit * 16 ** t;
    const x = extent / 2 + (f < o.zoom ? 0 : ((f - o.zoom) * 6) / s);
    return { x: x - o.width / 2 / s, y: extent / 2 - o.height / 2 / s, scale: { x: s, y: s } };
  });
}

function record(name: string, all: number[]): TileViewsRecord {
  const times = all.slice(WARM);
  const sorted = [...times].sort((a, b) => a - b);
  return { case: name, unit: 'ms', times, p95: sorted[Math.floor(sorted.length * 0.95)]!, over16: times.filter((t) => t > 1000 / 60).length };
}

type Scene = ReturnType<typeof backdrop>['scene'];

const nextFrame = () => new Promise<void>((r) => { requestAnimationFrame(() => r()); });

/** `drawLayers` through a tile host, as `<SceneCanvas>` paints: CPU and GPU time of each frame, one a screen
 *  refresh, so that a fade takes as many frames as it would on screen. */
async function mainCanvas(scene: Scene, o: TileViewsOptions, views: View[], tiles: object | null): Promise<number[]> {
  const canvas = document.createElement('canvas');
  canvas.width = o.width * o.dpr;
  canvas.height = o.height * o.dpr;
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  const renderer = new WeaselRenderer({ gl, canvas, width: o.width, height: o.height, dpr: o.dpr });
  const slot = { drawOne: defaultDrawOne, paintBounds: defaultPaintBounds, cull: true, ...(tiles ? { tiles: { main: tiles } } : {}) };
  const layers = buildSceneLayers(wireSceneSlotToScene(slot as never, scene as never), sceneToAdapter(scene) as never, () => null, () => null).map((l) => l.layer);
  const host = tiles ? createTileHost(renderer.tiles) : undefined;
  const times: number[] = [];
  for (const view of views) {
    await nextFrame();
    const t0 = performance.now();
    const cmds = drawLayers(layers, null, {}, undefined, view, { width: o.width, height: o.height, dpr: o.dpr }, new Map(), undefined, undefined, undefined, false, host);
    renderer.render(cmds, viewToMat3(view));
    gl.finish();
    times.push(performance.now() - t0);
  }
  renderer.dispose();
  return times;
}

/** `<SceneViewCanvas>`: the time of the frame that paints each view, the GPU's included. */
async function detachedView(scene: Scene, o: TileViewsOptions, views: View[], tiles: object | null): Promise<number[]> {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const request = window.requestAnimationFrame;
  let spent = 0;
  window.requestAnimationFrame = (fn) => request.call(window, (t) => {
    const t0 = performance.now();
    fn(t);
    spent += performance.now() - t0;
  });
  const times: number[] = [];
  try {
    for (const view of views) {
      flushSync(() => root.render(createElement(SceneViewCanvas as ComponentType<Record<string, unknown>>, {
        scene, view, width: o.width, height: o.height, dpr: o.dpr, cull: true, ...(tiles ? { tiles: { main: tiles } } : {}),
      })));
      spent = 0;
      await new Promise<void>((r) => { request.call(window, () => r()); });
      const t0 = performance.now();
      host.querySelector('canvas')!.getContext('webgl2')!.finish();
      times.push(spent + performance.now() - t0);
    }
  } finally {
    window.requestAnimationFrame = request;
    root.unmount();
    host.remove();
  }
  return times;
}

/** A worker view: from sending a frame to hearing it was drawn, the worker's CPU time and the two messages. */
async function workerView(scene: Scene, o: TileViewsOptions, views: View[], tiles: object | null): Promise<number[]> {
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const worker = new Worker(new URL('../../../packages/core/src/canvas/renderWorker/testing/sceneRender.worker.ts', import.meta.url), { type: 'module' });
  let drawn = () => {};
  worker.addEventListener('message', (e: MessageEvent<{ type: string }>) => { if (e.data.type === 'drawn') drawn(); });
  const size = { width: o.width, height: o.height, dpr: o.dpr };
  const client = startSceneRenderWorker(worker, canvas, {
    scene: scene as never, view: views[0]!, ...size, cull: true, ...(tiles ? { tiles: { main: tiles } } : {}),
  } as never, { timeout: 60_000 });
  client.subscribeStatus(() => drawn());
  const times: number[] = [];
  for (const view of views) {
    client.update({ view });
    const done = new Promise<void>((r) => { drawn = r; });
    const t0 = performance.now();
    client.sync();
    await done;
    if (client.status.state === 'failed') throw new Error(`the render worker failed: ${JSON.stringify(client.status)}`);
    times.push(performance.now() - t0);
    await nextFrame();
  }
  client.dispose();
  canvas.remove();
  return times;
}

export async function runTileViews(o: TileViewsOptions): Promise<TileViewsRecord[]> {
  const { scene, extent } = backdrop(o.nodes);
  const views = pathOver(o, extent);
  const out: TileViewsRecord[] = [];
  const add = (name: string, times: number[]) => {
    const r = record(name, times);
    out.push(r);
    console.log(`tile-views ${name}: p95 ${r.p95.toFixed(2)} ms, ${r.over16} of ${r.times.length} over 16.7`);
  };
  add('main canvas, live', await mainCanvas(scene, o, views, null));
  add('main canvas, tiled, no fade', await mainCanvas(scene, o, views, { fadeMs: 0 }));
  add('main canvas, tiled', await mainCanvas(scene, o, views, {}));
  add('detached view, live', await detachedView(scene, o, views, null));
  add('detached view, tiles asked for', await detachedView(scene, o, views, {}));
  add('worker view, live', await workerView(scene, o, views, null));
  add('worker view, tiles asked for', await workerView(scene, o, views, {}));
  return out;
}
