/**
 * What a frame of ghosts costs on the CPU: the two ghost layers' `draw`, for a drag and for nodes leaving. Every case
 * draws the same thing whichever side it runs on: marks on one layer, no level of detail, nothing consumed, no paint
 * over children.
 *
 * Run on the fleet as a perf job, one at a time:
 *   onto do --kind bench --solo -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/ghost.bench.ts
 * It prints a line per case as it finishes and writes every raw time to one JSON file under `$WEASEL_PERF_OUT` (default
 * `tests/perf/results/`).
 */
import { it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import { defaultDrawOne } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useDepartureGhostLayer } from 'canvas/SceneCanvas/useDepartureGhostLayer';
import { usePreviewGhostLayer } from 'canvas/SceneCanvas/usePreviewGhostLayer';
import { wireSceneSlotToScene } from 'canvas/sceneSlot/sceneSlotWiring';
import { flatGrid, sceneOf, type BenchScene, type Pose } from './visibilityScenes';

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const FRAMES = Number(process.env.GHOST_FRAMES ?? 200);
const WARMUP = 40;
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 1000, height: 1000, dpr: 1 };
/** The cases to run, by a part of their names. */
const ONLY = process.env.GHOST_ONLY?.split(',');

const records: Record<string, unknown>[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const TOTAL = 11;
let step = 0;

/** Time `draw(i)` once a frame, or `reps` times a frame where one is too short to time. */
function time(name: string, n: number, draw: (i: number) => unknown, reps = 1): void {
  step++;
  if (ONLY && !ONLY.some((o) => name.includes(o))) return;
  for (let i = 0; i < WARMUP * reps; i++) draw(i);
  const times: number[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const t0 = performance.now();
    for (let r = 0; r < reps; r++) draw(f + r);
    times.push((performance.now() - t0) / reps);
  }
  records.push({ case: name, unit: 'ms', n, times });
  console.log(`${String(step).padStart(2)}/${TOTAL}  ${name.padEnd(48)} median ${median(times).toFixed(4).padStart(9)} ms  n=${times.length}`);
}

const slotOf = (scene: BenchScene) => wireSceneSlotToScene({ drawOne: defaultDrawOne as never }, scene) as never;

/** A drag of `ids`, the pointer somewhere new each frame, or held where it is. */
function drag(scene: BenchScene, ids: readonly NodeId[], held = false): (i: number) => unknown {
  const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: slotOf(scene) }));
  const base = new Map<string, Pose>(ids.map((id) => [id, scene.get(id)!.pose]));
  let dx = 0;
  const source = {
    previewIds: () => ids,
    previewPose: (id: string) => {
      const p = base.get(id);
      return p === undefined ? null : held ? p : { ...p, x: p.x + dx };
    },
  };
  const data = { getPreviewSources: () => [source] };
  return (i) => {
    dx = i % 50;
    return result.current.draw(data, VIEW, DIMS);
  };
}

/** Everything `ids` are the tops of, removed and leaving: half faded, or each at a fade of its own. */
function leaving(scene: BenchScene, ids: readonly NodeId[], staggered = false): () => unknown {
  const gone: { pose: Pose }[] = [];
  const off = scene.onPoseWrite((_writes, removed) => { gone.push(...removed); });
  scene.batch('remove', () => { for (const id of ids) scene.remove(id); });
  off();
  const shown = gone.map((removal, i) => ({ removal, pose: removal.pose, alpha: staggered ? (i + 1) / (gone.length + 1) : 0.5 }));
  const departures = { shown: () => shown };
  const { result } = renderHook(() => useDepartureGhostLayer({ scene, sceneSlot: slotOf(scene), departures: departures as never }));
  return () => result.current.draw(undefined, VIEW, DIMS);
}

/** One group of `n` marks, 100 to a row, drawing `copies` copies of them. */
function grouped(n: number, copies = 0): { scene: BenchScene; group: NodeId; marks: NodeId[] } {
  const group = 'g' as NodeId;
  const marks = Array.from({ length: n }, (_, i) => `m${i}` as NodeId);
  const shifts = Array.from({ length: copies }, (_, k) => [1, 0, 0, 1, 20 * (k + 1), 0]);
  const scene = sceneOf([
    { id: group, kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1000, height: 1000 }, data: {}, ...(copies > 0 ? { copiesFromPose: () => shifts } : {}) },
    ...marks.map((id, i) => ({
      id, kind: 'mark', layer: 'main', parent: group, data: { shape: 'rect' },
      pose: { x: (i % 100) * 10, y: Math.floor(i / 100) * 10, width: 6, height: 6 },
    })),
  ] as never);
  return { scene, group, marks };
}

function machine(): Record<string, unknown> {
  let sha = 'unknown';
  try {
    sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch { /* not a checkout */ }
  return { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
}

it('ghosts: what a frame of them costs', () => {
  const started = machine();
  console.log(`ghosts at ${String(started.sha)} on ${String(started.host)}`);
  const flat = flatGrid(100, 100);
  time('drag 1 root', 1, drag(flat.scene, flat.ids.slice(0, 1)), 200);
  time('drag 1000 roots', 1000, drag(flat.scene, flat.ids.slice(0, 1000)), 4);
  time('drag 10000 roots', 10_000, drag(flat.scene, flat.ids));
  time('hold 10000 roots still', 10_000, drag(flat.scene, flat.ids, true));
  const big = grouped(10_000);
  time('drag a group of 10000', 10_000, drag(big.scene, [big.group]));
  const copying = grouped(100, 64);
  time('drag a group of 100 with 64 copies', 100, drag(copying.scene, [copying.group]), 10);
  time('drag 100 roots under 64 copies', 100, drag(copying.scene, copying.marks), 10);
  time('1000 nodes leaving', 1000, leaving(flat.scene, flat.ids.slice(0, 1000)), 4);
  time('1000 nodes leaving one after another', 1000, leaving(flat.scene, flat.ids.slice(1000, 2000), true), 4);
  time('a group of 10000 leaving', 10_000, leaving(big.scene, [big.group]));
  time('a group of 100 with 64 copies leaving', 100, leaving(copying.scene, [copying.group]), 10);
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `ghost-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-ghost-bench/1', started, ended: machine(), frames: FRAMES, records }, null, 1));
  console.log(`wrote ${file}`);
}, 3_600_000);
