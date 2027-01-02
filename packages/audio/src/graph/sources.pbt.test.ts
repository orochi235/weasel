/**
 * Properties of the graph's built-in nodes. A mix holds a port and a level for every name it is given, prototype
 * names included. A source's params, written with any value while it plays or not, leave every later start
 * working: a value an AudioParam refuses is refused at the write. And the file source's playhead, through starts,
 * stops, rate ramps, and time of any length, resumes where a model integrating its rate says it stopped.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createAudioGraph } from './createAudioGraph';
import { createMixNode } from './processors';
import { createFileSourceNode, createNoiseNode, createOscillatorNode } from './sources';
import type { GraphNodeDef } from './types';
import { createFakeAudioContext, type FakeAudioContext } from '../testing/fakeAudioContext';
import { runs, tally, timeoutFor } from '../pbt.fixture';

const seen = tally();
const PROTO = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];
const name = fc.oneof(fc.string({ maxLength: 4 }), fc.constantFrom(...PROTO));

describe('a mix node', () => {
  it('has an own port and level param for each name, and the graph connects to each', async () => {
    await fc.assert(fc.property(fc.uniqueArray(name, { minLength: 1, maxLength: 6 }), (names) => {
      const ctx = createFakeAudioContext();
      const def = createMixNode(ctx as never, { inputs: names });
      expect(Object.keys(def.inputs).sort()).toEqual([...names].sort());
      expect(Object.keys(def.params).sort()).toEqual([...names].sort());
      const graph = createAudioGraph(ctx as never, ctx.destination as never);
      graph.add('mix', def);
      graph.add('src', { inputs: {}, output: ctx.createGain() as never, params: {} });
      for (const n of names) {
        graph.connect('src', { node: 'mix', port: n });
        graph.set('mix', n, 0.5);
      }
    }), runs(300));
  });
});

type Write = { param: string; value: number; ramp: number };
const SOURCES: { kind: string; params: string[]; make(ctx: FakeAudioContext): GraphNodeDef }[] = [
  { kind: 'oscillator', params: ['frequency', 'detune', 'level'], make: (ctx) => createOscillatorNode(ctx as never, {}) },
  { kind: 'oscillator-partials', params: ['frequency', 'detune', 'level'], make: (ctx) => createOscillatorNode(ctx as never, { wave: [1, 0.5] }) },
  { kind: 'file', params: ['rate', 'level'], make: (ctx) => createFileSourceNode(ctx as never, { buffer: ctx.createBuffer(1, 4410, 44100) as never }) },
  { kind: 'noise', params: ['level'], make: (ctx) => createNoiseNode(ctx as never, { color: 'white' }) },
];
const value = fc.oneof(
  { weight: 4, arbitrary: fc.double({ min: -1000, max: 1000, noNaN: true }) },
  { weight: 1, arbitrary: fc.constantFrom(NaN, Infinity, -Infinity) },
);
const ramp = fc.oneof(fc.constant(0), fc.double({ min: 0, max: 100, noNaN: true }), fc.constantFrom(NaN, Infinity));

describe('a source node in a graph', () => {
  it('refuses a non-finite param write whether or not it plays, and always starts again', async () => {
    const step = fc.oneof(
      fc.constant({ kind: 'start' as const }),
      fc.constant({ kind: 'stop' as const }),
      fc.constant({ kind: 'settle' as const }),
      fc.record({ kind: fc.constant('set' as const), param: fc.nat(2), value, ramp }),
    );
    await fc.assert(fc.property(fc.constantFrom(...SOURCES), fc.array(step, { maxLength: 25 }), (src, steps) => {
      const ctx = createFakeAudioContext();
      ctx.state = 'running';
      const timers = new Map<number, () => void>();
      let next = 0;
      const graph = createAudioGraph(ctx as never, ctx.destination as never, {
        setTimer: (cb) => { next += 1; timers.set(next, cb); return next; },
        clearTimer: (h) => { timers.delete(h as number); },
      });
      graph.add('s', src.make(ctx));
      graph.connect('s', { output: true });
      const settle = (): void => {
        for (let i = 0; i < 50 && timers.size; i += 1) {
          ctx._advance(20);
          const due = [...timers.values()];
          timers.clear();
          for (const f of due) f();
        }
      };
      for (const s of [...steps, { kind: 'start' as const }]) {
        if (s.kind === 'start') { graph.start(); seen.count(`start`); }
        else if (s.kind === 'stop') graph.stop();
        else if (s.kind === 'settle') settle();
        else {
          const w: Write = { param: src.params[s.param % src.params.length], value: s.value, ramp: s.ramp };
          const bad = !Number.isFinite(w.value) || !Number.isFinite(w.ramp);
          if (bad) {
            expect(() => graph.set('s', w.param, w.value, w.ramp)).toThrow(RangeError);
            seen.count(`refused ${graph.isPlaying() ? 'playing' : 'stopped'}`);
          } else graph.set('s', w.param, w.value, w.ramp);
        }
      }
      expect(graph.isPlaying()).toBe(true);
    }), runs(400));
    seen.atLeast('refused stopped', 20);
    seen.atLeast('refused playing', 20);
  }, timeoutFor(400, 5));
});

/** One node of the model: its position at the clock (or at `from`, if that is later), moving between `from` and
 *  `until` at a rate of `ra` at `a` ramping linearly to `rb` at `b`, then held. */
interface Voice { pos: number; from: number; until: number; a: number; ra: number; b: number; rb: number }
const rateAt = (v: Voice, t: number): number => (t >= v.b ? v.rb : v.ra + ((v.rb - v.ra) * (t - v.a)) / (v.b - v.a));
function integrate(v: Voice, t0: number, t1: number): number {
  const cut = Math.min(Math.max(v.b, t0), t1);
  const ramped = ((cut - t0) * (rateAt(v, t0) + rateAt(v, cut))) / 2;
  return ramped + (t1 - cut) * v.rb;
}

describe('the file source playhead', () => {
  it('starts where integrating its rate over the time it played says it is at the start, starts and stops booked ahead included', async () => {
    const lead = fc.oneof(fc.constant(0), fc.double({ min: 0, max: 3, noNaN: true }));
    const cmd = fc.oneof(
      fc.record({ kind: fc.constant('wait' as const), s: fc.oneof(fc.double({ min: 0, max: 5, noNaN: true }), fc.constantFrom(0, 1e-9)) }),
      fc.record({ kind: fc.constant('start' as const), lead }),
      fc.record({ kind: fc.constant('stop' as const), lead }),
      fc.record({ kind: fc.constant('rate' as const), value: fc.double({ min: -4, max: 4, noNaN: true }), ms: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 3000, noNaN: true })) }),
    );
    await fc.assert(fc.property(fc.double({ min: 0.01, max: 50, noNaN: true }), fc.boolean(), fc.double({ min: -2, max: 2, noNaN: true }), fc.array(cmd, { maxLength: 40 }), (duration, loop, initial, cmds) => {
      const ctx = createFakeAudioContext();
      const buffer = { duration } as AudioBuffer;
      const source = createFileSourceNode(ctx as never, { buffer, loop });
      source.params.rate(initial, 0);
      let target = initial;
      const wrap = (p: number): number => (loop ? ((p % duration) + duration) % duration : Math.min(Math.max(p, 0), duration));
      let now = 0;
      const voices: Voice[] = [];
      let traveled = 0;
      const clamp = (v: Voice, t: number): number => Math.min(Math.max(t, v.from), v.until);
      const posAt = (v: Voice, t: number): number => {
        const t0 = clamp(v, now);
        const t1 = clamp(v, t);
        const d = t1 > t0 ? integrate(v, t0, t1) : 0;
        traveled += Math.abs(d);
        return v.pos + d;
      };
      const resume = (v: Voice, t: number): number => {
        const p = wrap(posAt(v, t));
        return !loop && p >= duration ? 0 : p;
      };
      const same = (got: number, want: number): void => {
        const tol = 1e-9 * (1 + traveled + duration);
        const off = Math.abs(got - want);
        expect(loop ? Math.min(off, duration - off) : off).toBeLessThanOrEqual(tol);
        expect(got).toBeGreaterThanOrEqual(0);
        expect(loop ? got < duration : got <= duration).toBe(true);
      };
      const terminate = (at: number): void => {
        for (let i = voices.length - 1; i >= 0; i -= 1) {
          const voice = voices[i];
          if (voice.from >= at && voice.from > now) voices.splice(i, 1);
          else voice.until = Math.min(voice.until, at);
        }
      };
      for (const c of [...cmds, { kind: 'stop' as const, lead: 0 }, { kind: 'start' as const, lead: 0 }]) {
        if (c.kind === 'wait') {
          for (const v of voices) v.pos = posAt(v, now + c.s);
          now += c.s;
          ctx.currentTime = now;
        } else if (c.kind === 'rate') {
          let preceding = 0;
          for (const v of voices) {
            if (v.until > now) {
              v.pos = v.from > now ? preceding : wrap(v.pos);
              const r = rateAt(v, now);
              Object.assign(v, { a: now, ra: r, b: now + c.ms / 1000, rb: c.value });
            }
            if (v.until < Infinity) preceding = resume(v, v.until);
          }
          source.params.rate(c.value, c.ms);
          target = c.value;
          if (voices.some((v) => v.from > now)) seen.count('rate before a booked start');
        } else if (c.kind === 'stop') {
          source.stop!(now + c.lead);
          terminate(now + c.lead);
        } else if (voices.at(-1)?.until !== Infinity) {
          const at = now + c.lead;
          const prior = voices.filter((v) => v.from < at || v.from === now).at(-1);
          const want = prior ? resume(prior, at) : 0;
          terminate(at);
          source.start!(at);
          same(ctx._sources.at(-1)!.offsets[0], want);
          voices.push({ pos: want, from: at, until: Infinity, a: now, ra: target, b: now, rb: target });
          seen.count(traveled > 0 ? 'resumed moved' : 'resumed');
          if (c.lead > 0) seen.count('booked ahead');
        }

        const audible = ctx._sources.filter((s) => s.onended && (s.stopped.at(-1) ?? Infinity) > now && s.started[0] <= now);
        const expected = voices.filter((v) => v.from <= now && v.until > now);
        expect(audible.map((s) => s.started[0])).toEqual(expected.map((v) => v.from));
        const future = ctx._sources.filter((s) => s.onended && s.started[0] > now);
        const ordered = future.sort((a, b) => a.started[0] - b.started[0]);
        const booked = voices.filter((v) => v.from > now);
        expect(ordered.map((s) => s.started[0])).toEqual(booked.map((v) => v.from));
        ordered.forEach((s, i) => {
          expect(s.stopped.at(-1) ?? Infinity).toBe(booked[i].until);
          same(s.offsets[0], booked[i].pos);
        });
      }
    }), runs(500));
    seen.atLeast('resumed moved', 10);
    seen.atLeast('booked ahead', 10);
    seen.atLeast('rate before a booked start', 5);
  });
});
