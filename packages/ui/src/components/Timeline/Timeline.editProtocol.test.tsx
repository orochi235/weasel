import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { EditCallbacks } from '@weasel-js/ui-input';
import type { Keyframe, SampledTrack, Track } from '@weasel-js/animator';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { renderWithIcons } from '../../testing/withIcons';
import type { HoldProps } from '../Disabled';
import { Timeline, type TimelineProps } from './Timeline';

// Every element is 500×20 over 0..1000 ms, so t maps to x = t / 2.
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const track = (label: string, keys: Keyframe<number>[]): Track => ({ kind: 'sampled', label, keys, onTick: nothing }) as Track;
const nothing = (): void => {};
const keysOf = (tracks: readonly Track[], i = 0) => (tracks[i] as SampledTrack<number>).keys;

const TRACKS: Track[] = [track('x', [{ t: 0, value: 0 }, { t: 500, value: 10 }]), track('y', [{ t: 100, value: 0 }, { t: 900, value: 1 }])];
/** `tracks` with the first key of `x` given another value, as an owner would. */
const retouched = (tracks: Track[]): Track[] => {
  const [first, ...keys] = keysOf(tracks);
  return [{ ...tracks[0]!, keys: [{ ...first!, value: 2 }, ...keys] } as Track, ...tracks.slice(1)];
};

const timeline = (more: Partial<TimelineProps> = {}) => function Subject(value: Track[], { onInput, onChange, onCancel }: EditCallbacks<Track[]>, hold: HoldProps) {
  return (
    <Timeline
      tracks={value} duration={1000} playhead={0} onSeek={nothing}
      onInput={onInput} onChange={onChange!} onCancel={onCancel} {...more} {...hold}
    />
  );
};

const laneKey = (i: number): HTMLElement => screen.getAllByTestId('timeline-key')[i]!;
describeEditProtocol<Track[]>('a Timeline key', {
  value: TRACKS,
  render: timeline(),
  drawn: () => (screen.queryByTestId('timeline-key-ghost') ?? laneKey(1)).style.left,
  drag: {
    target: () => laneKey(1),
    from: { clientX: 250, clientY: 10 }, to: { clientX: 300, clientY: 10 }, past: { clientX: 350, clientY: 10 },
    second: () => laneKey(3),
  },
  key: { target: () => laneKey(1), key: 'ArrowRight' },
  without: (tracks) => tracks.slice(1),
  elsewhere: retouched,
});

const graphKey = (i: number): Element => document.querySelectorAll('[data-keyframe-index]')[i]!;
describeEditProtocol<Track[]>('a Timeline key in graph mode', {
  value: TRACKS,
  render: timeline({ mode: 'graph' }),
  drawn: () => (document.querySelector('[data-keyframe-ghost]') ?? graphKey(1)).getAttribute('transform'),
  drag: {
    target: () => graphKey(1),
    from: { clientX: 250, clientY: 1.6 }, to: { clientX: 300, clientY: 10 }, past: { clientX: 350, clientY: 6 },
    second: () => graphKey(3),
  },
  key: { target: () => graphKey(1), key: 'ArrowRight' },
  without: (tracks) => tracks.slice(1),
  elsewhere: retouched,
});

/** The first handle of the eased segment, which shows once the segment is selected. */
const handle = (): Element => {
  if (!document.querySelector('[data-handle-index]')) fireEvent.click(document.querySelector('[data-segment-index="1"]')!, { detail: 0 });
  return document.querySelector('[data-handle-index="0"]')!;
};
describeEditProtocol<Track[]>('a Timeline easing handle', {
  value: [track('x', [{ t: 0, value: 0 }, { t: 500, value: 10, easing: { bezier: [0.4, 0, 0.2, 1] } }]), TRACKS[1]!],
  render: timeline({ mode: 'graph' }),
  drafts: true,
  drawn: () => [handle().getAttribute('cx'), handle().getAttribute('cy')],
  drag: {
    target: handle,
    from: { clientX: 100, clientY: 18.4 }, to: { clientX: 150, clientY: 10 }, past: { clientX: 200, clientY: 6 },
    second: () => graphKey(2),
  },
  without: (tracks) => tracks.slice(1),
  elsewhere: retouched,
});

describe.each(['dope', 'graph'] as const)('a Timeline in %s mode, with a key held', (mode) => {
  const keyAt = (i: number): Element => (mode === 'graph' ? graphKey(i) : laneKey(i));
  const press = (): void => { fireEvent.pointerDown(keyAt(1), { clientX: 250, clientY: mode === 'graph' ? 1.6 : 10, button: 0, pointerId: 1 }); };
  const move = (): void => { fireEvent.pointerMove(document, { clientX: 300, clientY: 10, pointerId: 1 }); };
  const calls = () => ({ onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() });

  it('refuses steps, deletes and the key editor from the press on, on every lane', () => {
    const c = calls();
    renderWithIcons(
      <Timeline
        tracks={TRACKS} duration={1000} playhead={0} onSeek={nothing} mode={mode} {...c}
        renderKeyEditor={({ commit, key }) => <button type="button" onClick={() => commit({ ...key, value: 7 })}>set</button>}
      />,
    );
    press();
    for (const key of ['ArrowRight', 'Delete', 'Backspace']) {
      for (const i of [1, 2]) expect(fireEvent.keyDown(keyAt(i), { key })).toBe(false);
    }
    fireEvent.click(screen.getByText('set'));
    for (const f of Object.values(c)) expect(f).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 250, clientY: mode === 'graph' ? 1.6 : 10, pointerId: 1 });
    fireEvent.keyDown(keyAt(1), { key: 'Delete' });
    expect(c.onChange).toHaveBeenCalledTimes(1);
  });

  it('asks for no seed for a key it would refuse to insert', () => {
    const seedKey = vi.fn(() => 1);
    renderWithIcons(<Timeline tracks={[...TRACKS, track('z', [])]} duration={1000} playhead={0} onSeek={nothing} mode={mode} seedKey={seedKey} {...calls()} />);
    const insert = (): void => { fireEvent.doubleClick(screen.getAllByTestId('timeline-lane-track').at(-1)!, { clientX: 100, clientY: 10 }); };
    press();
    insert();
    expect(seedKey).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 250, clientY: mode === 'graph' ? 1.6 : 10, pointerId: 1 });
    insert();
    expect(seedKey).toHaveBeenCalledTimes(1);
  });

  it('selects nothing for a second finger on another lane', () => {
    const onSelectionChange = vi.fn();
    const c = calls();
    renderWithIcons(<Timeline tracks={TRACKS} duration={1000} playhead={0} onSeek={nothing} mode={mode} onSelectionChange={onSelectionChange} {...c} />);
    press();
    onSelectionChange.mockClear();
    fireEvent.pointerDown(keyAt(3), { clientX: 450, clientY: 1.6, button: 0, pointerId: 2 });
    fireEvent.pointerMove(document, { clientX: 400, clientY: 10, pointerId: 2 });
    fireEvent.pointerUp(document, { clientX: 250, clientY: mode === 'graph' ? 1.6 : 10, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 380, clientY: 10, pointerId: 2 });
    expect(onSelectionChange).not.toHaveBeenCalled();
    for (const f of Object.values(c)) expect(f).not.toHaveBeenCalled();
  });

  it('puts the key back on the tracks as they are, when they bring its track another lane', () => {
    const c = calls();
    const props = { duration: 1000, playhead: 0, onSeek: nothing, mode, ...c };
    const { rerender } = renderWithIcons(<Timeline {...props} tracks={[TRACKS[1]!, TRACKS[0]!]} />);
    fireEvent.pointerDown(keyAt(3), { clientX: 250, clientY: mode === 'graph' ? 1.6 : 10, button: 0, pointerId: 1 });
    move();
    expect(c.onInput).toHaveBeenCalledTimes(1);
    const previewed = c.onInput.mock.calls[0]![0] as Track[];
    rerender(<Timeline {...props} tracks={[{ ...previewed[1]!, label: 'renamed' } as Track]} />);
    expect(c.onInput.mock.calls.at(-1)![0]).toEqual([{ ...TRACKS[0]!, label: 'renamed' }]);
    expect(c.onCancel).toHaveBeenCalledTimes(1);
    expect(c.onChange).not.toHaveBeenCalled();
  });

  it('ends with onCancel alone when its key is removed', () => {
    const c = calls();
    const props = { duration: 1000, playhead: 0, onSeek: nothing, mode, ...c };
    const { rerender } = renderWithIcons(<Timeline {...props} tracks={TRACKS} />);
    press();
    move();
    c.onInput.mockClear();
    rerender(<Timeline {...props} tracks={[{ ...TRACKS[0]!, keys: keysOf(TRACKS).slice(0, 1) } as Track, TRACKS[1]!]} />);
    fireEvent.pointerUp(document, { clientX: 300, clientY: 10, pointerId: 1 });
    expect(c.onInput).not.toHaveBeenCalled();
    expect(c.onChange).not.toHaveBeenCalled();
    expect(c.onCancel).toHaveBeenCalledTimes(1);
  });
});
