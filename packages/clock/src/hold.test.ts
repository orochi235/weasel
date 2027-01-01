import { describe, expect, it } from 'vitest';
import { clockPosition, createClock } from './clock';
import { holdAt, holdPosition, positionOn, seekInPass, shownInPass } from './hold';
import type { ClockPosition } from './types';

describe('seekInPass', () => {
  const place = (c: { elapsed: number; pass: number; phase: number }) => ({ elapsed: c.elapsed, pass: c.pass, phase: c.phase });

  it("lands a pass's end on the line the clock draws, as the end of that pass", () => {
    const { clock } = createClock({ duration: 0.1, loop: true });
    clock.seek(1.25);
    expect(clock.pass).toBe(12);
    seekInPass(clock, 0.1);
    expect(place(clock)).toEqual({ elapsed: 13 * 0.1, pass: 12, phase: 1 });
  });

  it('takes a time just under the line that rounds onto it as the end of the pass', () => {
    const { clock } = createClock({ duration: 0.1, loop: true });
    clock.seek(1.25);
    seekInPass(clock, 0.09999999999999999);
    expect(place(clock)).toEqual({ elapsed: 13 * 0.1, pass: 12, phase: 1 });
  });

  it("stops at the run's own end in the shorter last pass of a fractional loop", () => {
    const { clock } = createClock({ duration: 100, loop: 2.5 });
    clock.seek(220);
    seekInPass(clock, 80);
    expect(clock.elapsed).toBe(250);
    expect(clock.ended).toBe(true);
    seekInPass(clock, 30);
    expect(place(clock)).toEqual({ elapsed: 230, pass: 2, phase: 0.3 });
  });
});

describe('holdAt', () => {
  it('holds a time the span cannot reach, then reaches it once declared', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 2500);
    expect(h.clock.elapsed).toBe(1000);
    expect(hold.pending()).toBe(2500);
    h.declare({ duration: 3000 });
    expect(h.clock.elapsed).toBe(2500);
    expect(hold.pending()).toBeNull();
  });
  it('follows a duration write', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 2500);
    h.clock.duration = 3000;
    expect(h.clock.elapsed).toBe(2500);
    expect(hold.pending()).toBeNull();
  });
  it('pauses a playing clock', () => {
    const h = createClock({ duration: 1000, rate: 1 });
    holdAt(h, 500);
    expect(h.clock.rate).toBe(0);
    expect(h.clock.elapsed).toBe(500);
  });
  it('releases on a rate change, so a later declare clamps', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 2500);
    h.clock.rate = 1;
    expect(hold.pending()).toBeNull();
    h.clock.rate = 0;
    h.declare({ duration: 3000 });
    expect(h.clock.elapsed).toBe(1000);
  });
  it('releases on a seek by someone else', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 2500);
    h.clock.seek(200);
    expect(hold.pending()).toBeNull();
    h.declare({ duration: 3000 });
    expect(h.clock.elapsed).toBe(200);
  });
  it('null follows the span start across an origin move', () => {
    const h = createClock({ duration: 1000, origin: -500 });
    const hold = holdAt(h, null);
    expect(h.clock.elapsed).toBe(0);
    h.declare({ duration: 1000, origin: 200 });
    expect(h.clock.elapsed).toBe(0);
    expect(hold.pending()).toBeNull();
  });
  it('a hold with an origin keeps the shown time across a move', () => {
    const h = createClock({ duration: 1000, origin: 0 });
    holdAt(h, 800);
    h.declare({ duration: 1000, origin: -100 });
    expect(h.clock.origin + h.clock.elapsed).toBe(800);
  });
  it('release is idempotent and unsubscribes', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 2500);
    hold.release();
    hold.release();
    expect(hold.pending()).toBeNull();
    h.declare({ duration: 3000 });
    expect(h.clock.elapsed).toBe(1000);
  });
  it('never holds a clock that is not seekable', () => {
    const h = createClock({ duration: 1000, seekable: false });
    const hold = holdAt(h, 500);
    expect(hold.pending()).toBeNull();
    expect(h.clock.elapsed).toBe(0);
  });
  it('waits at the end of the first pass for a time past it', () => {
    const h = createClock({ duration: 1000, loop: true });
    const hold = holdAt(h, 2500);
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([1000, 0, 1]);
    expect(hold.pending()).toBe(2500);
    h.clock.duration = 3000;
    expect(h.clock.elapsed).toBe(2500);
    expect(hold.pending()).toBeNull();
  });
  it('round-trips the time a looping clock shows within its pass', () => {
    const h = createClock({ duration: 3000, loop: true, origin: -500 });
    h.clock.seek(7600);
    const shown = shownInPass(h.clock);
    expect(shown).toBe(1100);
    const back = createClock({ duration: 3000, loop: true, origin: -500 });
    expect(holdAt(back, shown).pending()).toBeNull();
    expect(shownInPass(back.clock)).toBe(1100);
    const end = createClock({ duration: 3000, loop: true });
    end.clock.seek(6000, 'end');
    const atEnd = shownInPass(end.clock);
    holdAt(back, atEnd - 500);
    expect([back.clock.pass, back.clock.phase]).toEqual([0, 1]);
  });
  it('shows a pass boundary as the pass the clock reads it in, as its phase does', () => {
    const h = createClock({ duration: 100, loop: 3, origin: 10 });
    h.clock.seek(200);
    expect([h.clock.phase, shownInPass(h.clock)]).toEqual([0, 10]);
    h.clock.seek(200, 'end');
    expect([h.clock.phase, shownInPass(h.clock)]).toEqual([1, 110]);
    h.clock.seek(300);
    expect([h.clock.phase, shownInPass(h.clock)]).toEqual([1, 110]);
    const open = createClock({ origin: 5 });
    open.clock.seek(1234);
    expect(shownInPass(open.clock)).toBe(1239);
  });
  it('holds a time on a pass boundary of a looping clock as the end of the pass before', () => {
    const h = createClock({ duration: 1000, loop: true });
    const hold = holdAt(h, 1000);
    expect(h.clock.elapsed).toBe(1000);
    expect([h.clock.pass, h.clock.phase]).toEqual([0, 1]);
    expect(hold.pending()).toBeNull();
    holdAt(h, 0);
    expect([h.clock.pass, h.clock.phase]).toEqual([0, 0]);
  });
});

describe('holdPosition', () => {
  it('comes back in the pass it stood in, with what is left of the run', () => {
    const h = createClock({ duration: 1000, loop: 3 });
    const hold = holdPosition(h, { elapsed: 2500 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.ended]).toEqual([2500, 2, false]);
    expect(hold.pending()).toBeNull();
    holdPosition(h, { elapsed: 3000 });
    expect(h.clock.ended).toBe(true);
  });
  it('stands at the end of a pass another follows when the position did', () => {
    const h = createClock({ duration: 1000, loop: 3 });
    holdPosition(h, { elapsed: 2000, passEnd: true });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 1]);
  });
  it('waits for a run long enough to reach it, then reaches it', () => {
    const h = createClock({ duration: 1000, loop: 2 });
    const hold = holdPosition(h, { elapsed: 2500 });
    expect(h.clock.elapsed).toBe(2000);
    expect(hold.pending()).toBe(2500);
    h.declare({ duration: 1000, loop: 3 });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([2500, 2]);
    expect(hold.pending()).toBeNull();
  });
  it('splits a recorded position into its pass as the clock does, where the quotient rounds up a pass', () => {
    // 54.91…/0.8448… rounds to 65, though 65 passes of 0.8448… run past 54.91…: it stands near the end of pass 64.
    const from = 0.8448756034500764;
    const h = createClock({ duration: 2 * from, loop: true });
    holdPosition(h, { elapsed: 54.91691422425496, duration: from, origin: 0.5 });
    expect(h.clock.pass).toBe(64);
    expect(h.clock.elapsed).toBeCloseTo(64 * 2 * from + 0.5 + from, 9);
  });
  it('converts a position recorded under another span, keeping its pass', () => {
    const h = createClock({ duration: 2000, loop: 3 });
    const hold = holdPosition(h, { elapsed: 2500, duration: 1000 });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([4500, 2]);
    expect(hold.pending()).toBeNull();
    h.clock.duration = 1000;
    expect([h.clock.elapsed, h.clock.pass]).toEqual([2500, 2]);
  });
  it('reports the converted target while a run too short holds it back', () => {
    const h = createClock({ duration: 2000, loop: 2 });
    const hold = holdPosition(h, { elapsed: 2500, duration: 1000 });
    expect(h.clock.elapsed).toBe(4000);
    expect(hold.pending()).toBe(4500);
    h.clock.loop = 3;
    expect(h.clock.elapsed).toBe(4500);
    expect(hold.pending()).toBeNull();
  });
  it('keeps the shown time across a recorded origin, and a pass end', () => {
    const h = createClock({ duration: 1000, loop: 3, origin: 0 });
    holdPosition(h, { elapsed: 1200, origin: -100 });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([1100, 1]);
    holdPosition(h, { elapsed: 1000, duration: 500, passEnd: true });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([1500, 1]);
    holdPosition(h, { elapsed: 1000, duration: 500 });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([2000, 2]);
  });
});

describe('a hold and a ramp', () => {
  it('releases when a ramp starts the held clock', () => {
    const h = createClock({ duration: 1000 });
    const hold = holdAt(h, 500);
    expect(h.clock.ramping).toBe(false);
    h.clock.ramp(1, 300);
    expect(h.clock.ramping).toBe(true);
    // A declaration before the first frame of the ramp, which a hold still in place would answer with a seek.
    h.declare({ duration: 1000, origin: 100 });
    expect(h.clock.elapsed).toBe(400);
    h.clock.sync(0);
    h.clock.sync(100);
    const moved = h.clock.elapsed;
    expect(moved).toBeGreaterThan(400);
    expect(hold.pending()).toBeNull();
    h.declare({ duration: 2000, origin: 100 });
    expect(h.clock.elapsed).toBe(moved);
    h.clock.sync(400);
    expect(h.clock.ramping).toBe(false);
  });
});

describe('holdPosition at an ended run', () => {
  it('reads it as the end of the last pass, as declare does', () => {
    const h = createClock({ duration: 100 });
    holdPosition(h, { elapsed: 100, origin: -10 });
    expect([h.clock.elapsed, shownInPass(h.clock)]).toEqual([90, 90]);
    const d = createClock({ duration: 100, start: 'end' });
    d.declare({ duration: 100, origin: 10 });
    const e = createClock({ duration: 100, origin: 10 });
    holdPosition(e, { elapsed: 100, origin: 0 });
    expect([e.clock.elapsed, shownInPass(e.clock)]).toEqual([d.clock.elapsed, 100]);
  });
  it('keeps the time shown in the last pass across a duration change', () => {
    const h = createClock({ duration: 200 });
    const hold = holdPosition(h, { elapsed: 100, duration: 100 });
    expect([h.clock.elapsed, h.clock.ended]).toEqual([100, false]);
    expect(hold.pending()).toBeNull();
    const l = createClock({ duration: 200, loop: 2 });
    holdPosition(l, { elapsed: 200, duration: 100 });
    expect([l.clock.elapsed, l.clock.pass]).toEqual([300, 1]);
  });
});

describe('pending', () => {
  it('reads a holdAt met when the clock stands where the hold sought, whatever the float round trip', () => {
    const h = createClock({ duration: 1000, origin: 0.7 });
    const hold = holdAt(h, 3.1);
    expect(h.clock.elapsed).toBe(3.1 - 0.7);
    expect(hold.pending()).toBeNull();
  });
  it('reads a holdPosition past its pass end as waiting, as holdAt does', () => {
    const a = createClock({ duration: 1000 });
    const at = holdAt(a, 1500);
    const p = createClock({ duration: 1000 });
    const position = holdPosition(p, { elapsed: 500, origin: 1000 });
    expect([a.clock.elapsed, p.clock.elapsed]).toEqual([1000, 1000]);
    expect(at.pending()).toBe(1500);
    expect(position.pending()).toBe(1500);
    p.clock.duration = 2000;
    expect(p.clock.elapsed).toBe(1500);
    expect(position.pending()).toBeNull();
    const before = createClock({ duration: 1000, origin: 100 });
    expect(holdPosition(before, { elapsed: 50, origin: 0 }).pending()).toBe(-50);
  });
});

describe('holdPosition after the declared duration changed', () => {
  it('keeps the pass and shown time a record made at the declared duration stood in', () => {
    const before = createClock({ duration: 1000, loop: true });
    before.clock.seek(2500);
    const at = clockPosition(before.clock, 1000, 0, true);
    expect(at.duration).toBeUndefined();
    const after = createClock({ duration: 2000, loop: true });
    holdPosition(after, at);
    expect(after.clock.pass).toBe(2);
    expect(after.clock.elapsed).toBe(4500);
  });
});

describe('holdPosition far out', () => {
  it('stands a time that rounds onto its pass line at that pass end, as placeIn does', () => {
    const pass = 9_007_199_254_741;
    const h = createClock({ duration: 1000, loop: true, origin: -1.5 });
    holdPosition(h, { elapsed: pass * 1000 + 998, duration: 1000, origin: 0 });
    expect(h.clock.pass).toBe(pass);
    expect(h.clock.phase).toBe(1);
  });
});

describe('shownInPass far out', () => {
  it('keeps a fractional origin on an elapsed too large to hold it', () => {
    expect(shownInPass({ origin: 0.5, elapsed: 1e17, duration: 1000, pass: 1e14 })).toBe(0.5);
  });
});

describe('a hold and a seek across its pass line', () => {
  it('lets go when someone else moves the clock to the other side of the line it holds', () => {
    const h = createClock({ duration: 1000, loop: true });
    const hold = holdAt(h, 1000);
    expect([h.clock.pass, h.clock.phase]).toEqual([0, 1]);
    h.clock.seek(1000, 'start');
    h.clock.duration = 2000;
    expect(h.clock.elapsed).toBe(2000);
    expect(hold.pending()).toBeNull();
  });
});

describe('holdPosition reads where the source stood from the record, not from the clock it holds', () => {
  it('keeps the pass and shown time of a record naming no duration as the clock resizes', () => {
    const h = createClock({ duration: 1000, loop: 2 });
    holdPosition(h, { elapsed: 1500 });
    expect([h.clock.elapsed, h.clock.pass]).toEqual([1500, 1]);
    h.clock.duration = 2000;
    expect([h.clock.elapsed, h.clock.pass]).toEqual([2500, 1]);
  });

  it('keeps the shown time of a record made at the declared origin on a clock of another origin', () => {
    const source = createClock({ duration: 1000 });
    source.clock.seek(300);
    const at = clockPosition(source.clock, 1000, 0, false);
    expect(at.origin).toBeUndefined();
    const h = createClock({ duration: 1000, origin: 100 });
    holdPosition(h, at);
    expect(h.clock.elapsed).toBe(200);
    expect(shownInPass(h.clock)).toBe(300);
  });

  it('keeps a recorded pass start in its pass on a clock of fewer, longer passes', () => {
    const source = createClock({ duration: 100, loop: 3 });
    source.clock.seek(100);
    const at = clockPosition(source.clock, 100, 0, 3);
    expect(at.pass).toBe(1);
    const h = createClock({ duration: 200 });
    const hold = holdPosition(h, at);
    expect(h.clock.elapsed).toBe(200);
    expect(hold.pending()).toBe(200);
    h.clock.loop = 3;
    expect(hold.pending()).toBeNull();
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([200, 1, 0]);
  });

  it('keeps the end of an ended run in its last pass after the loop count changes', () => {
    const source = createClock({ duration: 100, loop: 3 });
    source.clock.loop = 2;
    source.clock.seek(200);
    expect(source.clock.ended).toBe(true);
    const at = clockPosition(source.clock, 100, 0, 3);
    expect([at.loop, at.passEnd, at.pass]).toEqual([2, undefined, 1]);
    const h = createClock({ duration: 200, loop: 3 });
    holdPosition(h, at);
    expect([h.clock.elapsed, h.clock.pass]).toEqual([300, 1]);
  });

  it('stands a pass end recorded on a line its pass start and duration do not sum to exactly at that end', () => {
    const source = createClock({ duration: 0.1, loop: true });
    source.clock.seek(150, 'end');
    expect([source.clock.pass, source.clock.phase]).toEqual([1499, 1]);
    const at = clockPosition(source.clock, 0.1, 0, true);
    const h = createClock({ duration: 0.1, loop: true });
    holdPosition(h, at);
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([150, 1499, 1]);
    const wider = createClock({ duration: 0.2, loop: true });
    holdPosition(wider, at);
    expect(wider.clock.pass).toBe(1499);
    expect(wider.clock.elapsed).toBeCloseTo(1499 * 0.2 + 0.1, 9);
  });

  it('stands a pass end the clock read a hair short of its line at that end', () => {
    const source = createClock({ duration: 100, loop: true });
    source.clock.seek(4999.999999999996, 'end');
    expect([source.clock.pass, source.clock.phase]).toEqual([49, 1]);
    const at = clockPosition(source.clock, 100, 0, true);
    const h = createClock({ duration: 100, loop: true });
    holdPosition(h, at);
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([4999.999999999996, 49, 1]);
  });

  it('stands the end of a shorter run at the end of its pass on a clock of the same duration and more passes', () => {
    const source = createClock({ duration: 100, loop: 2 });
    source.clock.seek(200);
    const at = clockPosition(source.clock, 100, 0, 2);
    const h = createClock({ duration: 100, loop: 3 });
    holdPosition(h, at);
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([200, 1, 1]);
  });
});

describe('an ended record reopened, declared, toggled and held after its loop grows', () => {
  /** [pass, phase] of each way of standing at `at` once `{ duration: 1000 }`, ended, makes `loop` passes. */
  function readings(loop: boolean | number, at: ClockPosition) {
    const spec = { duration: 1000, loop };
    const reopened = createClock(spec, at).clock;
    const declared = createClock({ duration: 1000 });
    declared.clock.seek(1000);
    declared.declare(spec);
    const toggled = createClock({ duration: 1000 });
    toggled.clock.seek(1000);
    toggled.clock.loop = loop;
    const held = createClock({ duration: 1000 });
    holdPosition(held, at);
    held.clock.loop = loop;
    return [reopened, declared.clock, toggled.clock, held.clock].map((c) => [c.pass, c.phase]);
  }

  it('stands at the end of the pass it ended in, whichever way it comes back', () => {
    const ended = createClock({ duration: 1000, rate: 1 });
    ended.clock.sync(0);
    ended.clock.sync(1500);
    const at = clockPosition(ended.clock, 1000);
    expect(at.passEnd).toBeUndefined();
    for (const loop of [true, 2, 3]) {
      expect(readings(loop, at)).toEqual(Array(4).fill([0, 1]));
    }
  });

  it('stands at the end of its pass for a record that names no pass, held as the loop grows', () => {
    for (const duration of [1000, 500]) {
      const h = createClock({ duration: 1000 });
      holdPosition(h, { elapsed: 1000 });
      expect([h.clock.pass, h.clock.phase]).toEqual([0, 1]);
      h.clock.loop = 2;
      h.clock.duration = duration;
      expect([h.clock.pass, h.clock.phase]).toEqual([0, 1]);
    }
  });

  it('ends a fractional last pass off the line', () => {
    const h = createClock({ duration: 1000, loop: 1.5 });
    holdPosition(h, { elapsed: 1500 });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 0.5]);
    h.clock.loop = 3;
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([1500, 1, 0.5]);
  });
});

describe('holdPosition of a record made endless', () => {
  it('reads a null duration as a run that never ends, whatever measured says', () => {
    for (const measured of [undefined, null, 1000]) {
      const h = createClock({ duration: 1000 });
      h.clock.duration = Number.POSITIVE_INFINITY;
      const hold = holdPosition(h, { elapsed: 5000, duration: null, measured });
      expect([h.clock.elapsed, h.clock.pass]).toEqual([5000, 0]);
      expect(hold.pending()).toBeNull();
    }
  });
});


describe('positionOn', () => {
  const at: ClockPosition = { elapsed: 1500, rate: 1, measured: 1000, pass: 1, shownOrigin: 0 };

  it('gives a record back where the run counts as it did', () => {
    expect(positionOn({ duration: 1000, loop: 3 }, at)).toEqual({ at, reached: true, moved: false });
  });

  it('keeps the pass and the shown time on another span, and says where the run falls short', () => {
    const shifted = positionOn({ duration: 2000, origin: 100, loop: 3 }, at);
    expect(shifted).toMatchObject({ at: { elapsed: 2400, pass: 1, rate: 1 }, reached: true, moved: true });
    const short = positionOn({ duration: 400, loop: 3 }, at);
    expect(short).toMatchObject({ at: { elapsed: 800, pass: 1, passEnd: true }, reached: false });
  });

  it('keeps the elapsed on a clock that is not seekable', () => {
    const spec = { duration: 2000, seekable: false };
    expect(positionOn(spec, at)).toMatchObject({ at: { elapsed: 1500 }, reached: true });
    expect(positionOn({ ...spec, duration: 700 }, at)).toMatchObject({ at: { elapsed: 1500 }, reached: false });
  });
});

it('counts an origin-only move on an unseekable clock without dropping the pass end', () => {
  const at = { elapsed: 1000, rate: 0, measured: 1000, shownOrigin: 0, pass: 0, passEnd: true } as const;
  expect(positionOn({ duration: 1000, origin: 100, seekable: false }, at)).toEqual({
    at: { ...at, shownOrigin: 100 },
    reached: true,
    moved: true,
  });
});

it('uses the recorded loop to split a legacy position', () => {
  const h = createClock({ duration: 1000, origin: 100, loop: 2 });
  const hold = holdPosition(h, { elapsed: 1000, measured: 1000, shownOrigin: 0, loop: false });
  expect(h.clock.elapsed).toBe(900);
  expect(hold.pending()).toBeNull();
});

it('reaches a shorter pass whose duration exactly matches the recorded time', () => {
  const at = { elapsed: 16.7, rate: 0, measured: 100, shownOrigin: 1000 };
  const spec = { duration: 16.7, origin: 1000 };
  expect(positionOn(spec, at).reached).toBe(true);
  expect(holdPosition(createClock(spec), at).pending()).toBeNull();
});

it('releases a hold when a subscriber starts a ramp during its initial pause', () => {
  const h = createClock({ duration: 1000, rate: 1 });
  h.clock.subscribe(() => {
    if (h.clock.rate === 0 && !h.clock.ramping) h.clock.ramp(1, 200);
  });
  const hold = holdAt(h, 1500);
  expect(hold.pending()).toBeNull();
  expect(h.clock.elapsed).toBe(0);
});

it('releases a hold when a subscriber resumes during its first placement', () => {
  const h = createClock({ duration: 1000, loop: true });
  h.clock.subscribe(() => {
    if (h.clock.elapsed === 1000) h.clock.rate = 1;
  });
  expect(holdAt(h, 1500).pending()).toBeNull();
  expect(h.clock.rate).toBe(1);
});

it('releases a hold when a subscriber seeks during a later placement', () => {
  const h = createClock({ duration: 200 });
  const hold = holdAt(h, 300);
  h.clock.subscribe(() => {
    if (h.clock.elapsed === 300) h.clock.seek(50);
  });
  h.declare({ duration: 400 });
  expect(hold.pending()).toBeNull();
  expect(h.clock.elapsed).toBe(50);
});
