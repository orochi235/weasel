import { describe, expect, it, vi } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';

/** A 100 ms timeline played to its end and retired. */
function finished() {
  const onDone = vi.fn();
  const tl = makeTimeline({ onDone });
  tl.advance(0);
  expect(tl.advance(100)).toBe(true);
  expect(onDone).toHaveBeenCalledTimes(1);
  return { ...tl, onDone };
}

describe('a finished timeline played backward from its end', () => {
  it('does not finish again on the first frame after a seek revives it', () => {
    const tl = finished();
    tl.handle.setTimeScale(-1);
    tl.handle.seek(100);
    expect(tl.advance(0)).toBe(false);
    expect(tl.onDone).toHaveBeenCalledTimes(1);
    tl.advance(-40);
    expect(tl.handle.time()).toBe(60);
  });

  it('is revived by setTimeScale alone', () => {
    const tl = finished();
    tl.handle.setTimeScale(-1);
    expect(tl.advance(0)).toBe(false);
    tl.advance(-40);
    expect(tl.handle.time()).toBe(60);
    tl.advance(-100);
    expect(tl.handle.time()).toBe(0);
    expect(tl.onDone).toHaveBeenCalledTimes(2);
  });

  it('is revived by resume after rewinding to 0 at a negative scale and turning forward', () => {
    const tl = finished();
    tl.handle.setTimeScale(-1);
    tl.advance(0);
    expect(tl.advance(-100)).toBe(true);
    tl.handle.pause();
    tl.handle.setTimeScale(1);
    tl.handle.resume();
    tl.advance(0);
    tl.advance(30);
    expect(tl.handle.time()).toBe(30);
  });

  it('turned forward again with no frame between, stays finished', () => {
    const tl = finished();
    tl.handle.setTimeScale(-0.5);
    tl.handle.setTimeScale(1);
    tl.advance(0);
    tl.advance(300);
    expect(tl.handle.time()).toBe(100);
    expect(tl.onDone).toHaveBeenCalledTimes(1);
  });
});
