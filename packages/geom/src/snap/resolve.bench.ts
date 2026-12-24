/**
 * What `resolveSnap` costs per frame: a 2D box move among guides and a grid, in a uniform view and one scaled apart; the
 * same with segments for guides; and a 3D box move on the ground under a perspective camera.
 * Run: `npx tsx packages/geom/src/snap/resolve.bench.ts --out <runs.jsonl> --label <what>`. Prints each item's median;
 * with `--out`, appends one record per item holding every batch's timing and the machine and its load. Past runs are in
 * `resolve.bench.runs.jsonl`.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { resolveSnap, type SnapCandidate, type SnapProblem } from './resolve';
import type { Flat, Vec } from './flat';

const BATCHES = 11;
const BATCH_MS = 60;

const corners = (dim: number): { id: string; at: Vec; role: 'box' }[] =>
  Array.from({ length: 3 ** dim }, (_, n) => ({
    id: `p${n}`, role: 'box' as const, at: Array.from({ length: dim }, (__, i) => (Math.floor(n / 3 ** i) % 3) * 20),
  }));

/** `per` guides near each probe on each axis of the plane, and the grid line either side of it. */
function scene(dim: 2 | 3, per: number, segments: boolean, toScreen: (w: Vec) => Vec): SnapProblem<null> {
  const probes = corners(dim);
  const axis = (i: number): Vec => Array.from({ length: dim }, (_, k) => (k === i ? 1 : 0));
  const candidates: SnapCandidate<null>[] = [];
  const add = (probe: string, locus: Flat, extra: Partial<SnapCandidate<null>>) =>
    candidates.push({ probe, locus, source: 's', order: candidates.length, tier: 'target', reachPx: 8, ...extra });
  for (const p of probes) {
    for (const across of [0, 1]) {
      const dirs = [axis(1 - across), ...(dim === 3 ? [axis(2)] : [])];
      const shift = (by: number): Vec => p.at.map((v, k) => (k === across ? v + by : v));
      for (let g = 0; g < per; g++) {
        const by = ((g * 7 + across * 3 + candidates.length * 5) % 13) - 6 + 0.25;
        add(p.id, { at: shift(by), dirs }, segments ? { span: dirs.map(() => [-3, 30] as const) } : {});
      }
      for (const by of [-3.5, 4.5]) add(p.id, { at: shift(by), dirs }, { tier: 'fallback', reachPx: Infinity });
    }
  }
  return { probes, input: { at: axis(-1), dirs: [axis(0), axis(1)] }, delta0: axis(-1), candidates, toScreen };
}

const perspective = ([x, y, z]: Vec): Vec => {
  const depth = (y! + 200) * 0.9 - (z! - 80) * 0.44;
  return [(400 * x!) / depth, (-400 * ((y! + 200) * 0.44 + (z! - 80) * 0.9)) / depth];
};

const ITEMS: [string, SnapProblem<null>][] = [
  ['2D, 9 probes, 2 guides each way', scene(2, 2, false, (w) => w.map((v) => v * 2))],
  ['2D, 9 probes, 6 guides each way', scene(2, 6, false, (w) => w.map((v) => v * 2))],
  ['2D scaled apart, 9 probes, 2 guides each way', scene(2, 2, false, ([x, y]) => [x! * 2, y! * 3])],
  ['2D, 9 probes, 2 segments each way', scene(2, 2, true, (w) => w.map((v) => v * 2))],
  ['3D perspective, 27 probes, 1 plane each way', scene(3, 1, false, perspective)],
  ['3D perspective, 27 probes, 1 face each way', scene(3, 1, true, perspective)],
];

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};

for (const [item, problem] of ITEMS) {
  for (let i = 0; i < 3; i++) resolveSnap(problem);
  const start = performance.now();
  resolveSnap(problem);
  const per = Math.max(1, Math.round(BATCH_MS / (performance.now() - start)));
  const us = Array.from({ length: BATCHES }, () => {
    const t = performance.now();
    for (let i = 0; i < per; i++) resolveSnap(problem);
    return ((performance.now() - t) * 1000) / per;
  });
  process.stdout.write(`${item}: ${[...us].sort((a, b) => a - b)[BATCHES >> 1]!.toFixed(0)} µs\n`);
  const out = arg('out');
  if (out) {
    appendFileSync(out, `${JSON.stringify({
      date: new Date().toISOString(), label: arg('label') ?? '', item, per, us,
      machine: { host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg(), node: process.version },
    })}\n`);
  }
}
