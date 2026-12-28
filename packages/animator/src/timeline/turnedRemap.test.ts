/** Events under a remap whose curve turns back: the same ones, at the same times, however long the frames are. */
import { curve, type Remap } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';
import { nestedTime } from './nestedClock';
import type { TimelineTrack } from './types';

const START = 5000;
const LENGTH = 400;
const LOOKAHEAD = 50;

interface Heard { t: number; at: number }

/** Plays a nested timeline with an event every 10 ms of its own 100 in frames of `every` ms; what fired and what was
 *  booked, each with the parent time it was placed at. */
function played(more: Partial<TimelineTrack>, every: number, from?: number) {
  const fired: Heard[] = [];
  const booked: Heard[] = [];
  let wall = 0;
  const events = Array.from({ length: 11 }, (_, i) => i * 10);
  const track: TimelineTrack = {
    kind: 'timeline',
    at: 30,
    timeline: {
      duration: 100,
      tracks: [{
        kind: 'event',
        events: events.map((t) => ({
          t,
          fire: (lateBy: number) => { fired.push({ t, at: (from ?? 0) + wall - lateBy }); },
          book: (when: number) => { booked.push({ t, at: (from ?? 0) + when - START }); },
        })),
      }],
    },
    ...more,
  };
  const tl = makeTimeline({
    duration: 2000,
    booking: { clock: { now: () => START + wall }, lookahead: LOOKAHEAD },
    tracks: [track],
  });
  const end = 1500;
  tl.advance(0);
  if (from !== undefined) tl.handle.seek(from);
  for (wall = every; wall < end; wall += every) tl.advance(wall);
  wall = end;
  tl.advance(end);
  return { fired, booked, track };
}

const times = (got: Heard[]): number[] => got.map((h) => h.t);

const same = (got: Heard[], want: Heard[]): void => {
  expect(times(got)).toEqual(times(want));
  for (const [i, h] of got.entries()) expect(h.at).toBeCloseTo(want[i]!.at, 6);
};

const remaps: [string, Remap][] = [
  ['there and back', { curve: { linear: [0, 1, 0] }, length: LENGTH }],
  ['back first, then ahead', { curve: { linear: [0.5, 0.1, 0.9] }, length: LENGTH }],
  ['ahead twice', { curve: { linear: [0, 0.75, 0.25, 1] }, length: LENGTH }],
  ['a bezier past both ends', { window: [20, 80], curve: { bezier: [0.4, -0.8, 0.6, 1.8] }, length: LENGTH }],
  ['a window played back along a bezier', { window: [80, 20], curve: { bezier: [0.4, -0.8, 0.6, 1.8] }, length: LENGTH }],
  ['a function', { curve: (u) => 0.5 - 0.45 * Math.cos(5 * Math.PI * u), length: LENGTH }],
  ['a jump ahead on the way back', { curve: { linear: [[1, 0], [0.5, 0.5], [0.8, 0.5], [0, 1]] }, length: LENGTH }],
  ['steps', { curve: { steps: 4 }, length: LENGTH }],
];

describe.each(remaps)('a remap that runs %s', (_name, remap) => {
  it.each<Partial<TimelineTrack>>([{}, { rate: 2, loop: 3 }, { rate: 0.5, window: [60, 800] }])(
    'fires and books the same events over any frames: %j',
    (more) => {
      const fine = played({ remap, ...more }, 1);
      if (!more.window) expect(fine.fired.length).toBeGreaterThan(0);
      for (const every of [7, 16, 90, 1500]) {
        const long = played({ remap, ...more }, every);
        same(long.fired, fine.fired);
        // What a frame longer than the lookahead skips over is booked late, for when it is found.
        if (every < LOOKAHEAD) same(long.booked, fine.booked);
        else expect(times(long.booked)).toEqual(times(fine.booked));
      }
      same(fine.booked, fine.fired);
    },
  );

  it('places each event where its clock reaches it', () => {
    const { fired, track } = played({ remap }, 1500);
    for (const { t, at } of fired) {
      const into = at - track.at;
      // A step or a jump passes its events at one time, so its clock is on one side of them just before.
      expect(nestedTime(track, into + 1e-6)).toBeGreaterThanOrEqual(t - 1e-3);
      expect(nestedTime(track, into - 1e-6)).toBeLessThanOrEqual(t + 1e-3);
    }
  });

  it('fires the same events after a seek into it, over any frames', () => {
    for (const from of [30, 77, 130, 230, 330]) {
      const fine = played({ remap }, 1, from);
      const long = played({ remap }, 1500, from);
      same(long.fired, fine.fired);
    }
  });
});

describe('an event where a remap turns', () => {
  const thereAndBack: Remap = { curve: { linear: [1, 0.5, 1] }, length: LENGTH };

  it('fires going forward to the end of a stretch, and not again setting out from where the clock ran back to', () => {
    const { fired, booked } = played({ remap: thereAndBack }, 1500);
    expect(times(fired)).toEqual([60, 70, 80, 90, 100]);
    expect(times(booked)).toEqual(times(fired));
  });

  it('fires where a seek lands on the turn it goes forward from', () => {
    expect(times(played({ remap: thereAndBack }, 1, 230).fired)).toEqual([50, 60, 70, 80, 90, 100]);
    expect(times(played({ remap: thereAndBack }, 1500, 230).fired)).toEqual([50, 60, 70, 80, 90, 100]);
  });
});

it('places an event under an eased remap where the curve reaches it', () => {
  const { booked } = played({ remap: { curve: 'ease-in', length: LENGTH } }, 16);
  expect(booked).toHaveLength(11);
  for (const { t, at } of booked) expect(curve('ease-in')((at - 30) / LENGTH) * 100).toBeCloseTo(t, 4);
});

it('neither fires nor books, on entering a window partway through a hold, the event its clock came to before', () => {
  const { fired, booked } = played({ remap: { curve: { steps: 4 }, length: LENGTH }, window: [60, 200] }, 7);
  expect(times(fired)).toEqual([10, 20]);
  expect(times(booked)).toEqual([10, 20]);
});

it('fires an event at the end of a retimed run that a seek lands on', () => {
  expect(times(played({ rate: 2 }, 16, 80).fired)).toEqual([100]);
});
