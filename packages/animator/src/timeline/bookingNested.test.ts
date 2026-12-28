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

describe('a nested timeline placed at a fraction of a ms', () => {
  it('books each event once, where its place less the offset rounds short of its own time', () => {
    let now = START;
    const booked: number[] = [];
    const [at, t] = [0.2, 0.5];
    expect(at + t - at).toBeLessThan(t);
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{
        kind: 'timeline', at,
        timeline: { duration: 400, tracks: [{ kind: 'event', events: [{ t, book: (when) => { booked.push(when); } }, { t: 50, book: (when) => { booked.push(when); } }] }] },
      }],
    });
    for (const wall of [0, 16, 32, 80]) { now = START + wall; tl.advance(wall); }
    expect(booked).toHaveLength(2);
    expect(booked[0]).toBeCloseTo(START + 0.7);
    expect(booked[1]).toBeCloseTo(START + 50.2);
  });
});

describe('a book-only event inside a retimed nested timeline on a booked timeline', () => {
  it('is booked ahead, for where its rate places it', () => {
    let now = START;
    const booked: number[] = [];
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{
        kind: 'timeline', at: 0, rate: 2,
        timeline: { duration: 400, tracks: [{ kind: 'event', events: [{ t: 50, book: (when) => { booked.push(when); } }] }] },
      }],
    });
    const frame = (wall: number): void => { now = START + wall; tl.advance(wall); };
    frame(0);
    expect(booked).toEqual([START + 25]);
    frame(40);
    frame(60);
    expect(booked).toEqual([START + 25]);
  });

  it('books each pass of a loop once, as the lookahead reaches it', () => {
    let now = START;
    const booked: number[] = [];
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{
        kind: 'timeline', at: 100, loop: 3,
        timeline: { duration: 200, tracks: [{ kind: 'event', events: [{ t: 50, book: (when) => { booked.push(when); } }] }] },
      }],
    });
    const frame = (wall: number): void => { now = START + wall; tl.advance(wall); };
    for (let w = 0; w <= 900; w += 30) frame(w);
    expect(booked).toEqual([START + 150, START + 350, START + 550]);
  });

  it('books an event under a remap where its pass crosses it', () => {
    let now = START;
    const booked: number[] = [];
    const tl = makeTimeline({
      duration: 1000,
      booking: { clock: { now: () => now }, lookahead: 100 },
      tracks: [{
        kind: 'timeline', at: 0, remap: { window: [100, 300], length: 400 },
        timeline: { duration: 400, tracks: [{ kind: 'event', events: [{ t: 50, book: (when) => { booked.push(when); } }, { t: 200, book: (when) => { booked.push(when); } }] }] },
      }],
    });
    const frame = (wall: number): void => { now = START + wall; tl.advance(wall); };
    for (let w = 0; w <= 500; w += 30) frame(w);
    expect(booked).toEqual([START + 200]);
  });
});
