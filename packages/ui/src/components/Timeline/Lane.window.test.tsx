import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Track } from '@weasel-js/animator';
import { LaneUnderTest } from './LaneUnderTest.fixtures';
import { buildLanes } from './lanes';

const base = {
  window: { from: 1000, to: 2000 },
  mode: 'dope' as const,
  selection: null,
  onSelectionChange: () => {},
  onKeyInput: () => {},
  onKeyChange: () => {},
  onInsert: () => {},
  onExpandedChange: () => {},
  expanded: false,
  snapTimes: [] as number[],
};

const sampled = (times: number[]): Track => ({
  kind: 'sampled', label: 'x', keys: times.map((t) => ({ t, value: 0 })), onTick: () => {},
}) as Track;

describe('Lane marks at the window edges', () => {
  it('leaves keys centered outside the window untouchable, the ends included', () => {
    render(<LaneUnderTest {...base} row={buildLanes([sampled([990, 1000, 1500, 2000, 2010])], new Set())[0]!} />);
    const off = screen.getAllByTestId('timeline-key').map((k) => k.getAttribute('data-off-window'));
    expect(off).toEqual(['true', null, null, null, 'true']);
  });

  it('takes keys and segments wholly outside the window out of the tab order', () => {
    render(<LaneUnderTest {...base} row={buildLanes([sampled([200, 500, 1500, 2500, 2600])], new Set())[0]!} />);
    expect(screen.getAllByTestId('timeline-key').map((k) => k.tabIndex)).toEqual([-1, -1, 0, -1, -1]);
    expect(screen.getAllByTestId('timeline-segment').map((k) => k.tabIndex)).toEqual([-1, 0, 0, -1]);
  });

  it('tells keys a fraction of a ms apart by name, zoomed in far enough to draw them apart', () => {
    render(<LaneUnderTest {...base} window={{ from: 1000, to: 1001 }} row={buildLanes([sampled([1000.1, 1000.4])], new Set())[0]!} />);
    const names = screen.getAllByTestId('timeline-key').map((k) => k.getAttribute('aria-label'));
    expect(names).toEqual(['x key at 1.0001s', 'x key at 1.0004s']);
  });

  it('cuts a segment that starts before the window at its start', () => {
    render(<LaneUnderTest {...base} row={buildLanes([sampled([500, 1500, 2500])], new Set())[0]!} />);
    const [into, out] = screen.getAllByTestId('timeline-segment');
    expect(into!.style.left).toBe('0%');
    expect(into!.style.width).toBe('50%');
    expect(out!.style.left).toBe('50%');
    expect(out!.style.width).toBe('50%');
  });

  it.each([500, 2100])('omits a nested run at %d outside the window', (at) => {
    const nested = { kind: 'timeline', label: 'n', at, timeline: { duration: 400, tracks: [] } } as unknown as Track;
    render(<LaneUnderTest {...base} row={buildLanes([nested], new Set())[0]!} />);
    expect(screen.queryByTestId('timeline-nested')).toBeNull();
  });

  it.each([[500, 0], [1500, 1], [2100, 0]])('draws an empty nested run at %d only inside the window', (at, bars) => {
    const nested = { kind: 'timeline', label: 'n', at, timeline: { duration: 0, tracks: [] } } as unknown as Track;
    render(<LaneUnderTest {...base} row={buildLanes([nested], new Set())[0]!} />);
    expect(screen.queryAllByTestId('timeline-nested')).toHaveLength(bars);
  });

  it('cuts a nested bar that starts before the window at its start', () => {
    const nested = { kind: 'timeline', label: 'n', at: 800, timeline: { duration: 400, tracks: [] } } as unknown as Track;
    render(<LaneUnderTest {...base} row={buildLanes([nested], new Set())[0]!} />);
    const bar = screen.getByTestId('timeline-nested');
    expect(bar.style.left).toBe('0%');
    expect(bar.style.width).toBe('20%');
  });
});

describe('Lane marks under a windowed nested track', () => {
  it('marks a key outside the window, before it or past it, as never played', () => {
    const windowed = {
      kind: 'timeline', label: 'n', at: 0, window: [1100, 1500],
      timeline: { duration: 2000, tracks: [sampled([1050, 1200, 1750])] },
    } as unknown as Track;
    render(<LaneUnderTest {...base} row={buildLanes([windowed], new Set(['n']))[1]!} />);
    const past = screen.getAllByTestId('timeline-key').map((k) => k.getAttribute('data-past'));
    expect(past).toEqual(['true', null, 'true']);
  });

  it('cuts a nested bar to the window of the timeline around it', () => {
    const inner = { kind: 'timeline', label: 'i', at: 0, timeline: { duration: 2000, tracks: [] } } as unknown as Track;
    const windowed = { kind: 'timeline', label: 'n', at: 0, window: [1200, 1600], timeline: { tracks: [inner] } } as unknown as Track;
    render(<LaneUnderTest {...base} row={buildLanes([windowed], new Set(['n']))[1]!} />);
    const bar = screen.getByTestId('timeline-nested');
    expect(bar.style.left).toBe('20%');
    expect(bar.style.width).toBe('40%');
  });
});
