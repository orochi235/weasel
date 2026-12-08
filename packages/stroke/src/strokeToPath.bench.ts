/**
 * What `strokeToPath` costs, whole: a wavy line of 200 cubics like one drawn
 * by hand, plain and dashed, at the widths a drawing uses, and the shapes of
 * `wideStrokeUnion.bench.ts` from a width of 1 to a million. Run on the fleet:
 * `onto do --kind bench -- npx tsx packages/stroke/src/strokeToPath.bench.ts --label <what changed>`.
 * `--only <text>` runs the cases whose name holds it. Prints each case as it
 * finishes and appends every run's raw timings, with the machine and its
 * load, to `strokeToPath.bench.runs.jsonl` beside this file.
 *
 * A record's `sha` is the commit measured, or null when the tree was not one;
 * `benchTree` in `scripts/lib/bench-tree.mjs` says how it is decided.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pathFromD } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { benchTree } from '../../../scripts/lib/bench-tree.mjs';
import { treeReport, treeStamp } from '../../../scripts/lib/fleet-tree.mjs';
import { strokeToPath } from './strokeToPath';

const RUNS = 5;

let wave = 'M 0 0';
for (let i = 0; i < 200; i++) {
  const x = (i + 1) * 3, y = i % 2 ? 12 : -12;
  wave += ` C ${x - 2} ${y} ${x - 1} ${y} ${x} ${(i % 3) * 4}`;
}
const SHAPES = {
  'wave': wave,
  'quad arch': 'M0 0 Q100 200 200 0',
  'line and quad': 'M10 20 L200 30 Q90 210 40 60',
  'cubic, line, quad': 'M10 20 C80 200 150 -40 220 90 L60 140 Q0 60 120 30',
};
const ROUND = { cap: 'round', join: 'round' } as const;
const MITER = { cap: 'butt', join: 'miter' } as const;

interface Case { name: string; d: string; stroke: Partial<Stroke> }
const cases: Case[] = [
  ...[2, 6, 20, 60].flatMap((width) => [
    { name: `wave round ${width}`, d: SHAPES.wave, stroke: { ...ROUND, width } },
    { name: `wave miter ${width}`, d: SHAPES.wave, stroke: { ...MITER, width } },
  ]),
  { name: 'wave dashed 6', d: SHAPES.wave, stroke: { ...ROUND, width: 6, dash: [8, 4] } },
  ...(['quad arch', 'line and quad', 'cubic, line, quad'] as const).flatMap((shape) =>
    [ROUND, MITER].flatMap((style) => [1, 10, 100, 1e3, 1e4, 1e5, 1e6].map((width) => ({
      name: `${shape} ${style.join} ${width.toExponential(0)}`, d: SHAPES[shape], stroke: { ...style, width },
    })))),
];

const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const label = arg('--label') ?? '';
const only = arg('--only');
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const runs = fileURLToPath(new URL('./strokeToPath.bench.runs.jsonl', import.meta.url));
const { stamp, check: armed, head, dirty, sha } = benchTree(ROOT, process.env, runs);
if (armed.armed && armed.problems.length > 0) {
  process.stderr.write(`${treeReport(armed).text}\n`);
  process.exit(1);
}
const machine = { host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg() };
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;
const chosen = only ? cases.filter((c) => c.name.includes(only)) : cases;

chosen.forEach((c, i) => {
  const path = pathFromD(c.d);
  const ms: number[] = [];
  let commands = 0;
  for (let r = 0; r < RUNS; r++) {
    const t0 = performance.now();
    commands = strokeToPath(path, c.stroke as Stroke).commands.length;
    ms.push(performance.now() - t0);
  }
  if (treeStamp(ROOT) !== stamp) {
    process.stderr.write(`the tree changed during the run (${stamp} → ${treeStamp(ROOT)}); nothing from case ${i + 1} on is recorded\n`);
    process.exit(1);
  }
  const record = { date: new Date().toISOString(), label, sha, head, dirty, machine, case: c.name, d: c.d, stroke: c.stroke, commands, ms };
  appendFileSync(runs, JSON.stringify(record) + '\n');
  process.stdout.write(`${String(i + 1).padStart(2)}/${chosen.length} ${c.name.padEnd(28)} ${String(commands).padStart(6)} commands ${median(ms).toFixed(1).padStart(9)} ms median of ${RUNS}\n`);
});
