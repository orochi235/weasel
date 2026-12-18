/**
 * What a canvas's paint costs with 0, 1, and 50 of its 50 boxes selected, the outline, the handles, and a grid drawn:
 * the main thread's time for one whole frame, from the frame callback to its return, under the built-in theme.
 * `requestAnimationFrame` is pumped by hand, so a sample is `FRAMES` frames back to back and no display paces them.
 *
 * `ab.mjs` runs it on both sides of a change to how the chrome gets its colors; README.md has the command.
 */
import '@weasel-js/theme/tokens.css';
import { expect, it } from 'vitest';
import { commands } from 'vitest/browser';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  SceneCanvas, createScene, type CanvasExtensionApi, type NodeId, type RectPose, type RenderLayer, type SurfaceContribution,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { outlinePreset, resizePreset } from '../../../packages/editing/src/presets/transform';
import { createGridLayer } from '@weasel-js/guides';

declare const __PERF_OUT__: string;

const NODES = 50;
const FRAMES = 100;
const SAMPLES = 40;
const WARM = 10;

let queue: FrameRequestCallback[] = [];
const pump = (): void => {
  const due = queue;
  queue = [];
  const now = performance.now();
  for (const cb of due) cb(now);
};
const realFrame = window.requestAnimationFrame.bind(window);
const settle = () => new Promise<void>((r) => { setTimeout(() => realFrame(() => r()), 50); });

async function timesOf(selected: number): Promise<number[]> {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const ids: NodeId[] = [];
  for (let i = 0; i < NODES; i++) {
    ids.push(scene.add({
      kind: 'mark', layer: 'main', data: {},
      pose: { x: 20 + (i % 10) * 110, y: 20 + Math.floor(i / 10) * 130, width: 80, height: 90 },
    }));
  }
  let api: CanvasExtensionApi | null = null;
  let painted = 0;
  const grab: SurfaceContribution = {
    id: 'bench.api', eligibility: { always: true }, attach: (given) => { api = given; return () => {}; },
  };
  const probe: RenderLayer<unknown> = { id: 'probe', label: 'Probe', space: 'screen', draw: () => { painted++; return []; } };
  const layers = { grid: { layer: createGridLayer({ spacing: 20 }) }, probe: { layer: probe } };
  const features = [outlinePreset, resizePreset];
  const ambient = [grab];
  const Stage = () => {
    const selection = useSelection({ scene, mode: 'multi', initial: ids.slice(0, selected) });
    return createElement(SceneCanvas<object, 'main', RectPose>, { scene, selection, features, ambient, layers, width: 1280, height: 800 } as never);
  };
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Stage)));
  for (let i = 0; i < 5; i++) { await settle(); pump(); }
  if (!api) throw new Error('the canvas never attached its contributions');
  const redraw = (api as CanvasExtensionApi).requestRedraw;

  const times: number[] = [];
  for (let s = -WARM; s < SAMPLES; s++) {
    const before = painted;
    const t0 = performance.now();
    for (let f = 0; f < FRAMES; f++) { redraw(); pump(); }
    const t = (performance.now() - t0) / FRAMES;
    expect(painted - before, 'every pumped frame paints').toBe(FRAMES);
    if (s >= 0) times.push(t);
    await settle(); // Lets the GPU drain, so no sample waits on the one before.
  }
  root.unmount();
  host.remove();
  return times;
}

it('times a paint by how much is selected', async () => {
  window.requestAnimationFrame = (cb) => queue.push(cb);
  const records = [];
  try {
    for (const selected of [0, 1, NODES]) records.push({ case: `${selected} selected`, unit: 'ms', times: await timesOf(selected) });
  } finally {
    window.requestAnimationFrame = realFrame;
  }
  for (const r of records) console.log(`BENCH ${JSON.stringify({ ...r, times: [...r.times].sort((a, b) => a - b)[r.times.length >> 1] })}`);
  if (__PERF_OUT__) await commands.writeFile(__PERF_OUT__, JSON.stringify({ records }));
}, 300_000);
