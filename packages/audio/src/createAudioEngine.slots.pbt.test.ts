/**
 * A bus of voices booked at any time, ahead or at their start, on nodes, in the worklet, or both, with fades,
 * releases and stops landing anywhere around their starts, and the main thread running in time or stalling past the
 * lookahead, so node voices start late beside worklet voices their processor began. Sampled every render quantum: the
 * bus never sounds more voices than its limit, no voice sounds past its own end, and a voice ends early only where the
 * bus is full when it does.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from './pbt.fixture';
import type { FakeSource } from './testing/fakeSources';
import { workletHarness } from './testing/workletHarness';
import type { VoiceHandle } from './types';

const RUNS = 60;
/** One render quantum, in ms. */
const Q = (128 / 48000) * 1000;
const END = 800;

const act = fc.record({
  what: fc.constantFrom('fade' as const, 'release' as const, 'stop' as const),
  after: fc.integer({ min: -4, max: 24 }).map((n) => n * 12.5),
  ms: fc.constantFrom(0, 30, 150),
});
const voice = fc.record({
  node: fc.boolean(),
  when: fc.integer({ min: 0, max: 32 }).map((n) => n * 12.5),
  lead: fc.constantFrom(0, 40, 250),
  gain: fc.constantFrom(0.1, 0.5, 0.9),
  duration: fc.option(fc.integer({ min: 0, max: 150 }), { nil: undefined }),
  release: fc.constantFrom(0, 20, 80),
  act: fc.option(act, { nil: undefined }),
});
const plan = fc.record({
  bus: fc.constantFrom('nodes' as const, 'worklet' as const, 'mixed' as const),
  voiceLimit: fc.integer({ min: 1, max: 3 }),
  steal: fc.constantFrom('oldest' as const, 'quietest' as const),
  voices: fc.array(voice, { minLength: 2, maxLength: 9 }),
  /** Quanta between the main thread's turns: about 24 ms, in time, or about 130 ms, past the lookahead. */
  wakeEvery: fc.constantFrom(9, 9, 48),
  /** Play the first voice's twin on the other backend, for the same instant, in the same step. */
  twin: fc.boolean(),
});

type Spec = typeof voice extends fc.Arbitrary<infer T> ? T : never;

/** Where a voice would end with nothing stolen, given when it was played, when it started if known (a node voice
 *  dispatched late starts then), and when its action ran: at or before its start when it never sounds. */
function ownEnd(spec: Spec, node: boolean, played: number, performed: number | undefined, started?: number): number {
  // A time already past starts now.
  const s = started ?? Math.max(spec.when, played);
  // A node voice here is a buffer, its duration its length; with none it loops.
  const natural = spec.duration === undefined ? Infinity : s + spec.duration + (node ? 0 : spec.release);
  if (!spec.act || performed === undefined) return natural;
  if (performed < s) return s;
  const { what, ms } = spec.act;
  if (what === 'fade') return Math.min(natural, performed + ms);
  if (what === 'stop' || node) return Math.min(natural, performed);
  const gateOpen = spec.duration === undefined || performed - s < spec.duration;
  return gateOpen ? Math.min(natural, performed + spec.release) : natural;
}

describe('the voice limit of a bus, over every voice\'s interval', () => {
  it('holds at every quantum, cuts no voice on a bus with room, and ends none past its own end', async () => {
    const seen = tally();
    await fc.assert(fc.property(plan, async ({ bus, voiceLimit, steal, voices, wakeEvery, twin }) => {
      const all = twin ? [...voices, { ...voices[0], node: !voices[0].node }] : voices;
      const specs = all.map((v) => ({ ...v, node: bus === 'nodes' || (bus === 'mixed' && v.node) }));
      const h = await workletHarness({ voiceLimit, steal });
      try {
        const handles: (VoiceHandle | undefined)[] = specs.map(() => undefined);
        const buffers = specs.map((v) => (v.node ? { duration: (v.duration ?? 1000) / 1000 } : null));
        const performed: (number | undefined)[] = specs.map(() => undefined);
        const played: number[] = specs.map(() => 0);
        const samples: number[][] = specs.map(() => []);
        const counts: number[] = [];
        const sourceOf = (i: number): FakeSource | undefined =>
          h.ctx._sources.find((src) => src.buffer === buffers[i]);
        let step = 0;
        for (let t = 0; t < END; t = h.ctx.currentTime * 1000) {
          specs.forEach((v, i) => {
            if (!handles[i] && t >= Math.max(0, v.when - v.lead)) {
              played[i] = t;
              handles[i] = v.node
                ? h.engine.play(h.engine.register(buffers[i] as never), {
                  when: v.when, gain: v.gain, loop: v.duration === undefined,
                })
                : h.engine.playNote({
                  pitch: 440, when: v.when, gain: v.gain, duration: v.duration, envelope: { attack: 0, release: v.release },
                });
            }
            const handle = handles[i];
            // Never in the step that played it: a steal made at the call is final at once, so a stop in the same
            // instant would leave its victim cut for a voice that never was.
            if (handle && v.act && performed[i] === undefined && t > played[i] && t >= v.when + v.act.after) {
              performed[i] = t;
              if (v.act.what === 'fade') handle.stop(v.act.ms);
              else if (v.act.what === 'release') handle.release();
              else handle.stop();
            }
          });
          await h.flush();
          h.stall(Q);
          step += 1;
          if (step % wakeEvery === 0) await h.wake();
          const now = h.ctx.currentTime * 1000;
          const remote = new Set(h.processor()?.sounding() ?? []);
          let count = 0;
          specs.forEach((v, i) => {
            const handle = handles[i];
            if (!handle) return;
            let sounding: boolean;
            if (v.node) {
              const src = sourceOf(i);
              const stop = src?.stopped.length ? src.stopped[src.stopped.length - 1] * 1000 : Infinity;
              const length = v.duration === undefined ? Infinity : v.duration;
              sounding = src !== undefined && !src.ended && src.started[0] * 1000 <= now && now < stop
                && now < src.started[0] * 1000 + length;
            } else {
              sounding = remote.has(handle.id);
            }
            if (sounding) {
              samples[i].push(now);
              count += 1;
            }
          });
          counts.push(count);
        }
        expect(Math.max(...counts)).toBeLessThanOrEqual(voiceLimit);

        const started = specs.map((v, i) => {
          const at = v.node ? sourceOf(i)?.started[0] : undefined;
          return at === undefined ? undefined : at * 1000;
        });
        const endOf = (i: number) => ownEnd(specs[i], specs[i].node, played[i], performed[i], started[i]);
        // Where each voice sounded, widened by a quantum each way for the sampling.
        // One shorter than a quantum may sound between two samples: where it had a length, it counts about its start.
        const spans = samples.map((s, i) => {
          if (s.length > 0) return { from: s[0] - Q, to: s[s.length - 1] + Q };
          const start = started[i] ?? Math.max(specs[i].when, played[i]);
          return endOf(i) > start ? { from: start - Q, to: start + Q } : null;
        });
        specs.forEach((v, i) => {
          const end = endOf(i);
          const span = samples[i].length > 0 ? spans[i] : null;
          if (span) expect(span.to - Q).toBeLessThan(end + Q + 1e-6);
          // Ended well before its own end, or never sounded although it had room to: the bus was full then.
          const cutAt = span ? span.to - Q / 2 : (started[i] ?? Math.max(v.when, played[i])) + Q / 2;
          if (end - cutAt < 2 * Q || cutAt > END - 2 * Q) return;
          seen.count('cut');
          // A quantum more each way: a voice posted for now can begin a quantum after the one it cut ended.
          const others = spans.filter((o, j) => j !== i && o !== null && o.from - Q <= cutAt && cutAt < o.to + Q).length;
          expect(others).toBeGreaterThanOrEqual(voiceLimit);
        });
        if (Math.max(...counts) === voiceLimit) seen.count('full');
        seen.count(bus);
        if (performed.some((p) => p !== undefined)) seen.count('acted');
        if (wakeEvery > 9 && bus === 'mixed') seen.count('stalled mixed');
        if (bus === 'mixed' && specs.some((v, i) => v.node && specs.some((w, j) => !w.node && w.when === v.when
          && Math.abs(played[j] - played[i]) < Q))) seen.count('same instant');
      } finally {
        h.restore();
      }
    }), runs(RUNS));
    seen.atLeast('full', RUNS / 4);
    seen.atLeast('cut', RUNS / 6);
    for (const bus of ['nodes', 'worklet', 'mixed']) seen.atLeast(bus, RUNS / 6);
    seen.atLeast('acted', RUNS / 4);
    seen.atLeast('stalled mixed', 1);
    seen.atLeast('same instant', 1);
  }, timeoutFor(RUNS, 400));
});
