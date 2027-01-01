/**
 * The target table's pass, per frame. Run on the fleet:
 * `onto do --kind bench -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts packages/animator/src/targetTable.bench.ts`.
 * Prints the median ms a frame over each case: one animator with no holds, one with every row
 * held, and two animators sharing the table's rows and holds.
 */
import { it } from 'vitest';
import { linear } from '@weasel-js/geom';
import { getOwn, setOwn } from '@weasel-js/registry';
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

function makeFrame(table: TargetTable, animatorCount: number, held: boolean): (t: number) => void {
  const size = ROWS / animatorCount;
  const hosts = Array.from({ length: animatorCount }, () => hosted());
  for (const [i, host] of hosts.entries()) {
    const first = i * size;
    if (held) {
      const rows = Array.from({ length: size }, (_, k) => first + k);
      host.animator.holdRows({ table, rows, weight: 0.5 });
    }
    for (let row = first; row < first + size; row++) {
      host.animator.tween({ target: table.target(row), to: [row + 100, row], ms: 1e9, easing: linear });
    }
  }
  return (t) => { for (const host of hosts) host.at(t); };
}

const cases = [
  { name: 'one animator, no holds', animatorCount: 1, held: false },
  { name: 'one animator, every row held', animatorCount: 1, held: true },
  { name: 'two animators, half the rows held each', animatorCount: 2, held: true },
];

it('times the target table pass', () => {
  const results: Record<string, number[]> = {};
  for (let run = 0; run < RUNS; run++) {
    for (const { name, animatorCount, held } of cases) {
      const table = createTargetTable({ axes: 2, capacity: ROWS });
      for (let r = 0; r < ROWS; r++) table.add([r, r]);
      const frame = makeFrame(table, animatorCount, held);
      for (let f = 0; f < 30; f++) frame(f * 16);
      const t0 = performance.now();
      for (let f = 30; f < 30 + FRAMES; f++) frame(f * 16);
      const elapsed = (performance.now() - t0) / FRAMES;
      const runs = getOwn(results, name);
      if (runs) runs.push(elapsed);
      else setOwn(results, name, [elapsed]);
    }
  }
  for (const [name, runs] of Object.entries(results)) {
    process.stdout.write(`targetTable bench | ${name.padEnd(40)} | median ${median(runs).toFixed(3)} ms/frame | runs ${runs.map((x) => x.toFixed(3)).join(' ')}\n`);
  }
}, 600_000);
