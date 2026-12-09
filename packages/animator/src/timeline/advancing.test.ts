import { describe, expect, it } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';

describe('advancing', () => {
  it('reads a playing timeline as advancing, and a paused or canceled one as not', () => {
    const { handle } = makeTimeline({});
    expect(handle.advancing()).toBe(true);
    handle.pause();
    expect(handle.advancing()).toBe(false);
    handle.resume();
    handle.cancel();
    expect(handle.advancing()).toBe(false);
  });

  it('reads a zero rate as not advancing', () => {
    const { handle } = makeTimeline({});
    handle.setTimeScale(0);
    expect(handle.advancing()).toBe(false);
  });

  it('stays stopped when a loop is turned on after the last pass ended', () => {
    const { handle, advance } = makeTimeline({ loop: false });
    advance(150);
    expect(handle.advancing()).toBe(false);
    handle.setLoop(true);
    expect(handle.advancing()).toBe(false);
  });

  it("reads a reverse from the start of a later lap as advancing, and from the first lap's start as not", () => {
    const { handle, advance } = makeTimeline({ loop: true });
    advance(150);
    handle.seek(0);
    handle.setTimeScale(-1);
    expect(handle.advancing()).toBe(true);

    const first = makeTimeline({ loop: true });
    first.handle.setTimeScale(-1);
    expect(first.handle.advancing()).toBe(false);
  });
});

describe('playsBackward', () => {
  it("reads the timeline's own sign, a zero one included, turned around by the animator's direction", () => {
    let direction = 1;
    const { handle } = makeTimeline({ direction: () => direction });
    expect(handle.playsBackward()).toBe(false);
    handle.setTimeScale(-0);
    expect(handle.playsBackward()).toBe(true);
    direction = -1;
    expect(handle.playsBackward()).toBe(false);
    handle.setTimeScale(1);
    expect(handle.playsBackward()).toBe(true);
  });
});
