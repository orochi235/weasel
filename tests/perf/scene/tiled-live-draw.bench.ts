/**
 * What drawing a canvas's scene layers costs on the CPU where a change to `drawLayers`' cache or a scene snapshot's
 * copy could move it: tiled scene layers drawn live with no tile host (a tiled layer with a `damage` is drawn afresh
 * there, never kept by its `deps`), the same untiled (kept by its deps), a small scene, an edit then a frame, and a
 * snapshot of node data (`toJSON`, whose copy keeps cycles). Memory: the heap a frame loop and kept snapshots hold.
 *
 * Run on the fleet, both sides of a change in one job (`tests/perf/ab.mjs`):
 *   onto do --kind bench --solo --out tiled-ab -- node tests/perf/ab.mjs --base <sha> --packages core --out tiled-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/tiled-live-draw.bench.ts
 *
 * It writes its raw times as JSON to `$WEASEL_PERF_OUT`, and reads only what both sides of scour fix 1857 have.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { dirname } from 'node:path';
import { createScene } from '../../../packages/core/src/core/scene/scene';
import type { NodeId } from '../../../packages/core/src/core/scene/types';
import { buildSceneLayers } from '../../../packages/core/src/canvas/sceneSlot/buildSceneLayer';
import { sceneToAdapter } from '../../../packages/core/src/canvas/sceneAdapter/sceneAdapter/sceneAdapter';
import { createSceneLayerStamps } from '../../../packages/core/src/canvas/sceneView/sceneLayerStamps';
import { drawLayers, type LayerCommandCache, type RenderLayer } from '../../../packages/core/src/core/layers/render';

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results/tiled-live-draw.json';
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 1200, height: 800, dpr: 1 };
const FILL = { paint: { kind: 'solid', color: '#336699' } };
type Pose = { x: number; y: number; width: number; height: number };
type Data = Record<string, unknown>;

const records: { case: string; unit: 'ms' | 'bytes'; times: number[] }[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const gc = () => (globalThis as { gc?: () => void }).gc?.();
const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };

function record(name: string, unit: 'ms' | 'bytes', times: number[]): void {
  records.push({ case: name, unit, times });
  console.log(`${name.padEnd(60)} median ${median(times).toFixed(unit === 'ms' ? 4 : 0).padStart(12)} ${unit}  n=${times.length}`);
}

/** `n` marks on one layer, each with data `nested` levels deep. */
function sceneOf(n: number, nested = 0) {
  const side = Math.ceil(Math.sqrt(n));
  const deep = (level: number): Data => (level === 0 ? { shape: 'rect', fill: FILL } : { level, stops: [{ at: 0 }, { at: 1 }], inner: deep(level - 1) });
  const specs = Array.from({ length: n }, (_, i) => ({
    id: `m${i}` as NodeId, kind: 'mark' as const, layer: 'main' as const,
    pose: { x: (i % side) * 12, y: Math.floor(i / side) * 12, width: 8, height: 8 }, data: deep(nested),
  }));
  return createScene<Data, 'main', Pose>({ systemLayers: [{ id: 'main' }], initial: specs as never });
}

const drawOne = (_n: unknown, p: Pose) => [{ kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, fill: FILL }];

function layersOf(scene: ReturnType<typeof sceneOf>, tiled: boolean): RenderLayer<unknown>[] {
  const cfg = { drawOne, stampOf: createSceneLayerStamps(scene), ...(tiled ? { tiles: { main: { damage: { since: () => [] } } } } : {}) };
  return buildSceneLayers(cfg as never, sceneToAdapter(scene) as never, () => null, () => null).map(({ layer }) => layer);
}

/** Per-frame times of `frames` frames drawn with one command cache, as a canvas draws them, after `warm`. */
function frames(layers: RenderLayer<unknown>[], count: number, between?: (i: number) => void, warm = 10): number[] {
  const cache: LayerCommandCache = new Map();
  const times: number[] = [];
  for (let i = 0; i < count + warm; i++) {
    between?.(i);
    const t0 = performance.now();
    drawLayers(layers, null, {}, undefined, VIEW, DIMS, cache);
    if (i >= warm) times.push(performance.now() - t0);
  }
  return times;
}

it('tiled live draw, small scenes, the edit path, snapshots and memory', () => {
  const big = sceneOf(2000);
  record('tiled scene layer, no tile host, 2000 nodes: frame', 'ms', frames(layersOf(big, true), 120));
  record('untiled scene layer, 2000 nodes: frame (kept by deps)', 'ms', frames(layersOf(big, false), 400));
  const small = sceneOf(10);
  record('tiled scene layer, no tile host, 10 nodes: frame', 'ms', frames(layersOf(small, true), 2000, undefined, 200));
  record('untiled scene layer, 10 nodes: frame', 'ms', frames(layersOf(small, false), 2000, undefined, 200));

  const edited = sceneOf(500);
  const tiledEdit = layersOf(edited, true);
  record('tiled, no tile host, 500 nodes: an edit then a frame', 'ms',
    frames(tiledEdit, 200, (i) => edited.update(`m${i % 500}` as NodeId, { data: { shape: 'rect', fill: FILL, n: i } })));
  const editedPlain = sceneOf(500);
  const plainEdit = layersOf(editedPlain, false);
  record('untiled, 500 nodes: an edit then a frame', 'ms',
    frames(plainEdit, 200, (i) => editedPlain.update(`m${i % 500}` as NodeId, { data: { shape: 'rect', fill: FILL, n: i } })));

  const flat = sceneOf(2000);
  const nested = sceneOf(2000, 4);
  const snap = (s: ReturnType<typeof sceneOf>, count: number) => {
    const times: number[] = [];
    for (let i = 0; i < count + 5; i++) {
      const t0 = performance.now();
      s.toJSON();
      if (i >= 5) times.push(performance.now() - t0);
    }
    return times;
  };
  record('toJSON, 2000 nodes, flat data', 'ms', snap(flat, 60));
  record('toJSON, 2000 nodes, data 4 levels deep', 'ms', snap(nested, 60));

  // Memory: what 20 kept snapshots hold, and what a frame loop leaves held.
  const before = heap();
  const kept = Array.from({ length: 20 }, () => nested.toJSON());
  record('heap held by 20 toJSON snapshots, 2000 nodes, deep data', 'bytes', [heap() - before]);
  void kept.length;
  const loopBefore = heap();
  const layers = layersOf(big, true);
  frames(layers, 60);
  record('heap held after 60 tiled live frames, 2000 nodes', 'bytes', [heap() - loopBefore]);
  void layers.length;

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ host: hostname(), cores: cpus().length, load: loadavg(), records }, null, 2));
}, 600_000);
