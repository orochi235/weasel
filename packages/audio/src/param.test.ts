import { describe, expect, it } from 'vitest';
import { checkFinite, checkGain, checkParam, checkParamValue, checkRate, FLOAT32_MAX, initParam, writeParam } from './param';
import { createChainPool } from './voiceChains';
import { buildSlot, writeBypass, type Slot } from './insertSlot';
import { createInsertRoute } from './insertRoute';
import { createDelayEffect } from './effects';
import { createFader } from './graph/fader';

// As the specification has it: `setValueAtTime` moves `.value` only at the next
// render, while the `.value` setter moves it at once.
function laggingParam(initial: number) {
  const ramps: { from: number; to: number }[] = [];
  let current = initial;
  let anchor = initial;
  const p = {
    get value() { return current; },
    set value(v: number) { current = v; },
    cancelScheduledValues: () => p,
    setValueAtTime(v: number) { anchor = v; return p; },
    linearRampToValueAtTime(v: number) { ramps.push({ from: anchor, to: v }); return p; },
    ramps,
  };
  return p;
}

const ctx = { currentTime: 0 } as unknown as BaseAudioContext;

describe('writeParam', () => {
  it('ramps from a step written earlier in the same task', () => {
    const p = laggingParam(1);
    writeParam(ctx, p as never, 0);
    writeParam(ctx, p as never, 1, 3000);
    expect(p.ramps).toEqual([{ from: 0, to: 1 }]);
  });

  it('anchors a reversed ramp at the value held before the cancel', () => {
    const p = laggingParam(1);
    // Halfway through a ramp from 1 to 0: canceling it drops `.value` back to its old anchor.
    p.value = 0.5;
    p.cancelScheduledValues = () => { p.value = 1; return p; };
    writeParam(ctx, p as never, 0.8, 200);
    expect(p.ramps).toEqual([{ from: 0.5, to: 0.8 }]);
  });

  it('starts a fade on a new voice from the gain it was taken at', () => {
    const gains: ReturnType<typeof laggingParam>[] = [];
    const fake = {
      currentTime: 0,
      createGain: () => {
        const gain = laggingParam(1);
        gains.push(gain);
        return { gain, connect() {}, disconnect() {} };
      },
      createStereoPanner: () => ({ pan: laggingParam(0), connect() {}, disconnect() {} }),
    };
    const out = createChainPool(fake as never, 4).take({} as never, 0, 0);
    out.level(1, 2000);
    expect(gains[0].ramps).toEqual([{ from: 0, to: 1 }]);
  });

  it('refuses a non-finite value with its own RangeError before an AudioParam sees it', () => {
    const p = laggingParam(1);
    Object.defineProperty(p, 'value', {
      get: () => 1,
      set: (v: number) => { if (!Number.isFinite(v)) throw new TypeError('not a finite float'); },
    });
    expect(() => initParam(ctx, p as never, Number.NaN)).toThrow(RangeError);
  });
});

describe('the param checks', () => {
  it('refuse a finite value past float32, which an AudioParam would throw on', () => {
    expect(() => checkParam(1e39)).toThrow(RangeError);
    expect(() => checkGain('bus', -1e39)).toThrow(RangeError);
    expect(() => checkParamValue('voice pan', 1e39)).toThrow(RangeError);
    expect(() => checkFinite('harmonic level', 1e39)).not.toThrow();
    expect(() => checkRate('voice rate', 1e39)).toThrow(RangeError);
    expect(() => checkGain('bus', FLOAT32_MAX)).not.toThrow();
    expect(() => checkRate('voice rate', 1e38)).not.toThrow();
  });
});

// A context whose clock moves a render quantum on every read, as the real one can between two reads in one task:
// each param records the time its last anchor was set at and the end of each ramp written to it.
function tickingContext() {
  const quantum = 128 / 48000;
  let t = 1;
  const ramps: { param: string; at: number; end: number }[] = [];
  let names = 0;
  const param = (value = 1) => {
    const name = `p${(names += 1)}`;
    let anchor = 0;
    return {
      name, value,
      cancelScheduledValues() {},
      setValueAtTime(_v: number, at: number) { anchor = at; },
      linearRampToValueAtTime(_v: number, end: number) { ramps.push({ param: name, at: anchor, end }); },
    };
  };
  const node = () => ({ gain: param(), delayTime: param(0), connect() {}, disconnect() {} });
  const ctx = {
    get currentTime() { t += quantum; return t; },
    state: 'running',
    createGain: node,
    createDelay: node,
    addEventListener() {},
    removeEventListener() {},
  };
  return { ctx, ramps };
}

function sharesOneClock(ramps: { at: number; end: number }[]): void {
  expect(ramps.length).toBeGreaterThanOrEqual(2);
  for (const r of ramps) expect([r.at, r.end]).toEqual([ramps[0].at, ramps[0].end]);
}

describe('the two sides of a crossfade', () => {
  it('anchor and end on one clock reading in writeParam when given one', () => {
    const { ctx, ramps } = tickingContext();
    const a = ctx.createGain(), b = ctx.createGain();
    const now = ctx.currentTime;
    writeParam(ctx as never, a.gain as never, 0, 15, now);
    writeParam(ctx as never, b.gain as never, 1, 15, now);
    sharesOneClock(ramps);
    expect(ramps[0].at).toBe(now);
  });

  it('share one clock reading in an insert bypass, its end included', () => {
    const { ctx, ramps } = tickingContext();
    const s: Slot = {
      handle: {} as never, effect: {} as never, input: ctx.createGain() as never, output: ctx.createGain() as never,
      bypassed: false, removed: false, moved: 0, nodes: null, bypassEnd: -Infinity,
    };
    buildSlot(ctx as never, s);
    s.bypassed = true;
    writeBypass(ctx as never, s, 15);
    sharesOneClock(ramps);
    expect(s.bypassEnd).toBe(ramps[0].end);
  });

  it('share one clock reading in an insert splice, in and out', () => {
    const { ctx, ramps } = tickingContext();
    const route = createInsertRoute(ctx as never, ctx.createGain() as never, ctx.createGain() as never);
    const s: Slot = {
      handle: {} as never, effect: {} as never, input: ctx.createGain() as never, output: ctx.createGain() as never,
      bypassed: false, removed: false, moved: 0, nodes: null, bypassEnd: -Infinity,
    };
    route.begin({ kind: 'in', slot: s, at: 0 }, 15)();
    sharesOneClock(ramps);
    ramps.length = 0;
    route.begin({ kind: 'out', slot: s }, 15)();
    sharesOneClock(ramps);
  });

  it('share one clock reading in an effect wet/dry mix', () => {
    const { ctx, ramps } = tickingContext();
    const fx = createDelayEffect(ctx as never);
    fx.setMix(0.8, 15);
    sharesOneClock(ramps);
  });

  it('share one clock reading in two faders handed the same time', () => {
    const { ctx, ramps } = tickingContext();
    const timers = { setTimer: () => 0, clearTimer: () => {} };
    const a = createFader(ctx as never, timers, ctx.createGain() as never, ctx.createGain() as never);
    const b = createFader(ctx as never, timers, ctx.createGain() as never, ctx.createGain() as never);
    a.open(0);
    ramps.length = 0;
    const now = ctx.currentTime;
    b.open(15, undefined, now);
    a.close(15, undefined, now);
    sharesOneClock(ramps);
    expect(ramps[0].at).toBe(now);
  });
});
