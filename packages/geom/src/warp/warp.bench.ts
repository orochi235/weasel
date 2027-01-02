/**
 * What a pin warp costs a frame, whole and split into the solve and the refit, what its first frame costs, and what
 * placing points off the shape does. `refitMs` includes the lazy interpolation ordinates by using a fresh map.
 * Older refit records exclude those ordinates. `frameMs` includes map construction and refitting.
 * The cases are two hard shapes from `foldCases` and an easy star. Run on the fleet:
 * `onto do --kind bench -- npx tsx packages/geom/src/warp/warp.bench.ts --label <what changed>`.
 * Prints each case as it finishes and appends every run's raw timings, with
 * the machine and its load, to `warp.bench.runs.jsonl` beside this file.
 *
 * A record's `sha` is the commit measured, or null when the tree was not one;
 * `benchTree` in `scripts/lib/bench-tree.mjs` says how it is decided. A sync
 * that lands mid-run voids the rest.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { benchTree } from '../../../../scripts/lib/bench-tree.mjs';
import { treeReport, treeStamp } from '../../../../scripts/lib/fleet-tree.mjs';
import type { PolygonPath } from '../path';
import { PathBuilder } from '../paths/builder';
import { pathToAnchors } from '../paths/anchors';
import { boundsOfPath } from '../paths/bounds';
import { createArapSolver, type ArapStage } from './arap';
import { barS, discSquash, type FoldCase } from './foldCases';
import { pinTargets, pinWarpMap } from './pinWarp';
import { pinWarpMesh } from './pinWarpMesh';
import { warpPath } from './warpPath';

const SOLVES = 60;
const REFITS = 30;
const WARMUP = 5;

function star(): PolygonPath {
  const b = new PathBuilder();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 ? 60 : 180;
    const x = 200 + r * Math.cos(a), y = 200 + r * Math.sin(a);
    if (i === 0) b.moveTo(x, y);
    else b.curveTo(x - 10, y - 10, x + 10, y + 10, x, y);
  }
  return b.close().build();
}

const starPull: FoldCase = {
  name: 'star pull',
  shape: star(),
  pins: [{ x: 200, y: 200 }, { x: 380, y: 200 }, { x: 200, y: 380 }, { x: 60, y: 200 }]
    .map((p, i) => ({ from: p, to: i === 1 ? { x: p.x + 20, y: p.y - 20 } : p })),
  outline: () => [],
};

function timed(count: number, run: () => void): number[] {
  for (let i = 0; i < WARMUP; i++) run();
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t0 = performance.now();
    run();
    out.push(performance.now() - t0);
  }
  return out;
}

function solveCase(c: FoldCase) {
  const mesh = pinWarpMesh(c.shape, c.pins.map((p) => p.from));
  const { pinned, targets } = pinTargets(mesh, c.pins);
  const solver = createArapSolver(mesh, pinned);
  const rounds: Partial<Record<ArapStage, number>> = {};
  solver.solve(targets, { trace: (s) => { rounds[s.stage] = Math.max(rounds[s.stage] ?? 0, s.round); } });
  return { vertices: mesh.vertices.length / 2, rounds, solveMs: timed(SOLVES, () => solver.solve(targets)) };
}

function refitCase(c: FoldCase) {
  const map = pinWarpMap(c.shape, c.pins);
  const anchors = pathToAnchors(warpPath(c.shape, map)).anchors.reduce((n, a) => n + a.length, 0);
  const refitMs: number[] = [], frameMs: number[] = [];
  for (let run = 0; run < WARMUP + REFITS; run++) {
    const frameStart = performance.now();
    const fresh = pinWarpMap(c.shape, nudged(c, 0.1 * (run % 5)));
    const start = performance.now();
    warpPath(c.shape, fresh);
    const end = performance.now();
    if (run >= WARMUP) {
      refitMs.push(end - start);
      frameMs.push(end - frameStart);
    }
  }
  return { anchors, refitMs, frameMs };
}

const nudged = ({ pins }: FoldCase, by: number) =>
  pins.map((p, i) => (i === 1 ? { from: p.from, to: { x: p.to.x + by, y: p.to.y - by } } : p));

/** `firstMs` meshes, solves, looks up every sample, and refits. */
function firstCase(c: FoldCase) {
  return { firstMs: timed(REFITS, () => warpPath(c.shape, pinWarpMap({ ...c.shape }, c.pins))) };
}

/** `offMs` places 2,500 points spread over nine times the shape's box, each looked up anew. */
function offCase(c: FoldCase) {
  const box = boundsOfPath(c.shape);
  const maps = Array.from({ length: WARMUP + REFITS }, () => pinWarpMap({ ...c.shape }, c.pins));
  return {
    offMs: timed(REFITS, () => {
      const map = maps.pop()!;
      for (let i = 0; i < 2500; i++) {
        map({ x: box.x + box.width * ((i % 50) * 0.06 - 1), y: box.y + box.height * (Math.floor(i / 50) * 0.06 - 1) });
      }
    }),
  };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const fmt = (v: number) => v.toFixed(2).padStart(7);

const labelAt = process.argv.indexOf('--label');
const label = labelAt >= 0 ? process.argv[labelAt + 1] : '';
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const runs = fileURLToPath(new URL('./warp.bench.runs.jsonl', import.meta.url));
const { stamp, check: armed, head, dirty, sha } = benchTree(ROOT, process.env, runs);
if (armed.armed && armed.problems.length > 0) {
  process.stderr.write(`${treeReport(armed).text}\n`);
  process.exit(1);
}
const machine = { host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg() };
const cases = [discSquash, barS, starPull];

cases.forEach((c, i) => {
  const solve = solveCase(c);
  const refit = refitCase(c);
  const first = firstCase(c);
  const off = offCase(c);
  if (treeStamp(ROOT) !== stamp) {
    process.stderr.write(`the tree changed during the run (${stamp} → ${treeStamp(ROOT)}); nothing from ${c.name} on is recorded\n`);
    process.exit(1);
  }
  const record = { date: new Date().toISOString(), label, sha, head, dirty, machine, case: c.name, ...solve, ...refit, ...first, ...off };
  appendFileSync(runs, JSON.stringify(record) + '\n');
  process.stdout.write(
    `${i + 1}/${cases.length} ${c.name.padEnd(11)} ${String(solve.vertices).padStart(4)} vertices  `
    + `injective ${String(solve.rounds.injective ?? 0).padStart(3)} rounds  solve ${fmt(median(solve.solveMs))} ms  `
    + `refit ${fmt(median(refit.refitMs))} ms  ${String(refit.anchors).padStart(3)} anchors  `
    + `first ${fmt(median(first.firstMs))} ms  frame ${fmt(median(refit.frameMs))} ms  off ${fmt(median(off.offMs))} ms\n`,
  );
});
