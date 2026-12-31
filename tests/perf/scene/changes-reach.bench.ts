/**
 * What the scene's change tracking costs a frame of editing: an edit, then `changesSince` and `childrenVersion`, as a
 * renderer reads them. Cases cover scenes with nothing deriving (the climb's floor), connectors deriving from marks
 * nested in groups, readers deriving from a container through its descendants, and a container dragged with many
 * children.
 *
 * Run on the fleet, both sides of a change in one job (`tests/perf/ab.mjs`):
 *   onto do --kind bench --solo --out reach-ab -- node tests/perf/ab.mjs --base <sha> --packages core --out reach-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/changes-reach.bench.ts
 * It prints a line per case and writes every raw time to one JSON file under `$WEASEL_PERF_OUT`.
 */
import { it } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import { createScene, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const FRAMES = 300;
const WARMUP = 60;
const TOTAL = 6;

type S = Scene<object, 'main', RectPose>;
const records: Record<string, unknown>[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const box = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });
const follow = (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]): RectPose | null =>
  (deps[0] && deps[1] ? box(deps[0].pose.x, deps[1].pose.y) : null);

/** `groups` nested `depth` deep, `per` marks at the bottom of each. */
function nested(groups: number, depth: number, per: number): { scene: S; marks: NodeId[]; tops: NodeId[]; mids: NodeId[] } {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const marks: NodeId[] = [];
  const tops: NodeId[] = [];
  const mids: NodeId[] = [];
  for (let g = 0; g < groups; g++) {
    let parent = scene.add({ kind: 'group', layer: 'main', pose: box(g * 20), data: {} });
    tops.push(parent);
    for (let d = 1; d < depth; d++) parent = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: {}, parent });
    mids.push(parent);
    for (let m = 0; m < per; m++) marks.push(scene.add({ kind: 'mark', layer: 'main', pose: box(m, g), data: {}, parent }));
  }
  scene.history.clear();
  return { scene, marks, tops, mids };
}

/** Time one frame: `edit(i)` then a renderer's reads of what changed. */
function time(name: string, scene: S, edit: (i: number) => void, watch: readonly (NodeId | null)[]): void {
  let token = scene.changesSince().token;
  let reached = 0;
  const frame = (i: number): void => {
    edit(i);
    const got = scene.changesSince(token);
    token = got.token;
    if (got.ids !== 'unknown') reached += got.ids.size;
    for (const p of watch) scene.childrenVersion(p);
  };
  for (let i = 0; i < WARMUP; i++) frame(i);
  reached = 0;
  const times: number[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const t0 = performance.now();
    frame(WARMUP + f);
    times.push(performance.now() - t0);
  }
  records.push({ case: name, unit: 'ms', reached: reached / FRAMES, times });
  console.log(`${String(records.length).padStart(2)}/${TOTAL}  ${name.padEnd(56)} median ${median(times).toFixed(4).padStart(9)} ms  reached ${(reached / FRAMES).toFixed(1)}`);
}

/** Drag 20 marks a frame, as one batch. */
const drag = (scene: S, marks: readonly NodeId[]) => (i: number): void => {
  scene.batch('drag', () => {
    for (let k = 0; k < 20; k++) scene.setPose(marks[(i * 7 + k * 31) % marks.length]!, box(i % 50, k));
  });
};

function machine(): Record<string, unknown> {
  let sha = 'unknown';
  try {
    sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch { /* not a checkout */ }
  return { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
}

it('change tracking: what a frame of editing costs', () => {
  const started = machine();
  console.log(`changes-reach at ${String(started.sha)} on ${String(started.host)}`);
  {
    const { scene, marks, tops } = nested(100, 6, 20);
    time('nothing derives, 2000 marks 6 deep, drag 20', scene, drag(scene, marks), [null, tops[0]!]);
  }
  {
    const { scene, marks, tops } = nested(100, 6, 20);
    for (let e = 0; e < 1000; e++) {
      scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {}, dependsOn: [marks[(e * 13) % marks.length]!, marks[(e * 29 + 5) % marks.length]!], derivePose: follow as never });
    }
    scene.history.clear();
    time('1000 connectors over 2000 marks 6 deep, drag 20', scene, drag(scene, marks), [null, tops[0]!]);
  }
  {
    const { scene, marks, tops } = nested(20, 12, 50);
    for (let e = 0; e < 1000; e++) {
      scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {}, dependsOn: [marks[(e * 13) % marks.length]!, marks[(e * 29 + 5) % marks.length]!], derivePose: follow as never });
    }
    scene.history.clear();
    time('1000 connectors over 1000 marks 12 deep, drag 20', scene, drag(scene, marks), [null, tops[0]!]);
  }
  {
    const { scene, marks, tops } = nested(100, 6, 20);
    for (const top of tops) scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {}, dependsOn: [top, top], derivePose: follow as never });
    scene.history.clear();
    time('100 readers of a container, 2000 marks 6 deep, drag 20', scene, drag(scene, marks), [null]);
  }
  {
    const { scene, marks, mids } = nested(4, 3, 1000);
    for (let e = 0; e < 500; e++) {
      scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {}, dependsOn: [marks[(e * 13) % marks.length]!, marks[(e * 29 + 5) % marks.length]!], derivePose: follow as never });
    }
    scene.history.clear();
    const container = mids[0]!;
    time('drag a group of 1000 marks, 500 connectors', scene, (i) => scene.setPose(container, box(i % 50)), [null, container]);
  }
  {
    const { scene, marks } = nested(1, 2, 20);
    scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {}, dependsOn: [marks[0]!, marks[1]!], derivePose: follow as never });
    scene.history.clear();
    time('small scene: 20 marks, one connector, drag 20', scene, drag(scene, marks), [null]);
  }
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `changes-reach-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-changes-reach-bench/1', started, ended: machine(), frames: FRAMES, records }, null, 1));
  console.log(`wrote ${file}`);
}, 3_600_000);
