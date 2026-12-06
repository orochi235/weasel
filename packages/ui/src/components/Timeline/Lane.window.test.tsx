import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Track } from '@weasel-js/animator';
import { Lane } from './Lane';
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
    render(<Lane {...base} row={buildLanes([sampled([990, 1000, 1500, 2000, 2010])], new Set())[0]!} />);
    const off = screen.getAllByTestId('timeline-key').map((k) => k.getAttribute('data-off-window'));
    expect(off).toEqual(['true', null, null, null, 'true']);
  });

  it('cuts a segment that starts before the window at its start', () => {
    render(<Lane {...base} row={buildLanes([sampled([500, 1500, 2500])], new Set())[0]!} />);
    const [into, out] = screen.getAllByTestId('timeline-segment');
    expect(into!.style.left).toBe('0%');
    expect(into!.style.width).toBe('50%');
    expect(out!.style.left).toBe('50%');
    expect(out!.style.width).toBe('50%');
  });

  it('cuts a nested bar that starts before the window at its start', () => {
    const nested = { kind: 'timeline', label: 'n', at: 800, timeline: { duration: 400, tracks: [] } } as unknown as Track;
    render(<Lane {...base} row={buildLanes([nested], new Set())[0]!} />);
    const bar = screen.getByTestId('timeline-nested');
    expect(bar.style.left).toBe('0%');
    expect(bar.style.width).toBe('20%');
  });
});
