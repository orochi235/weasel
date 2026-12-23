/**
 * What `pathCrossings` costs on a dense grid of crossing lines, on many paths that never meet, on a few segments, and
 * for one path cut by many. Run: `npx tsx packages/geom/src/intersect/pathCrossings.bench.ts --out <runs.jsonl> --label <what>`.
 * Prints each item's median; with `--out`, appends one record per item holding every batch's timing and the machine
 * and its load. Past runs are in `pathCrossings.bench.runs.jsonl`.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { pathFromD } from '../paths/pathFromD';
import type { Path } from '../path';
import { pathCrossings } from './pathCrossings';

const BATCHES = 9;
const BATCH_MS = 40;

const grid = (n: number): Path[] => Array.from({ length: 2 * n }, (_, i) =>
  pathFromD(i < n ? `M0 ${i + 0.5} L${n} ${i + 0.5}` : `M${i - n + 0.5} 0 L${i - n + 0.5} ${n}`));
const apart = (n: number): Path[] => Array.from({ length: n }, (_, i) => pathFromD(`M${i * 10} 0 L${i * 10 + 5} 5 L${i * 10} 5`));
const chain = (n: number): Path[] => Array.from({ length: n }, (_, i) => pathFromD(`M${i * 3} 0 L${i * 3 + 5} 5`));

const ITEMS: [string, () => unknown][] = [
  ...[2, 8, 24, 48, 100].map((n): [string, () => unknown] => {
    const ps = chain(n);
    return [`${n} segments, each meeting the next two`, () => pathCrossings(ps)];
  }),
  ...[30, 80].map((n): [string, () => unknown] => {
    const ps = grid(n);
    return [`a ${n} by ${n} grid`, () => pathCrossings(ps)];
  }),
  (() => { const ps = apart(2000); return ['2,000 paths apart', () => pathCrossings(ps)] as [string, () => unknown]; })(),
  (() => { const ps = apart(2000); return ['one path among 2,000 (of: 0)', () => pathCrossings(ps, { of: 0 })] as [string, () => unknown]; })(),
];

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};

for (const [item, run] of ITEMS) {
  const start = performance.now();
  run();
  const per = Math.max(1, Math.round(BATCH_MS / Math.max(performance.now() - start, 1e-3)));
  for (let i = 0; i < per; i++) run();
  const us = Array.from({ length: BATCHES }, () => {
    const t = performance.now();
    for (let i = 0; i < per; i++) run();
    return ((performance.now() - t) * 1000) / per;
  });
  process.stdout.write(`${item}: ${[...us].sort((a, b) => a - b)[BATCHES >> 1]!.toFixed(2)} µs\n`);
  const out = arg('out');
  if (out) {
    appendFileSync(out, `${JSON.stringify({
      date: new Date().toISOString(), label: arg('label') ?? '', item, per, us,
      machine: { host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg(), node: process.version },
    })}\n`);
  }
}
