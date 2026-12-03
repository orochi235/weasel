import { describe, expect, it } from 'vitest';
import { createTimers, type Timed } from './timers';

/** Timers on a clock the test moves, and what each read of `due` woke. */
function rig() {
  const clock = { now: 0 };
  const timers = createTimers<Timed & { name: string }>(() => clock.now);
  const at = (t: number): string[] => {
    clock.now = t;
    return timers.due().map((w) => w.name);
  };
  let seq = 0;
  const one = (name: string): Timed & { name: string } => ({ name, seq: seq++ });
  return { clock, timers, at, one };
}

describe('timers on blits', () => {
  it('wakes each once its clock has run what it waits for, in the order they were made', () => {
    const r = rig();
    const a = r.one('a');
    const b = r.one('b');
    r.timers.arm(b, 40, 1);
    r.timers.arm(a, 40, 1);
    expect(r.at(32)).toEqual([]);
    expect(r.at(48)).toEqual(['a', 'b']);
    expect(r.at(64)).toEqual([]);
  });

  it('scales the wait by its rate, and wakes at once for nothing left', () => {
    const r = rig();
    const a = r.one('a');
    r.at(20);
    r.timers.arm(a, 80, 2);
    expect(r.at(59)).toEqual([]);
    expect(r.at(60)).toEqual(['a']);
    r.timers.arm(a, 0, 1);
    expect(r.at(60)).toEqual(['a']);
  });

  it('wakes nothing disarmed or dropped, and wakes one armed again', () => {
    const r = rig();
    const a = r.one('a');
    const b = r.one('b');
    r.timers.arm(a, 10, 1);
    r.timers.arm(b, 10, 1);
    r.timers.disarm(a);
    r.timers.drop(b);
    expect(b.timer).toBeUndefined();
    expect(r.at(50)).toEqual([]);
    r.timers.arm(a, 10, 1);
    expect(r.at(60)).toEqual(['a']);
  });

  it('forgets every timer on clear', () => {
    const r = rig();
    const a = r.one('a');
    r.timers.arm(a, 10, 1);
    r.timers.clear();
    expect(a.timer).toBeUndefined();
    expect(r.at(50)).toEqual([]);
  });
});
