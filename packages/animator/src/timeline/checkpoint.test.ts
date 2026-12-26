/** `TimelineHandle.checkpoint`: a way back to the whole position, laps, finish, and fired events included. */
import { describe, expect, it, vi } from 'vitest';
import { makeTimeline, numberTrack } from './createTimeline.test-harness';

describe('a timeline checkpoint', () => {
  it('measures each seek from the lap it was taken in, and gives back the laps they spent', () => {
    const tl = makeTimeline({ loop: 2 });
    tl.advance(0);
    tl.handle.pause();
    const back = tl.handle.checkpoint();
    tl.handle.seek(125);
    expect(tl.handle.time()).toBe(25);
    back();
    tl.handle.seek(150);
    expect(tl.handle.time()).toBe(50);
    back();
    expect(tl.handle.time()).toBe(0);
    expect(tl.handle.loop()).toBe(2);
  });

  it('keeps the start of the first lap the end it plays back to', () => {
    const tl = makeTimeline({ loop: 2 });
    tl.advance(0);
    const back = tl.handle.checkpoint();
    tl.handle.seek(150);
    back();
    tl.handle.setTimeScale(-1);
    tl.advance(-40);
    expect(tl.handle.time()).toBe(0);
  });

  it('leaves a finished timeline finished, without a second onDone', () => {
    const onDone = vi.fn();
    const tl = makeTimeline({ onDone });
    tl.advance(0);
    expect(tl.advance(100)).toBe(true);
    const back = tl.handle.checkpoint();
    tl.handle.seek(0);
    tl.handle.seek(50);
    back();
    expect(tl.handle.time()).toBe(100);
    tl.advance(0);
    tl.advance(30);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(tl.handle.time()).toBe(100);
  });

  it('does not fire again an event at the time it puts the playhead back to', () => {
    const fire = vi.fn();
    const tl = makeTimeline({ tracks: [numberTrack(() => {}), { kind: 'event', events: [{ t: 50, fire }] }] });
    tl.advance(0);
    tl.advance(50);
    expect(fire).toHaveBeenCalledTimes(1);
    const back = tl.handle.checkpoint();
    tl.handle.seek(80);
    back();
    expect(tl.handle.time()).toBe(50);
    tl.advance(60);
    expect(tl.handle.time()).toBe(60);
    expect(fire).toHaveBeenCalledTimes(1);
  });
});
