/**
 * The level a score's notes reach together, against what `ScoreBarOptions.gain` says of it: about 1.4 times the
 * gain for bars of one mood, and about 2 times where the mood changes at a bar line and the old bar's releases ring
 * under the new one. Kept as a sweep so the doc and the bars cannot drift apart.
 */
import { describe, expect, it } from 'vitest';
import { envelopeLevel, resolveEnvelope, type ResolvedEnvelope } from './envelope';
import { SCORE_BAR_STEPS, scoreBar } from './scoreBar';
import { readScoreCue, resolveScoreMood, SCORE_CUES, type ScoreMood } from './scoreMood';

interface Span { start: number; gate: number; env: ResolvedEnvelope; level: number }

/** Bar `bar` of `mood` at gain 1, laid from engine time `at`, and where it ends. */
function barSpans(mood: ScoreMood, bar: number, built: number, at: number): { spans: Span[]; end: number } {
  const p = resolveScoreMood(mood);
  const stepMs = 60_000 / p.tempo / 4;
  const spans = scoreBar(p, bar, { gain: 1 }, built).map((e) => ({
    start: at + e.step * stepMs, gate: (e.length ?? 1) * stepMs, env: resolveEnvelope(e.envelope), level: e.gain!,
  }));
  return { spans, end: at + SCORE_BAR_STEPS * stepMs };
}

/** The most the spans add up to between `from` and `to`. Each level is piecewise linear, so the sum peaks at a
 *  breakpoint of one of them; each is read on both sides. */
function peak(spans: readonly Span[], from: number, to: number): number {
  let best = 0;
  for (const s of spans) {
    const e = s.env;
    for (const t0 of [s.start, s.start + e.attack, s.start + e.attack + e.decay, s.start + s.gate, s.start + s.gate + e.release]) {
      for (const t of [t0 - 1e-9, t0 + 1e-9]) {
        if (t < from || t > to) continue;
        let sum = 0;
        for (const o of spans) sum += o.level * envelopeLevel(o.env, t - o.start, o.gate);
        best = Math.max(best, sum);
      }
    }
  }
  return best;
}

const MOODS: ScoreMood[] = [...SCORE_CUES.map((c) => ({ ...c.mood }))];
for (const valence of [-1, 0, 1]) {
  for (const tension of [0, 0.5, 0.8]) {
    for (const urgency of [0, 0.45, 0.8, 1]) MOODS.push({ valence, tension, urgency });
  }
}

describe('scoreBar headroom', () => {
  it('rings to about 1.4 times its gain in one mood, and about 2 times across a mood change at a bar line', () => {
    let same = 0;
    let across = 0;
    for (const a of MOODS) {
      // `a` built up to every layer it has, as a score that has stayed in it.
      const a6 = barSpans(a, 6, 6, 0);
      const a7 = barSpans(a, 7, 7, a6.end);
      const a8 = barSpans(a, 8, 8, a7.end);
      same = Math.max(same, peak([...a6.spans, ...a7.spans, ...a8.spans], a7.spans[0]?.start ?? a6.end, a8.end));
      for (const b of MOODS) {
        // The score restarts the layers when the cue changes, and keeps building when it does not.
        const built = readScoreCue(b).name === readScoreCue(a).name ? 8 : 0;
        const b8 = barSpans(b, 8, built, a7.end);
        across = Math.max(across, peak([...a6.spans, ...a7.spans, ...b8.spans], a7.end, b8.end));
      }
    }
    expect(same).toBeLessThanOrEqual(1.4);
    expect(same).toBeGreaterThan(1.3);
    expect(across).toBeLessThanOrEqual(2);
    expect(across).toBeGreaterThan(1.9);
  }, 30_000);
});
