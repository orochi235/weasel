/**
 * What folding a hold store costs a frame: `rows` rows of 2 axes, each held by `holds` holds whose values change
 * every frame, folded by `frame()`. Run as `npx tsx tests/perf/hold-fold.ts [--out <file.jsonl>] [--label <name>]`;
 * one line per case as it finishes, and every run's raw timings appended to `--out`.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { createHoldStore } from '../../packages/animator/src/engine/holdStore';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const out = arg('out');
const label = arg('label') ?? 'unlabeled';
const RUNS = 15;
const FRAMES = 200;

type Composite = 'replace' | 'add' | undefined;
const CASES: { rows: number; holds: number; composite: Composite }[] = [
  { rows: 10, holds: 1, composite: undefined },
  { rows: 1000, holds: 1, composite: undefined },
  { rows: 1000, holds: 3, composite: undefined },
  { rows: 1000, holds: 3, composite: 'replace' },
  { rows: 1000, holds: 3, composite: 'add' },
];

function caseRun(rows: number, holds: number, composite: Composite): number {
  const committed = new Float64Array(rows * 2).map((_, i) => i);
  const store = createHoldStore(2, rows, (row, o, at) => { o[at] = committed[row * 2]!; o[at + 1] = committed[row * 2 + 1]!; });
  let tick = 0;
  for (let h = 0; h < holds; h++) {
    const layer = store.layer();
    // The bottom hold mixes, so a composite case lays its others over it.
    const c = h === 0 || composite === undefined ? undefined : composite;
    for (let r = 0; r < rows; r++) {
      store.join(layer, r, {
        value: (o, at) => { o[at] = r + tick + h; o[at + 1] = r - tick; },
        weight: () => 0.8,
        ...(c === undefined ? {} : { composite: c }),
      });
    }
  }
  const t0 = performance.now();
  for (let f = 0; f < FRAMES; f++) {
    tick += 1;
    store.frame();
  }
  return (performance.now() - t0) / FRAMES;
}

const kinds = CASES.length;
CASES.forEach(({ rows, holds, composite }, k) => {
  for (let w = 0; w < 3; w++) caseRun(rows, holds, composite);
  const ms = Array.from({ length: RUNS }, () => caseRun(rows, holds, composite));
  const sorted = [...ms].sort((a, b) => a - b);
  const median = sorted[Math.floor(RUNS / 2)]!;
  const name = `${rows} rows x ${holds} holds${composite ? ` (${composite})` : ''}`;
  console.log(`${k + 1}/${kinds} ${name.padEnd(32)} ${median.toFixed(4).padStart(9)} ms/frame median`);
  if (out) {
    appendFileSync(out, `${JSON.stringify({
      label, case: name, rows, holds, composite: composite ?? null, frames: FRAMES, msPerFrame: ms,
      host: hostname(), cores: cpus().length, load: loadavg(), at: new Date().toISOString(),
    })}\n`);
  }
});
