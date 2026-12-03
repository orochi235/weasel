import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeTimeline, type MakeTimelineOptions } from './createTimeline.test-harness';
import { windowSpan } from './booking';
import { createTimeline } from './createTimeline';
import type { EventTrack, TimelineEvent, TimelineOptions, Track } from './types';

const START = 5000;

interface Booked { label: string; when: number; stopped: boolean }

/** A timeline on a fake clock whose events record every booking. `frame(wall)`
 *  moves the clock to `START + wall` and ticks the timeline at `virtual`, which
 *  is `wall` at a time scale of 1. */
function rig(opts: MakeTimelineOptions & { lookahead?: number; maxLate?: number }) {
  let now = START;
  const log: Booked[] = [];
  const tl = makeTimeline({
    ...opts,
    booking: { clock: { now: () => now }, lookahead: opts.lookahead ?? 100, maxLate: opts.maxLate },
  });
  return {
    ...tl,
    log,
    live: () => log.filter((b) => !b.stopped),
    whens: () => log.map((b) => b.when),
    setClock: (wall: number) => { now = START + wall; },
    frame: (wall: number, virtual = wall) => { now = START + wall; tl.advance(virtual); },
  };
}

function bookingEvent(log: Booked[], t: number, label = `@${t}`): TimelineEvent {
  return {
    t,
    book: (when) => {
      const entry = { label, when, stopped: false };
      log.push(entry);
      return { stop: () => { entry.stopped = true; } };
    },
  };
}

/** Builds the track after the rig, so its events write to the rig's log. */
function withEvents(
  opts: MakeTimelineOptions & { lookahead?: number; maxLate?: number },
  times: number[],
) {
  const track: EventTrack = { kind: 'event', events: [] };
  const r = rig({ ...opts, tracks: [track] });
  track.events = times.map((t) => bookingEvent(r.log, t));
  return { ...r, track };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('event booking', () => {
  it('books an event before its frame arrives, at its true time on the clock', () => {
    const r = withEvents({ duration: 1000 }, [150]);
    r.frame(0);
    expect(r.log).toEqual([]);
    r.frame(60);
    expect(r.log).toEqual([{ label: '@150', when: START + 150, stopped: false }]);
  });

  it('books an event keyed at t=0 on the very first tick', () => {
    const r = withEvents({ duration: 1000 }, [0]);
    r.frame(0);
    expect(r.whens()).toEqual([START]);
  });

  it('books each event once however many frames its window spans', () => {
    const r = withEvents({ duration: 1000 }, [150]);
    for (const wall of [60, 70, 80, 150, 200]) r.frame(wall);
    expect(r.log).toHaveLength(1);
  });

  it('books every event one long frame crossed, clamped to now', () => {
    const r = withEvents({ duration: 1000, lookahead: 10 }, [20, 30]);
    r.frame(0);
    r.frame(100);
    expect(r.whens()).toEqual([START + 100, START + 100]);
  });

  it('drops an event discovered later than maxLate instead of booking it', () => {
    const r = withEvents({ duration: 1000, lookahead: 10, maxLate: 50 }, [20, 70]);
    r.frame(0);
    r.frame(100);
    expect(r.log.map((b) => b.label)).toEqual(['@70']);
    expect(r.whens()).toEqual([START + 100]);
  });

  it('measures lookahead in clock ms, so a faster timeline books further ahead', () => {
    const r = withEvents({ duration: 1000 }, [150]);
    r.handle.setTimeScale(2);
    r.frame(0);
    expect(r.whens()).toEqual([START + 75]);
  });

  it('calls fire on the crossing frame as well as booking ahead of it', () => {
    const fired: number[] = [];
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 1000, tracks: [track] });
    track.events = [{ ...bookingEvent(r.log, 50), fire: (lateBy) => fired.push(lateBy) }];
    r.frame(0);
    expect(r.log).toHaveLength(1);
    expect(fired).toEqual([]);
    r.frame(60);
    expect(fired).toEqual([10]);
    expect(r.log).toHaveLength(1);
  });

  it('books a nested timeline event at its root time', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({
      duration: 2000,
      tracks: [{ kind: 'timeline', at: 1000, timeline: { tracks: [track] } }],
    });
    track.events = [bookingEvent(r.log, 10)];
    r.frame(0);
    r.frame(950);
    expect(r.whens()).toEqual([START + 1010]);
  });

  it('books each place one timeline is nested, as it fires each', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const nested = { tracks: [track] };
    const r = rig({
      duration: 2000,
      lookahead: 1000,
      tracks: [{ kind: 'timeline', at: 0, timeline: nested }, { kind: 'timeline', at: 100, timeline: nested }],
    });
    track.events = [bookingEvent(r.log, 500)];
    r.frame(0);
    expect(r.whens()).toEqual([START + 500, START + 600]);
  });

  it('books an event track placed both at the root and nested', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 2000, lookahead: 1000, tracks: [{ kind: 'timeline', at: 100, timeline: { tracks: [track] } }, track] });
    track.events = [bookingEvent(r.log, 500)];
    r.frame(0);
    r.frame(50);
    expect(r.whens().sort()).toEqual([START + 500, START + 600]);
  });

  it('books each of two places one track is nested at the same time, as it fires each', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const nested = { tracks: [track] };
    const r = rig({
      duration: 1000,
      tracks: [{ kind: 'timeline', at: 0, timeline: nested }, { kind: 'timeline', at: 0, timeline: nested }],
    });
    track.events = [bookingEvent(r.log, 50)];
    r.frame(0);
    expect(r.whens()).toEqual([START + 50, START + 50]);
  });

  it('books the longer of two places one track is nested at the same time to its own end', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({
      duration: 1000,
      loop: true,
      lookahead: 300,
      tracks: [
        { kind: 'timeline', at: 0, timeline: { duration: 100, tracks: [track] } },
        { kind: 'timeline', at: 0, timeline: { duration: 200, tracks: [track] } },
      ],
    });
    track.events = [bookingEvent(r.log, 150)];
    r.frame(0);
    expect(r.whens()).toEqual([START + 150]);
  });

  it('books nothing of a nested timeline past the duration it declares', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({
      duration: 2000,
      tracks: [{ kind: 'timeline', at: 1000, timeline: { duration: 50, tracks: [track] } }],
    });
    track.events = [bookingEvent(r.log, 10), bookingEvent(r.log, 80)];
    r.frame(0);
    r.frame(950);
    r.frame(1100);
    expect(r.whens()).toEqual([START + 1010]);
  });

  it('fires and books a nested timeline\'s events only inside its window, the out point left out', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({
      duration: 1000,
      lookahead: 1000,
      tracks: [{ kind: 'timeline', at: 0, window: [100, 200], timeline: { tracks: [track] } }],
    });
    const fired: number[] = [];
    track.events = [50, 100, 150, 200].map((t) => ({ ...bookingEvent(r.log, t), fire: () => { fired.push(t); } }));
    r.frame(0);
    expect(r.whens()).toEqual([START + 100, START + 150]);
    r.frame(300);
    expect(fired).toEqual([100, 150]);
    expect(r.log).toHaveLength(2);
  });

  it('warns once when an event can book but the timeline has no clock', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const book = vi.fn();
    const tl = makeTimeline({
      duration: 1000,
      tracks: [{ kind: 'event', events: [{ t: 0, book }, { t: 10, book }] }],
    });
    tl.advance(0);
    tl.advance(20);
    expect(book).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('event booking across transport changes', () => {
  it('does not book the span a seek skips, and retracts what it left behind', () => {
    const r = withEvents({ duration: 1000 }, [50, 250, 500]);
    r.frame(0);
    r.handle.seek(400);
    r.frame(20);
    expect(r.log).toEqual([
      { label: '@50', when: START + 50, stopped: true },
      { label: '@500', when: START + 100, stopped: false },
    ]);
  });

  it('books the event a seek landed on', () => {
    const r = withEvents({ duration: 1000 }, [0, 500]);
    r.frame(0);
    r.frame(600);
    r.handle.seek(500);
    r.frame(616);
    expect(r.whens()).toEqual([START, START + 600, START + 616]);
  });

  it('retracts on pause and rebooks against the clock on resume', () => {
    const r = withEvents({ duration: 1000 }, [80]);
    r.frame(0);
    r.setClock(10);
    r.handle.pause();
    expect(r.log[0].stopped).toBe(true);
    r.frame(300, 0);
    r.handle.resume();
    r.frame(500, 0);
    expect(r.live().map((b) => b.when)).toEqual([START + 580]);
  });

  it('leaves a booking the clock has already reached, and never books it twice', () => {
    const r = withEvents({ duration: 1000 }, [30]);
    r.frame(0);
    r.setClock(40);
    r.handle.pause();
    r.handle.resume();
    r.frame(40, 0);
    r.frame(100, 60);
    expect(r.log).toEqual([{ label: '@30', when: START + 30, stopped: false }]);
  });

  it('never retracts or rebooks an event whose book returned no stop', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 1000, tracks: [track] });
    const whens: number[] = [];
    track.events = [{ t: 80, book: (when) => { whens.push(when); } }];
    r.frame(0);
    r.handle.pause();
    r.handle.resume();
    r.frame(10);
    r.frame(100);
    expect(whens).toEqual([START + 80]);
  });

  it('does not book again an event a seek short of it left standing with no stop', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 1000, tracks: [track] });
    const whens: number[] = [];
    track.events = [{ t: 150, book: (when) => { whens.push(when); } }];
    r.frame(0);
    r.frame(90);
    r.handle.seek(100);
    r.frame(100);
    r.frame(160);
    expect(whens).toEqual([START + 150]);
  });

  it('books again an event with no stop that a seek back behind where it was booked will cross again', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 1000, tracks: [track] });
    const whens: number[] = [];
    track.events = [{ t: 150, book: (when) => { whens.push(when); } }];
    r.frame(0);
    r.frame(90);
    r.handle.seek(0);
    r.frame(100);
    r.frame(160);
    expect(whens).toEqual([START + 150, START + 240]);
  });

  it('books again an event a seek back past it will play again', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 1000, tracks: [track] });
    const whens: number[] = [];
    track.events = [{ t: 150, book: (when) => { whens.push(when); } }];
    r.frame(0);
    r.frame(90);
    r.frame(200);
    r.handle.seek(100);
    r.frame(210);
    expect(whens).toEqual([START + 150, START + 250]);
  });

  it('books again what the playhead played back over once it plays forward', () => {
    const r = withEvents({ duration: 1000 }, [300, 400]);
    for (let v = 0; v <= 500; v += 50) r.frame(v);
    r.handle.setTimeScale(-1);
    for (let v = 450; v >= 200; v -= 50) r.frame(1000 - v, v);
    r.handle.setTimeScale(1);
    for (let v = 250; v <= 450; v += 50) r.frame(1000 - 200 + (v - 200), v);
    expect(r.log.map((b) => b.label)).toEqual(['@300', '@400', '@300', '@400']);
  });

  it('books again what a backward lap crossing played back over', () => {
    const r = withEvents({ duration: 1000, loop: true }, [900]);
    for (let v = 0; v <= 1100; v += 50) r.frame(v);
    r.handle.setTimeScale(-1);
    for (let v = 1050; v >= 800; v -= 50) r.frame(2200 - v, v);
    r.handle.setTimeScale(1);
    for (let v = 850; v <= 1000; v += 50) r.frame(2200 - 800 + (v - 800), v);
    expect(r.log.filter((b) => !b.stopped).map((b) => b.label)).toEqual(['@900', '@900']);
  });

  it('retimes a pending booking when the time scale changes', () => {
    const r = withEvents({ duration: 1000 }, [80]);
    r.frame(0);
    r.handle.setTimeScale(2);
    r.frame(10, 20);
    expect(r.log).toEqual([
      { label: '@80', when: START + 80, stopped: true },
      { label: '@80', when: START + 40, stopped: false },
    ]);
  });

  it('leaves a booking a tiny scale change barely moves', () => {
    const r = withEvents({ duration: 1000 }, [80]);
    r.frame(0);
    r.handle.setTimeScale(1.001);
    r.frame(10, 10.01);
    expect(r.log).toHaveLength(1);
    expect(r.log[0].stopped).toBe(false);
  });

  it('retracts and rebooks an event an edit moved', () => {
    const r = withEvents({ duration: 1000 }, [80]);
    r.frame(0);
    r.setClock(10);
    r.handle.edit(() => { r.track.events[0].t = 90; });
    r.frame(10);
    expect(r.log).toEqual([
      { label: '@80', when: START + 80, stopped: true },
      { label: '@80', when: START + 90, stopped: false },
    ]);
  });

  it('books a track an edit adds from the playhead on, as it fires it', () => {
    const tracks: Track[] = [];
    const r = rig({ duration: 10000, tracks });
    r.frame(0);
    r.frame(3000);
    r.setClock(3000);
    r.handle.edit(() => {
      tracks.push({ kind: 'event', events: [100, 2000, 3050].map((t) => bookingEvent(r.log, t)) });
    });
    r.frame(3010);
    expect(r.log.map((b) => b.label)).toEqual(['@3050']);
  });

  it('books the tracks an edit put in place of the options\' array, as it fires them', () => {
    let now = START;
    const log: Booked[] = [];
    let tick: (v: number, s?: number) => boolean = () => true;
    const opts: TimelineOptions = {
      duration: 1000,
      tracks: [{ kind: 'event', events: [bookingEvent(log, 200, 'old')] }],
      booking: { clock: { now: () => now } },
    };
    const handle = createTimeline((seed) => {
      tick = seed.tick;
      return { id: seed.id, cancel() {}, pause() {}, resume() {}, setTimeScale() {}, timeScale: () => 1, isPaused: () => false };
    }, 1, opts);
    tick(0, 1);
    handle.edit(() => { opts.tracks = [{ kind: 'event', events: [bookingEvent(log, 50, 'new')] }]; });
    now = START + 10;
    tick(10, 1);
    expect(log.map((b) => b.label)).toEqual(['new']);
  });

  it('books a nested track moved back to where it was from the playhead on, not from where it left', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const nested = { kind: 'timeline' as const, at: 0, timeline: { tracks: [track] } };
    const r = rig({ duration: 10000, tracks: [nested] });
    track.events = Array.from({ length: 40 }, (_, i) => bookingEvent(r.log, (i + 1) * 100));
    r.frame(0);
    r.frame(150);
    expect(r.log.map((b) => b.label)).toEqual(['@100', '@200']);
    r.handle.edit(() => { nested.at = 20000; });
    r.frame(1000);
    r.frame(3000);
    r.handle.edit(() => { nested.at = 0; });
    r.frame(3010);
    expect(r.log.map((b) => b.label)).toEqual(['@100', '@200', '@3100']);
  });

  it('retracts pending bookings when canceled', () => {
    const r = withEvents({ duration: 1000 }, [80]);
    r.frame(0);
    r.handle.cancel();
    expect(r.log[0].stopped).toBe(true);
  });
});

describe('event booking on a loop', () => {
  it('books across the seam into the next lap at its true time, once per lap', () => {
    const r = withEvents({ duration: 100, loop: true }, [10]);
    for (const wall of [0, 50, 105, 150]) r.frame(wall);
    expect(r.log.map((b) => [b.when, b.stopped])).toEqual([
      [START + 10, false], [START + 110, false], [START + 210, false],
    ]);
  });

  it('does not book into a lap the loop policy will not play', () => {
    const r = withEvents({ duration: 100, loop: 2 }, [10]);
    for (const wall of [0, 50, 150, 190]) r.frame(wall);
    expect(r.whens()).toEqual([START + 10, START + 110]);
  });

  it('retracts a booking in a lap that setLoop(false) removed', () => {
    const r = withEvents({ duration: 100, loop: true }, [10]);
    r.frame(0);
    r.frame(50);
    r.handle.setLoop(false);
    expect(r.log.map((b) => [b.when, b.stopped])).toEqual([
      [START + 10, false], [START + 110, true],
    ]);
  });
});

describe('event booking clock mapping', () => {
  const FRAME = 16;

  it('books evenly spaced events evenly when the clock read jitters per frame', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 4000, tracks: [track] });
    track.events = Array.from({ length: 80 }, (_, i) => bookingEvent(r.log, i * 50));
    for (let k = 0; k * FRAME <= 4000; k += 1) {
      const wall = k * FRAME;
      r.frame(wall + (k % 2 ? 8 : 0), wall);
    }
    const settled = r.log.filter((_, i) => i * 50 >= 1000).map((b) => b.when);
    const gaps = settled.slice(1).map((w, i) => w - settled[i]);
    for (const gap of gaps) expect(Math.abs(gap - 50)).toBeLessThan(0.5);
  });

  it('follows a clock that drifts from the frame clock', () => {
    const RATE = 1.0005;
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 61000, tracks: [track] });
    track.events = Array.from({ length: 120 }, (_, i) => bookingEvent(r.log, i * 500));
    for (let k = 0; k * FRAME <= 60000; k += 1) {
      const wall = k * FRAME;
      r.frame(wall * RATE, wall);
    }
    const late = r.log.filter((_, i) => i * 500 >= 10000);
    late.forEach((b, j) => {
      const u = (j + 20) * 500;
      expect(Math.abs(b.when - (START + u * RATE))).toBeLessThan(1);
    });
  });

  it('resyncs to the clock after a jump the frame clock never saw', () => {
    const r = withEvents({ duration: 2000 }, [600]);
    for (let wall = 0; wall <= 500; wall += FRAME) r.frame(wall);
    r.frame(496 + 1000, 496);
    r.frame(506 + 1000, 506);
    expect(r.whens()).toEqual([START + 1000 + 600]);
  });
});

describe('event booking on an endless timeline', () => {
  it('books only within its lookahead, at finite clock times', () => {
    const r = withEvents({ duration: Infinity }, [0, 60_000]);
    r.frame(0);
    expect(r.whens()).toEqual([START]);
    r.frame(59_950);
    expect(r.whens()).toEqual([START, START + 60_000]);
  });

  it('retimes a booking on an endless timeline when the rate changes', () => {
    const r = withEvents({ duration: Infinity }, [150]);
    r.frame(0);
    r.frame(60);
    expect(r.live().map((b) => b.when)).toEqual([START + 150]);
    r.handle.setTimeScale(2);
    r.frame(70, 80);
    expect(r.live().map((b) => b.when)).toEqual([START + 70 + 35]);
  });
});

describe('event booking in a nested timeline of negative duration', () => {
  it('books the event at its start, as it fires it', () => {
    const track: EventTrack = { kind: 'event', events: [] };
    const r = rig({ duration: 2000, tracks: [{ kind: 'timeline', at: 1000, timeline: { duration: -5, tracks: [track] } }] });
    track.events = [bookingEvent(r.log, 0)];
    r.frame(0);
    r.frame(950);
    expect(r.whens()).toEqual([START + 1000]);
  });
});

describe('a nested timeline\'s window', () => {
  it('reads `[in, out)` as closed at the double just below its out point', () => {
    const track = { kind: 'timeline', window: [0, 200] } as unknown as Parameters<typeof windowSpan>[0];
    expect(windowSpan(track)[1]).toBe(199.99999999999997);
    const neg = { kind: 'timeline', window: [-400, -200] } as unknown as Parameters<typeof windowSpan>[0];
    expect(windowSpan(neg)[1]).toBe(-200.00000000000003);
    const zero = { kind: 'timeline', window: [-1, 0] } as unknown as Parameters<typeof windowSpan>[0];
    expect(windowSpan(zero)[1]).toBe(-Number.MIN_VALUE);
  });
});
