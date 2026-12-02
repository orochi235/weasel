import { describe, expect, it } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';
import type { NestedTimeline } from './types';

const START = 5000;

describe('an edit to a nested timeline on a booked timeline', () => {
  it("books a standing event once, though the edit moved where its timeline stops", () => {
    let now = START;
    const booked: number[] = [];
    const nested: NestedTimeline = {
      duration: 400,
      tracks: [{ kind: 'event', events: [{ t: 150, book: (when) => { booked.push(when); } }] }],
    };
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{ kind: 'timeline', at: 0, timeline: nested }],
    });
    const frame = (wall: number): void => { now = START + wall; tl.advance(wall); };
    frame(0);
    frame(60);
    expect(booked).toEqual([START + 150]);
    tl.handle.edit(() => { nested.duration = 500; });
    frame(70);
    frame(80);
    expect(booked).toEqual([START + 150]);
  });
});
