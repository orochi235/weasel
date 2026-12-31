/**
 * What a scene adapter's `getWorldPose` costs through `memoizeCompose`: a sweep over every node of
 * 4,040 in nested groups with nothing changing (every fold a memo hit), the same sweep after a
 * top-level group's pose is set through an op, and a 22-node scene swept 1,000 times a sample.
 *
 *   onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/world-pose.bench.ts
 *
 * One line per case as it finishes; every sample's time goes to one JSON file under `$WEASEL_PERF_OUT`.
 */
import { it } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import { createScene, sceneToAdapter } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import * as coreOps from '@weasel-js/core/ops';

type Pose = { x: number; y: number; width: number; height: number };
const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const SAMPLES = 300;
const WARMUP = 30;
const CASES = 3;
const records: Record<string, unknown>[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const quantile = (xs: readonly number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * q)] ?? NaN;

/** `top` groups of `mid` groups of `leaves` marks, every pose a frame. */
function nestedScene(top: number, mid: number, leaves: number) {
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const ids: NodeId[] = [];
  const tops: NodeId[] = [];
  const pose = (i: number): Pose => ({ x: (i % 7) * 13, y: (i % 5) * 11, width: 100, height: 100 });
  for (let t = 0; t < top; t++) {
    const tg = scene.add({ kind: 'group', layer: 'main', pose: pose(t), data: {} });
    tops.push(tg);
    ids.push(tg);
    for (let m = 0; m < mid; m++) {
      const mg = scene.add({ kind: 'group', layer: 'main', pose: pose(m), data: {}, parent: tg });
      ids.push(mg);
      for (let l = 0; l < leaves; l++) {
        ids.push(scene.add({ kind: 'mark', layer: 'main', pose: pose(l), data: {}, parent: mg }));
      }
    }
  }
  return { scene, adapter: sceneToAdapter(scene), ids, tops };
}

function report(name: string, times: number[], extra: Record<string, unknown>): void {
  records.push({ case: name, unit: 'ms', times, ...extra });
  const line = `median ${median(times).toFixed(4).padStart(9)} ms  p10 ${quantile(times, 0.1).toFixed(4).padStart(9)}  p90 ${quantile(times, 0.9).toFixed(4).padStart(9)}`;
  console.log(`${String(records.length).padStart(2)}/${CASES}  ${name.padEnd(36)} ${line}  ${JSON.stringify(extra)}`);
}

function sample(run: () => void, prepare?: (i: number) => void): number[] {
  const times: number[] = [];
  for (let i = 0; i < WARMUP + SAMPLES; i++) {
    prepare?.(i);
    const t0 = performance.now();
    run();
    const dt = performance.now() - t0;
    if (i >= WARMUP) times.push(dt);
  }
  return times;
}

let sink = 0;
const sweep = (adapter: { getWorldPose(id: string): Pose }, ids: readonly string[]) => {
  for (const id of ids) sink += adapter.getWorldPose(id).x;
};

function unchanged(): void {
  const { adapter, ids } = nestedScene(40, 10, 9);
  report('4,040 nodes, nothing changed', sample(() => sweep(adapter, ids)), { nodes: ids.length });
}

function afterEdit(): void {
  const { adapter, ids, tops } = nestedScene(40, 10, 9);
  const edit = (i: number) => {
    const id = tops[i % tops.length] as NodeId;
    const from = adapter.getPose(id) as Pose;
    coreOps.setPose({ id, from, to: { ...from, x: from.x + 1 } }).apply(adapter);
  };
  report('4,040 nodes, one top group set by op', sample(() => sweep(adapter, ids), edit), { nodes: ids.length, movedPerSample: 1 + 10 + 90 });
}

function small(): void {
  const { adapter, ids } = nestedScene(2, 2, 4);
  report('22 nodes, 1,000 sweeps', sample(() => { for (let k = 0; k < 1000; k++) sweep(adapter, ids); }), { nodes: ids.length, sweepsPerSample: 1000 });
}

it('getWorldPose through the compose memo', () => {
  let sha = 'unknown';
  try { sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
  const machine = { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
  unchanged();
  afterEdit();
  small();
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `world-pose-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-world-pose-bench/1', machine, samples: SAMPLES, records, sink }, null, 1));
  console.log(`wrote ${file}`);
}, 600_000);
