import { describe, expect, it } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';
import type { TimelineHandle } from './types';

const START = 5000;

describe('an event handler that pauses a booked timeline', () => {
  it('leaves that frame booking nothing past the pause', () => {
    let now = START;
    const booked: number[] = [];
    let handle: TimelineHandle | null = null;
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{
        kind: 'event',
        events: [
          { t: 100, fire: () => handle!.pause() },
          { t: 110, book: (when) => { booked.push(when); return { stop: () => {} }; } },
        ],
      }],
    });
    handle = tl.handle;
    const frame = (wall: number): void => { now = START + wall; tl.advance(wall); };
    frame(0);
    frame(5);
    frame(105);
    expect(handle.isPaused()).toBe(true);
    expect(booked).toEqual([]);
  });
});
