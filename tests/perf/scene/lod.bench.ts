/**
 * What level of detail costs and buys on the CPU: the time to build a frame's commands
 * (`buildSceneViewCommands`, culled) for scenes with no ladders, where it can only add overhead, and
 * for 100k nodes in 1000 groups each about 10 px on screen, collapsed below 24 px. The scenes with no ladders are
 * drawn as the main canvas's scene layer, a detached view and a render worker each draw them; then a large diagram and
 * a chart of many values, whose kinds declare ladders, from afar and from near.
 *
 * Run on the fleet as a perf job, one at a time:
 *   onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/lod.bench.ts
 * It prints a line per case as it finishes and writes every raw time to one JSON file under
 * `$WEASEL_PERF_OUT` (default `tests/perf/results/`). It reads only what the merge-base before level
 * of detail had, so the same file measures both sides: there the `lod` argument is ignored and the
 * grouped scene draws in full. Both sides of a change by turns, on one node: `tests/perf/ab.mjs` with
 * `--packages core,diagram,plot`.
 */
import { it } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import * as core from '@weasel-js/core';
import { diagramScene, registerDiagramShape, withDiagramRegistry, type DiagramData } from '@weasel-js/diagram';
import * as plot from '@weasel-js/plot';
import { WeaselRenderer } from '@weasel-js/renderer';
import { buildSceneLayer } from '../../../packages/core/src/canvas/sceneSlot/buildSceneLayer';
import { sceneViewFrame } from '../../../packages/core/src/canvas/sceneView/sceneViewRender';
import { wireSceneSlotToScene } from '../../../packages/core/src/canvas/sceneSlot/sceneSlotWiring';
import { createFrameWriter } from '../../../packages/core/src/canvas/renderWorker/wire/frameWriter';
import { hostSceneRender } from '../../../packages/core/src/canvas/renderWorker/worker/serveSceneRender';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { flatGrid, nestedGrid, sceneOf, type BenchScene } from './visibilityScenes';

type View = { x: number; y: number; scale: { x: number; y: number } };

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const WARMUP = 30;
const FRAMES = Number(process.env.LOD_FRAMES ?? 200);
const hasLod = typeof (core as { createLodState?: unknown }).createLodState === 'function';

const records: Record<string, unknown>[] = [];
const fmt = (v: number) => v.toFixed(3).padStart(9);
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const TOTAL = 22;
let step = 0;

function report(name: string, times: readonly number[], extra: Record<string, unknown> = {}): void {
  step++;
  records.push({ case: name, unit: 'ms', times, ...extra });
  console.log(`${String(step).padStart(2)}/${TOTAL}  ${name.padEnd(52)} median ${fmt(median(times))} ms  n=${String(times.length).padStart(3)}`);
}

type Lod = { options?: { collapseBelowPx?: number }; state?: unknown };

function frame(scene: BenchScene, view: View, w: number, h: number, lod?: Lod): number {
  const t0 = performance.now();
  (core.buildSceneViewCommands as (...a: unknown[]) => unknown)(scene, view, core.defaultDrawOne, undefined, undefined, undefined, undefined,
    { width: w, height: h, dpr: 1, paintBounds: core.defaultPaintBounds }, 1, view, lod);
  return performance.now() - t0;
}

function frames(scene: BenchScene, viewAt: (i: number) => View, w: number, h: number, lod?: Lod): number[] {
  for (let i = 0; i < WARMUP; i++) frame(scene, viewAt(i), w, h, lod);
  const out: number[] = [];
  for (let i = 0; i < FRAMES; i++) out.push(frame(scene, viewAt(i), w, h, lod));
  return out;
}

const still: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const PORT = 316;
const panning = (i: number): View => {
  const span = 3160 - PORT;
  return { x: ((i * 397) % span), y: ((i * 211) % span), scale: { x: 1, y: 1 } };
};

/** 1000 groups of 100 rects, 40 × 25 groups 10 world units wide at a pitch of 12. */
function groupedScene(): BenchScene {
  const specs: Record<string, unknown>[] = [];
  let n = 0;
  for (let gy = 0; gy < 25; gy++) {
    for (let gx = 0; gx < 40; gx++) {
      const id = `g${n++}`;
      specs.push({ id, kind: 'group', layer: 'main', pose: { x: gx * 12, y: gy * 12, width: 10, height: 10 }, data: {} });
      for (let k = 0; k < 100; k++) {
        specs.push({
          id: `m${n++}`, kind: 'mark', layer: 'main', parent: id,
          pose: { x: (k % 10), y: Math.floor(k / 10), width: 0.6, height: 0.6 }, data: { shape: 'rect' },
        });
      }
    }
  }
  return sceneOf(specs as never);
}

/** A view of `scene`, drawing one frame a call, as each kind of view the kit has draws it, culled and with a record of its
 *  own, its layer asked for no tiles. A worker's frame is its whole answer to the page's message, less the GL. */
const VIEWS: Record<string, (scene: BenchScene, w: number, h: number) => (view: View) => void> = {
  main: (scene, w, h) => {
    const slot = { drawOne: core.defaultDrawOne, cull: true, paintBounds: core.defaultPaintBounds };
    const wired = wireSceneSlotToScene(slot as never, scene as never, undefined, undefined, core.createLodState());
    const layer = buildSceneLayer(wired as never, core.sceneToAdapter(scene) as never, undefined, () => null, { id: 'scene:main', forLayer: 'main' });
    return (view) => { layer.draw(null, view, { width: w, height: h, dpr: 1 }); };
  },
  detached: (scene, w, h) => {
    const state = core.createLodState();
    return (view) => {
      sceneViewFrame({
        scene, view, width: w, height: h, dpr: 1, drawOne: core.defaultDrawOne, cull: true,
        lod: { state, clock: { now: performance.now(), reducedMotion: () => false } },
      } as never);
    };
  },
  worker: (scene, w, h) => {
    WeaselRenderer.prototype.render = () => {};
    let listen: (e: MessageEvent) => void = () => {};
    hostSceneRender({ postMessage: () => {}, addEventListener: (_type, fn) => { listen = fn; } });
    const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => createGLRecorder().gl });
    listen({ data: { type: 'init', canvas, width: w, height: h, dpr: 1 } } as never);
    const writer = createFrameWriter();
    let id = 0;
    return (view) => {
      listen({ data: { ...writer.write({ scene: scene as never, view: { ...view }, width: w, height: h, dpr: 1, cull: true }), id: ++id, at: { time: 0 } } } as never);
    };
  },
};

function viewFrames(draw: (view: View) => void, viewAt: (i: number) => View, n = FRAMES): number[] {
  for (let i = 0; i < WARMUP; i++) draw(viewAt(i));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const view = viewAt(i);
    const t0 = performance.now();
    draw(view);
    out.push(performance.now() - t0);
  }
  return out;
}

/** 1000 containers of ten boxes each, 40 × 25 of them 260 units wide at a pitch of 300. */
function largeDiagram(): BenchScene {
  const nodes: Record<string, unknown>[] = [];
  const containers: Record<string, unknown>[] = [];
  for (let c = 0; c < 1000; c++) {
    const x = (c % 40) * 300, y = Math.floor(c / 40) * 240;
    const members = Array.from({ length: 10 }, (_, k) => `n${c}-${k}`);
    members.forEach((id, k) => nodes.push({ id, lines: [`Step ${k}`], at: { x: x + 8 + (k % 3) * 82, y: y + 40 + Math.floor(k / 3) * 38 } }));
    containers.push({ id: `c${c}`, role: 'container', label: `Service ${c}`, box: { x, y, width: 260, height: 200 }, members });
  }
  const specs = diagramScene({ nodes, edges: [], containers } as unknown as DiagramData, { layout: 'none' });
  return core.createScene({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), historyLimit: 50, initial: specs as never }) as unknown as BenchScene;
}

const measure = (text: string) => ({ width: text.length * 7, height: 14 });

/** A chart of a bar and a line series over `n` categories, 1000 units wide. */
function chartOf(n: number): BenchScene {
  const values = (k: number) => Array.from({ length: n }, (_, i) => 50 + 40 * Math.sin((i * k) / n));
  const data = { kind: 'xychart', x: { kind: 'range', min: 0, max: n }, series: [{ kind: 'bar', values: values(9) }, { kind: 'line', values: values(14) }] };

  const specs = plot.plotSpecs(data as never, { box: { x: 0, y: 0, width: 1000, height: 400 }, measure });
  (plot as { registerPlotShape?: (o: unknown) => void }).registerPlotShape?.({ measure });
  return core.createScene({ systemLayers: [{ id: 'main' }], historyLimit: 50, initial: specs as never }) as unknown as BenchScene;
}

/** A still view at `scale`, as the main canvas's layer draws it. */
const atScale = (scene: BenchScene, scale: number, w: number, h: number, n?: number) =>
  viewFrames(VIEWS.main!(scene, w, h), () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }), n);

function machine(): Record<string, unknown> {
  let sha = 'unknown';
  try {
    sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch { /* not a checkout */ }
  return { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
}

it('level of detail: frame cost with and without ladders', () => {
  const started = machine();
  console.log(`level of detail ${hasLod ? 'present' : 'absent'} at ${String(started.sha)} on ${String(started.host)}`);
  for (const n of [1000, 10000]) {
    const side = Math.round(Math.sqrt(n));
    report(`no ladders: ${n} all on screen`, frames(flatGrid(side, side, 1000 / side).scene, () => still, 1000, 1000), { n });
  }
  report('no ladders: 100k nested, 1% on screen', frames(nestedGrid().scene, panning, PORT, PORT), { n: 100_000 });
  const grouped = groupedScene();
  const collapse = { options: { collapseBelowPx: 24 }, ...(hasLod ? { state: (core as unknown as { createLodState: () => unknown }).createLodState() } : {}) };
  report('100k in 1000 groups at 10 px, collapse below 24', frames(grouped, () => still, 480, 300, collapse), { n: 101_000 });
  report('100k in 1000 groups at 10 px, no collapse', frames(grouped, () => still, 480, 300), { n: 101_000 });
  report('1000 rects alone, all on screen', frames(flatGrid(40, 25, 12).scene, () => still, 480, 300), { n: 1000 });
  for (const [name, viewOf] of Object.entries(VIEWS)) {
    for (const n of [1000, 10000]) {
      const side = Math.round(Math.sqrt(n));
      report(`${name} view, no ladders: ${n} all on screen`, viewFrames(viewOf(flatGrid(side, side, 1000 / side).scene, 1000, 1000), () => ({ ...still })), { n });
    }
    report(`${name} view, no ladders: 100k nested, 1% on screen`, viewFrames(viewOf(nestedGrid().scene, PORT, PORT), panning), { n: 100_000 });
  }
  registerDiagramShape();
  const diagram = largeDiagram();
  // 260 units a container: 8 px, 39 px and 260 px.
  report('diagram: 1000 containers at 8 px', atScale(diagram, 0.03, 1280, 800, 60), { n: 22_000 });
  report('diagram: 1000 containers at 39 px', atScale(diagram, 0.15, 1800, 900, 60), { n: 22_000 });
  report('diagram: 20 containers at 260 px', atScale(diagram, 1, 1280, 800), { n: 22_000 });
  report('chart: 40k values at 0.05 px', atScale(chartOf(20_000), 1, 1000, 400, 60), { n: 40_000 });
  // A zoom crossing a bin size each frame: past the two kept, each bins every value again. Three sizes, as many zooms as
  // the visibility index keeps trees for, so no frame rebuilds one.
  const dense = VIEWS.main!(chartOf(20_000), 1000, 400);
  const octave = (i: number): View => { const s = 2 ** -(i % 3); return { x: 0, y: 0, scale: { x: s, y: s } }; };
  report('chart: 40k values, a new bin size each frame', viewFrames(dense, octave, 60), { n: 40_000 });
  report('chart: 200 values at 10 px', atScale(chartOf(100), 1, 1000, 400), { n: 200 });
  report('chart: 4k values at 0.5 px', atScale(chartOf(2000), 1, 1000, 400), { n: 4000 });
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `lod-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-lod-bench/1', started, ended: machine(), lod: hasLod, frames: FRAMES, records }, null, 1));
  console.log(`wrote ${file}`);
}, 3_600_000);
