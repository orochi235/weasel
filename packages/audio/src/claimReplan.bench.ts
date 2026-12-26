/**
 * What a worklet voice's claim and a steal-rank change cost on a bus with a voice limit: a play into a full bus with N
 * worklet voices booked and waiting on it, a `setGain` or a listener move on a sounding voice while K steals are
 * booked under `'quietest'`, and one voice on a bus with room. Drives the public engine through `workletHarness`, so
 * the same file measures a tree from before the claim looked at its booked voices (2026-12-26). Run on the fleet:
 * `onto do --kind bench --node <node> -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts
 * packages/audio/src/claimReplan.bench.ts`. Prints one JSON line per case after `claim-replan:`; with `BENCH_OUT` set
 * it also writes them there. Figures are µs per call, the median of the rounds.
 */
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { it } from 'vitest';
import { workletHarness } from './testing/workletHarness';
import type { NoteOptions } from './types';

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 15);
const WARMUP = 3;
const CALLS = Number(process.env.BENCH_CALLS ?? 200);

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
};

const held = (over: Partial<NoteOptions>): NoteOptions => ({ pitch: 440, envelope: { attack: 0, release: 0 }, ...over });

type Harness = Awaited<ReturnType<typeof workletHarness>>;

/** One case: `setup` builds a fresh engine and returns the call to time, run `CALLS` times. µs per call, by round. */
async function rounds(setup: () => Promise<{ h: Harness; call: (i: number) => void; check?: () => number | string }>) {
  const per: number[] = [];
  let check: number | string = 0;
  for (let r = 0; r < WARMUP + ROUNDS; r += 1) {
    const { h, call, check: c } = await setup();
    try {
      const t0 = performance.now();
      for (let i = 0; i < CALLS; i += 1) call(i);
      const dt = performance.now() - t0;
      if (r >= WARMUP) per.push((dt * 1000) / CALLS);
      if (c) check = c();
    } finally {
      h.engine.dispose();
      h.restore();
    }
  }
  return { us: median(per), min: Math.min(...per), max: Math.max(...per), runs: per, check };
}

/** A four-voice bus, sounding full, with `n` notes booked a minute ahead: the timed call is an immediate play, which
 *  claims a slot and steals the oldest. */
const playIntoFull = (n: number) => async () => {
  const h = await workletHarness({ voiceLimit: 4 });
  for (let i = 0; i < 4; i += 1) h.engine.playNote(held({}));
  await h.run(50);
  const at = h.engine.now() + 60_000;
  for (let i = 0; i < n; i += 1) h.engine.playNote(held({ when: at + i }));
  return { h, call: () => { h.engine.playNote(held({})); }, check: () => h.engine.activeVoices() };
};

/** Booking one more note a minute ahead onto a full four-voice bus that has `n` booked already: per booked play. */
const bookOntoFull = (n: number) => async () => {
  const h = await workletHarness({ voiceLimit: 4 });
  for (let i = 0; i < 4; i += 1) h.engine.playNote(held({}));
  await h.run(50);
  const at = h.engine.now() + 60_000;
  for (let i = 0; i < n; i += 1) h.engine.playNote(held({ when: at + i }));
  let i = n;
  return { h, call: () => { h.engine.playNote(held({ when: at + i++ })); } };
};

/** A two-voice bus under `'quietest'`, two positioned voices sounding, and `k` notes dispatched inside the lookahead,
 *  each booking a steal. `poke` is the timed call; the clock does not move, so the steals stay booked. */
const rankChange = (k: number, poke: (h: Harness, quiet: { setGain(v: number): void }, i: number) => void) => async () => {
  const h = await workletHarness({ voiceLimit: 2, steal: 'quietest' });
  const quiet = h.engine.playNote(held({ gain: 0.2, position: { x: 1, y: 0 } }));
  h.engine.playNote(held({ gain: 0.4, position: { x: 2, y: 0 } }));
  await h.run(50);
  const at = h.engine.now() + 60;
  for (let i = 0; i < k; i += 1) h.engine.playNote(held({ when: at + i * 0.25, gain: 0.3 }));
  await h.run(25);
  const cuts = () => h.node().posted.filter((m: { kind: string }) => m.kind === 'cut').length;
  // Cuts posted before the timed calls, and after: those between are steals the calls re-decided.
  const pre = cuts();
  return { h, call: (i: number) => poke(h, quiet, i), check: () => `${pre}/${cuts()}` };
};

const setGain = (_h: Harness, quiet: { setGain(v: number): void }, i: number) => quiet.setGain(i & 1 ? 0.2 : 0.9);
const moveListener = (h: Harness, _q: unknown, i: number) => h.engine.setListener({ x: i & 1 ? 0 : 3, y: 0 });

it('claim-replan', { timeout: 600_000 }, async () => {
  let commit = 'unknown';
  try { commit = execSync('git rev-parse --short=10 HEAD', { encoding: 'utf8' }).trim(); } catch { /* no git */ }
  type Case = [string, () => Promise<{ h: Harness; call: (i: number) => void; check?: () => number | string }>];
  const cases: Case[] = [
    ['small: play + stop, one voice, room on the bus', async () => {
      const h = await workletHarness({});
      return { h, call: () => { h.engine.playNote(held({})).stop(); } };
    }],
    ['small: setGain, one voice, room on the bus', async () => {
      const h = await workletHarness({});
      const v = h.engine.playNote(held({}));
      await h.run(50);
      return { h, call: (i) => v.setGain(i & 1 ? 0.2 : 0.9) };
    }],
    ['small: setGain, one voice, quietest', async () => {
      const h = await workletHarness({ steal: 'quietest' });
      const v = h.engine.playNote(held({}));
      await h.run(50);
      return { h, call: (i) => v.setGain(i & 1 ? 0.2 : 0.9) };
    }],
    ...[8, 64, 512].map((n): Case => [`book: a note 1 min ahead onto a full bus, ${n} booked`, bookOntoFull(n)]),
    ...[8, 64, 512].map((n): Case => [`play: immediate into a full bus, ${n} booked`, playIntoFull(n)]),
    ...[0, 8, 64].map((k): Case => [`setGain: quietest, ${k} steals booked`, rankChange(k, setGain)]),
    ...[0, 8, 64].map((k): Case => [`setListener: quietest, ${k} steals booked`, rankChange(k, moveListener)]),
  ];
  const rows = [];
  for (const [at, [name, setup]] of cases.entries()) {
    const r = await rounds(setup);
    const row = { commit, case: name, calls: CALLS, rounds: ROUNDS, ...r };
    rows.push(row);
    process.stdout.write(`claim-replan: ${JSON.stringify({ commit, case: name, us: +r.us.toFixed(3), min: +r.min.toFixed(3), max: +r.max.toFixed(3), check: r.check })}\n`);
    process.stdout.write(`onto: progress ${at + 1}/${cases.length}\n`);
  }
  if (process.env.BENCH_OUT) writeFileSync(process.env.BENCH_OUT, JSON.stringify(rows, null, 2));
});
