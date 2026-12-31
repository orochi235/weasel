/**
 * What `collapseBelowPx` costs on a paged document: the guide's Chapter 36 large document (10 pages of 50 groups of 100
 * boxes, 50,510 nodes), drawn as the main canvas's scene layer, culled and collapsing groups below 96 px as Stoat does.
 * The overview fits every page into 240 px, where each page is under the threshold; the main canvas at 11% has one page
 * over it and its groups under it; the last case asks the walk for a rung for every node, for its overhead per node.
 *
 * Run on the fleet as a perf job, one at a time, both sides on one node:
 *   onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/lod-pages.bench.ts
 * It prints a line per case and writes every raw time to one JSON file under `$WEASEL_PERF_OUT` (default
 * `tests/perf/results/`).
 */
import { it } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import * as core from '@weasel-js/core';
import { asNodeId, createPageRun, createScene, pageRunOf, type RectPose } from '@weasel-js/core';
import { buildSceneLayer } from '../../../packages/core/src/canvas/sceneSlot/buildSceneLayer';
import { wireSceneSlotToScene } from '../../../packages/core/src/canvas/sceneSlot/sceneSlotWiring';
import { createLodWalk } from '../../../packages/core/src/canvas/lod/lodWalk';

type View = { x: number; y: number; scale: { x: number; y: number } };

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const WARMUP = 30;
const FRAMES = Number(process.env.LOD_FRAMES ?? 200);
const COLLAPSE = 96;

const records: Record<string, unknown>[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;

function report(name: string, times: readonly number[], extra: Record<string, unknown> = {}): void {
  records.push({ case: name, unit: 'ms', times, ...extra });
  console.log(`${name.padEnd(56)} median ${median(times).toFixed(3).padStart(9)} ms  n=${times.length}  ${JSON.stringify(extra)}`);
}

/** The large document's layout, as `apps/guide-stoat/src/steps/36-large/large.ts` builds it. */
const GROUP = { width: 16 + 9 * 44 + 36, height: 16 + 9 * 32 + 24 };
const PAGE = { width: 48 + 9 * 480 + GROUP.width, height: 48 + 4 * 360 + GROUP.height };

function largeDocument() {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], historyLimit: 50 });
  const pages = Array.from({ length: 10 }, (_, p) => ({ id: `page-${p + 1}`, ...PAGE }));
  scene.untracked(() => scene.batch('Large document', () => {
    createPageRun(scene, pages, { layer: 'main', pasteboard: true });
    for (let p = 0; p < 10; p++) {
      for (let k = 0; k < 50; k++) {
        const group = scene.add({
          id: asNodeId(`g-${p}-${k}`), parent: asNodeId(pages[p]!.id), kind: 'group', layer: 'main',
          pose: { x: 24 + (k % 10) * 480, y: 24 + Math.floor(k / 10) * 360, ...GROUP },
          data: { background: { paint: { color: '#dde3ec' } } },
        });
        for (let i = 0; i < 100; i++) {
          scene.add({
            id: asNodeId(`b-${p}-${k}-${i}`), parent: group, kind: 'mark', layer: 'main',
            pose: { x: 8 + (i % 10) * 44, y: 8 + Math.floor(i / 10) * 32, width: 36, height: 24 },
            data: { fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 1 } },
          });
        }
      }
    }
  }));
  return scene;
}

function machine(): Record<string, unknown> {
  let sha = 'unknown';
  try {
    sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch { /* not a checkout */ }
  return { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
}

it('level of detail on pages: frame cost of collapseBelowPx', () => {
  const started = machine();
  console.log(`lod-pages at ${String(started.sha)} on ${String(started.host)}`);
  const scene = largeDocument();
  let visits = 0;
  const drawOne = (...a: unknown[]) => { visits++; return (core.defaultDrawOne as (...b: unknown[]) => unknown)(...a); };
  const layerOf = () => {
    const slot = { drawOne, cull: true, paintBounds: core.defaultPaintBounds, lod: { collapseBelowPx: COLLAPSE } };
    const wired = wireSceneSlotToScene(slot as never, scene as never, undefined, undefined, core.createLodState());
    return buildSceneLayer(wired as never, core.sceneToAdapter(scene) as never, undefined, () => null, { id: 'scene:main', forLayer: 'main' });
  };
  const run = scene.get(pageRunOf(scene)!)!.pose;
  const cases: [string, number, number, View][] = [];
  const fit = Math.min(240 / run.width, 180 / run.height);
  cases.push([`overview: 10 pages fit in 240 px, collapse below ${COLLAPSE}`, 240, 180, { x: run.x * fit, y: run.y * fit, scale: { x: fit, y: fit } }]);
  cases.push([`main canvas: one page at 11%, collapse below ${COLLAPSE}`, 1200, 800, { x: run.x * 0.11, y: run.y * 0.11, scale: { x: 0.11, y: 0.11 } }]);
  for (const [name, w, h, view] of cases) {
    const layer = layerOf();
    for (let i = 0; i < WARMUP; i++) layer.draw(null, view, { width: w, height: h, dpr: 1 });
    const times: number[] = [];
    let perFrame = 0;
    for (let i = 0; i < FRAMES; i++) {
      visits = 0;
      const t0 = performance.now();
      layer.draw(null, view, { width: w, height: h, dpr: 1 });
      times.push(performance.now() - t0);
      perFrame = visits;
    }
    report(name, times, { painted: perFrame, scale: view.scale.x });
  }
  // The walk's own cost: a rung for every node of the document, as at the overview's scale.
  const nodes = scene.renderOrderNodes();
  const view: View = { x: 0, y: 0, scale: { x: fit, y: fit } };
  const picks = (): number => {
    const walk = createLodWalk({ dpr: 1, options: { collapseBelowPx: COLLAPSE } });
    const t0 = performance.now();
    for (const node of nodes) walk.pick(node as never, node.pose, view as never);
    walk.end();
    return performance.now() - t0;
  };
  for (let i = 0; i < WARMUP; i++) picks();
  report(`walk.pick for each of ${nodes.length} nodes`, Array.from({ length: FRAMES }, picks), { n: nodes.length });
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `lod-pages-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-lod-pages-bench/1', started, ended: machine(), frames: FRAMES, records }, null, 1));
  console.log(`wrote ${file}`);
}, 3_600_000);
