import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { EventTrack, SampledTrack, TimelineTrack, Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Timeline } from './Timeline';
import { buildLanes, nestedSpan, rulerExtent } from './lanes';
import { toRuler } from './rulerMap';

// The ruler reads 1000 ms over 500 px.
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const keysAt = (...times: number[]): Track =>
  ({ kind: 'sampled', label: 'x', keys: times.map((t, i) => ({ t, value: i })), onTick: () => {} }) as Track;

const nest = (over: Partial<Omit<TimelineTrack, 'timeline'>>, tracks: Track[], duration?: number): TimelineTrack =>
  ({ kind: 'timeline', label: 'n', at: 0, ...over, timeline: { tracks, ...(duration === undefined ? {} : { duration }) } });

/** The nested track's own row, and where its first child's keys sit on the ruler. */
function inside(track: TimelineTrack) {
  const row = buildLanes([track], new Set(['n']))[1]!;
  const { keys } = row.track as SampledTrack<number>;
  return { row, at: keys.map((k) => toRuler(row.map, k.t)) };
}
const bar = (track: TimelineTrack) => nestedSpan(buildLanes([track], new Set())[0]!);

const base = { duration: 1000, playhead: 0, onSeek: () => {} };
const innerTimes = (tracks: readonly Track[]) => ((tracks[0] as TimelineTrack).timeline.tracks[0] as SampledTrack<number>).keys.map((k) => k.t);

/** A timeline whose owner keeps every list it is sent, previews too, with its nested track open. */
function open(tracks: Track[], props: { mode?: 'graph' } = {}) {
  const onChange = vi.fn<(next: Track[]) => void>();
  function Owner() {
    const [held, setHeld] = useState(tracks);
    return <Timeline {...base} {...props} tracks={held} onInput={setHeld} onChange={(next) => { setHeld(next); onChange(next); }} />;
  }
  renderWithIcons(<Owner />);
  fireEvent.click(screen.getByTestId('timeline-disclosure'));
  return onChange;
}
const marks = () => [...document.querySelectorAll('[data-keyframe-index]')];
/** At a graph lane's top, where the highest key is, which is on the row for a key mark too. */
const Y = 2;
function drag(mark: Element, from: number, ...to: number[]) {
  fireEvent.pointerDown(mark, { clientX: from, clientY: Y, button: 0, buttons: 1, pointerId: 1 });
  for (const x of to) fireEvent.pointerMove(document, { clientX: x, clientY: Y, buttons: 1, pointerId: 1 });
  fireEvent.pointerUp(document, { clientX: to.at(-1)!, clientY: Y, buttons: 0, pointerId: 1 });
}

describe('rows inside a retimed nested timeline', () => {
  it('places keys by the rate', () => {
    expect(inside(nest({ at: 100, rate: 2 }, [keysAt(0, 200)])).at).toEqual([100, 200]);
  });

  it('places keys from the end of one played backward', () => {
    const { row, at } = inside(nest({ at: 100, rate: -2 }, [keysAt(0, 200, 1000)], 1000));
    expect(at).toEqual([600, 500, 100]);
    expect([row.start, row.end]).toEqual([100, 600]);
  });

  it('places keys through every timeline around them', () => {
    const inner = nest({ at: 100, rate: -1, label: 'n' }, [keysAt(0, 300)], 300);
    const rows = buildLanes([nest({ at: 50, rate: 2 }, [inner])], new Set(['n', 'n/n']));
    expect([0, 300].map((t) => toRuler(rows[2]!.map, t))).toEqual([250, 100]);
  });

  it('places keys where a remap\'s slice plays them', () => {
    const { row, at } = inside(nest({ at: 100, remap: { window: [200, 600], length: 800 } }, [keysAt(200, 400, 600)], 1000));
    expect(at).toEqual([100, 500, 900]);
    expect([row.start, row.end]).toEqual([100, 900]);
  });

  it('lays out one that stands still at its parent\'s speed', () => {
    expect(inside(nest({ at: 100, rate: 0 }, [keysAt(0, 200)])).at).toEqual([100, 300]);
  });

  it('ends a row where its duration ends at the rate, and cuts it to a window in the parent\'s time', () => {
    const { row } = inside(nest({ at: 200, rate: 2, window: [300, 900] }, [keysAt(0)], 1000));
    expect([row.start, row.end]).toEqual([300, 700]);
  });

  it('runs the bar over every pass, at the rate', () => {
    expect(bar(nest({ at: 200, rate: 2 }, [], 1000))).toEqual([200, 700]);
    expect(bar(nest({ at: 200, rate: -2, loop: 3 }, [], 1000))).toEqual([200, 1700]);
    expect(bar(nest({ at: 200, remap: { length: 300 } }, [], 1000))).toEqual([200, 500]);
    expect(bar(nest({ at: 200, loop: true }, [], 1000))).toEqual([200, Infinity]);
    expect(bar(nest({ at: 200, loop: true, window: [250, 400] }, [], 1000))).toEqual([250, 400]);
  });

  it('reaches the ruler to the last key where it plays', () => {
    expect(rulerExtent([nest({ at: 1000, rate: 0.5 }, [keysAt(0, 1000)])], Infinity)).toBe(3000);
  });

  it('reaches the ruler to the end of every finite pass, as far as each is shown playing', () => {
    const reach = (...tracks: Track[]) => rulerExtent(tracks, Infinity);
    expect(reach(nest({ at: 1000, loop: 3 }, [keysAt(0, 1000)], 1000))).toBe(4000);
    expect(reach(nest({ at: 1000, loop: 3, window: [0, 2500] }, [keysAt(0, 1000)], 1000))).toBe(2500);
    expect(reach(nest({ window: [0, 1200] }, [keysAt(0, 3000)]))).toBe(1200);
    const inner = nest({ loop: 3 }, [keysAt(0, 1000)], 1000);
    expect(reach(nest({ loop: 2 }, [inner], 2000))).toBe(4000);
    expect(reach(nest({ loop: 2 }, [inner]))).toBe(6000);
    expect(reach(nest({ at: 1000, loop: true }, [keysAt(0, 1000)], 1000))).toBe(2000);
    expect(reach(nest({ loop: true, window: [0, 5000] }, [keysAt(0, 1000)], 1000))).toBe(5000);
  });
});

describe('editing keys inside a retimed nested timeline', () => {
  it('draws, names, and drags a key where it plays', () => {
    const onChange = open([nest({ at: 100, rate: 2 }, [keysAt(0, 200)])]);
    expect((marks()[1] as HTMLElement).style.left).toBe('20%');
    expect(marks()[1]!.getAttribute('aria-label')).toBe('x key at 200ms');
    drag(marks()[1]!, 100, 150, 200);
    expect(innerTimes(onChange.mock.calls[0]![0])).toEqual([0, 600]);
  });

  it('snaps another row\'s key to it', () => {
    const steps = { kind: 'event', label: 'steps', events: [{ t: 600, fire: () => {} }] } as EventTrack;
    const onChange = open([nest({ at: 100, rate: 2 }, [keysAt(0, 200)]), steps]);
    drag(screen.getByTestId('timeline-event'), 300, 200, 102);
    expect((onChange.mock.calls[0]![0][1] as EventTrack).events[0]!.t).toBe(200);
  });

  it('steps a key along the ruler, either way the row plays', () => {
    const onChange = open([nest({ at: 100, rate: -2 }, [keysAt(0, 200)], 1000)]);
    fireEvent.keyDown(marks()[1]!, { key: 'ArrowRight' });
    expect(innerTimes(onChange.mock.calls[0]![0])).toEqual([0, 180]);
  });

  it('inserts a key under the pointer', () => {
    const onChange = open([nest({ at: 100, rate: -2 }, [keysAt(0, 1000)], 1000)]);
    fireEvent.doubleClick(screen.getAllByTestId('timeline-lane-track')[1]!, { clientX: 250 });
    expect(innerTimes(onChange.mock.calls[0]![0])).toEqual([0, 200, 1000]);
  });

  it.each([undefined, 'graph'] as const)('follows the pointer with the last key of one played backward, its owner keeping previews (%s)', (mode) => {
    // With no duration it plays from that key, so each preview moves where the row starts.
    const onChange = open([nest({ at: 400, rate: -1 }, [keysAt(0, 400)])], { mode });
    drag(marks()[1]!, 200, 220, 240, 250);
    expect(innerTimes(onChange.mock.calls[0]![0])[1]).toBeCloseTo(300, 6);
  });

  it('drags and steps a graphed key where it plays', () => {
    const onChange = open([nest({ at: 100, rate: -2 }, [keysAt(0, 200)], 1000)], { mode: 'graph' });
    fireEvent.keyDown(marks()[1]!, { key: 'ArrowRight' });
    expect(innerTimes(onChange.mock.calls[0]![0])).toEqual([0, 180]);
    drag(marks()[1]!, 255, 230, 205);
    expect(innerTimes(onChange.mock.calls[1]![0])[1]).toBeCloseTo(380, 6);
  });
});
