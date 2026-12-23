/**
 * What filling a path whose outlines meet costs: `tessellate` on fills of a few edges, where the resolver's
 * index is overhead, up to a map of 10,000 regions of which two touch, and stacks of one outline repeated.
 * Run on the fleet:
 * `onto do --kind bench -- npx tsx packages/geom/src/tessellate/tessellate.bench.ts --out <runs.jsonl> --label <what>`.
 * Prints each item as it finishes; with `--out`, appends one record per item holding every batch's timing and
 * the machine and its load. Past runs are in `tessellate.bench.runs.jsonl`.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import type { PolygonPath } from '../path';
import { PathBuilder } from '../paths/builder';
import { tessellate } from './tessellate';

const rect = (b: PathBuilder, x: number, y: number, w: number, h: number) =>
  b.moveTo(x, y).lineTo(x + w, y).lineTo(x + w, y + h).lineTo(x, y + h).close();

/** A star polygon of `n` points, each edge crossing about `2 * skip` others. */
function star(n: number, skip: number): PolygonPath {
  const b = new PathBuilder();
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i * skip) / n;
    if (i === 0) b.moveTo(500 + 400 * Math.cos(a), 500 + 400 * Math.sin(a));
    else b.lineTo(500 + 400 * Math.cos(a), 500 + 400 * Math.sin(a));
  }
  return b.close().build();
}

/** `n` separate regions in rows of 100, and one more sharing an edge with the first. */
function map(n: number): PolygonPath {
  const b = new PathBuilder();
  for (let i = 0; i < n; i++) rect(b, (i % 100) * 20, Math.floor(i / 100) * 20, 10, 10);
  return rect(b, 10, 0, 5, 10).build();
}

function stack(n: number): PolygonPath {
  const b = new PathBuilder();
  for (let i = 0; i < n; i++) rect(b, 0, 0, 10, 10);
  return b.build();
}

const ITEMS: { item: string; path: PolygonPath; per: number; batches: number }[] = [
  { item: 'two overlapping rects, 8 edges', path: rect(rect(new PathBuilder(), 0, 0, 10, 10), 5, 5, 10, 10).build(), per: 2000, batches: 15 },
  { item: 'star, 5 edges', path: star(5, 2), per: 2000, batches: 15 },
  { item: 'star, 31 edges', path: star(31, 4), per: 200, batches: 15 },
  { item: 'map, 64 edges', path: map(15), per: 200, batches: 15 },
  { item: 'star, 101 edges', path: star(101, 4), per: 50, batches: 15 },
  { item: 'map, 404 edges', path: map(100), per: 20, batches: 15 },
  { item: 'map, 1,604 edges', path: map(400), per: 2, batches: 15 },
  { item: 'star, 401 edges', path: star(401, 10), per: 3, batches: 15 },
  { item: 'map, 40,004 edges', path: map(10_000), per: 1, batches: 3 },
  { item: 'one rect stacked 1,000 times', path: stack(1000), per: 1, batches: 5 },
];

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const out = arg('--out'), label = arg('--label') ?? '';
const machine = () => ({ host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg(), node: process.version });

for (const { item, path, per, batches } of ITEMS) {
  const run = () => { for (let i = 0; i < per; i++) tessellate(path); };
  if (batches > 5) for (let i = 0; i < 3; i++) run();
  const us: number[] = [];
  for (let i = 0; i < batches; i++) {
    const t0 = performance.now();
    run();
    us.push(((performance.now() - t0) * 1000) / per);
  }
  const median = [...us].sort((a, b) => a - b)[us.length >> 1];
  process.stdout.write(`${item}: ${median.toFixed(1)} us\n`);
  if (out) appendFileSync(out, `${JSON.stringify({ date: new Date().toISOString(), label, item, per, us, machine: machine() })}\n`);
}
