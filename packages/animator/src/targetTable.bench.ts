/**
 * The target table's pass, per frame. Run on the fleet:
 * `onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts packages/animator/src/targetTable.bench.ts`.
 * Prints the median ms a frame over each case: one animator with no holds, one with every row
 * held, and two animators sharing the table's rows and holds.
 */
import { it } from 'vitest';
import { linear } from '@weasel-js/geom';
import { createHostedAnimator } from './createHostedAnimator';
import { createTargetTable, type TargetTable } from './targetTable';

const ROWS = 20000;
const FRAMES = 300;
const RUNS = 5;

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, at: (t: number): void => { now = t; h.tick(t); } };
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((x, y) => x - y);
  return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
};

type Case = (table: TargetTable) => ((t: number) => void);

const cases: Record<string, Case> = {
  'one animator, no holds': (table) => {
    const a = hosted();
    for (let r = 0; r < ROWS; r++) a.animator.tween({ target: table.target(r), to: [r + 100, r], ms: 1e9, easing: linear });
    return (t) => a.at(t);
  },
  'one animator, every row held': (table) => {
    const a = hosted();
    const h = a.animator.holdRows({ table, weight: 0.5 });
    for (let r = 0; r < ROWS; r += 2) a.animator.tween({ target: table.target(r), to: [r + 100, r], ms: 1e9, easing: linear });
    return (t) => { h.touch(); a.at(t); };
  },
  'two animators, half the rows held each': (table) => {
    const a = hosted();
    const b = hosted();
    const half = Array.from({ length: ROWS / 2 }, (_, k) => k);
    const ha = a.animator.holdRows({ table, rows: half, weight: 0.5 });
    const hb = b.animator.holdRows({ table, rows: half.map((k) => k + ROWS / 2), weight: 0.5 });
    for (let r = 0; r < ROWS; r += 2) (r < ROWS / 2 ? a : b).animator.tween({ target: table.target(r), to: [r + 100, r], ms: 1e9, easing: linear });
    return (t) => { ha.touch(); hb.touch(); a.at(t); b.at(t); };
  },
};

it('times the target table pass', () => {
  const results: Record<string, number[]> = {};
  for (let run = 0; run < RUNS; run++) {
    for (const [name, make] of Object.entries(cases)) {
      const table = createTargetTable({ axes: 2, capacity: ROWS });
      for (let r = 0; r < ROWS; r++) table.add([r, r]);
      const frame = make(table);
      for (let f = 0; f < 30; f++) frame(f * 16);
      const t0 = performance.now();
      for (let f = 30; f < 30 + FRAMES; f++) frame(f * 16);
      (results[name] ??= []).push((performance.now() - t0) / FRAMES);
    }
  }
  for (const [name, runs] of Object.entries(results)) {
    process.stdout.write(`targetTable bench | ${name.padEnd(40)} | median ${median(runs).toFixed(3)} ms/frame | runs ${runs.map((x) => x.toFixed(3)).join(' ')}\n`);
  }
}, 600_000);
