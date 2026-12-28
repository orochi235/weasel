import { describe, expect, it } from 'vitest';
import { checkClip } from './clipShape';

const withKey = (key: object) => ({ version: 1, tracks: [{ kind: 'sampled', keys: [{ t: 0, value: 0 }, key] }] });

describe('checkClip', () => {
  it('refuses a key with no value, naming it', () => {
    expect(() => checkClip(JSON.parse(JSON.stringify(withKey({ t: 50, value: undefined }))))).toThrow(
      "bindClip: track 0's key 1 has no value.",
    );
  });

  it('takes a key whose value is null', () => {
    expect(() => checkClip(withKey({ t: 50, value: null }))).not.toThrow();
  });

  it('refuses keys out of time order, naming the key', () => {
    expect(() => checkClip({ version: 1, tracks: [{ kind: 'sampled', keys: [{ t: 100, value: 0 }, { t: 0, value: 1 }] }] })).toThrow(
      "bindClip: track 0's key 1's t is before the key ahead of it.",
    );
  });

  it('takes a weight as keys of finite numbers in time order, and refuses any other list', () => {
    const weighed = (weight: unknown) => ({ version: 1, tracks: [{ kind: 'sampled', keys: [{ t: 0, value: 0 }], weight }] });
    expect(() => checkClip(weighed([{ t: 0, value: 0 }, { t: 50, value: 1, easing: 'easeInOutSine' }]))).not.toThrow();
    expect(() => checkClip(weighed([]))).toThrow("bindClip: track 0's weight has no keys.");
    expect(() => checkClip(weighed([{ t: 0, value: 'x' }]))).toThrow("bindClip: track 0's weight's key 0's value is not a finite number.");
    expect(() => checkClip(weighed([{ t: 9, value: 0 }, { t: 0, value: 1 }]))).toThrow("bindClip: track 0's weight's key 1's t is before the key ahead of it.");
    expect(() => checkClip(weighed({ t: 0 }))).toThrow("bindClip: track 0's weight is neither a number, a name, nor a list of keys.");
  });

  it('refuses events out of time order, naming the event', () => {
    expect(() => checkClip({ version: 1, tracks: [{ kind: 'event', events: [{ t: 50, name: 'a' }, { t: 10, name: 'b' }] }] })).toThrow(
      "bindClip: track 0's event 1's t is before the event ahead of it.",
    );
  });

  it("refuses a timeline track's window or shown of the wrong type, naming it", () => {
    const nested = (extra: object) => ({ version: 1, tracks: [{ kind: 'timeline', at: 0, timeline: { tracks: [] }, ...extra }] });
    expect(() => checkClip(nested({ window: [100] }))).toThrow("bindClip: track 0's window is not two times.");
    expect(() => checkClip(nested({ window: 'ab' }))).toThrow("bindClip: track 0's window is not two times.");
    expect(() => checkClip(nested({ shown: 7 }))).toThrow("bindClip: track 0's shown is not a string.");
    expect(() => checkClip(nested({ window: [0, 10], shown: 'box' }))).not.toThrow();
    expect(() => checkClip(nested({ window: [0, null] }))).not.toThrow();
    expect(() => checkClip(nested({ window: [null, 10] }))).toThrow("bindClip: track 0's window is not two times.");
  });

  it('refuses a loop that is not a whole count, as a timeline does, naming it', () => {
    const looped = (loop: unknown) => ({ version: 1, loop, tracks: [] });
    expect(() => checkClip(looped(2.5))).toThrow("bindClip: the clip's loop is neither true, false nor a whole count.");
    expect(() => checkClip(looped(3))).not.toThrow();
    expect(() => checkClip(looped(true))).not.toThrow();
  });

  it('takes keys at one time', () => {
    expect(() => checkClip(withKey({ t: 0, value: 1 }))).not.toThrow();
  });
});
