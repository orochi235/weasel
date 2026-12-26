import { describe, expect, it } from 'vitest';
import { checkFinite, checkGain, checkParam, checkParamValue, checkRate, FLOAT32_MAX, initParam, writeParam } from './param';
import { createChainPool } from './voiceChains';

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
