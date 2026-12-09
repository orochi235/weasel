import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { renderWithIcons } from '../../testing/withIcons';
import type { SampledTrack, TimelineTrack, Track } from '@weasel-js/animator';
import { Timeline } from './Timeline';

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const base = { duration: 1000, playhead: 0, onChange: () => {}, onSeek: () => {} };

/** A top-level key at ruler 590, and a nested timeline starting at ruler 600 holding `keys`. */
const nestedAfterKey = (keys: number[]): Track[] => ([
  { kind: 'sampled', label: 'a', keys: [{ t: 590, value: 0 }], onTick: () => {} },
  {
    kind: 'timeline', label: 'blink', at: 600,
    timeline: { tracks: [{ kind: 'sampled', label: 'o', keys: keys.map((t) => ({ t, value: 0 })), onTick: () => {} }] },
  },
] as unknown as Track[]);

const nestedKeys = (out: Track[]): number[] =>
  ((out[1] as TimelineTrack).timeline.tracks[0] as SampledTrack<number>).keys.map((k) => k.t);

const childKeys = () => within(screen.getAllByTestId('timeline-lane-track').at(-1)!).getAllByTestId('timeline-key');

describe('Timeline key drags snap only to stops the key can reach', () => {
  it('draws the ghost where a nested key lands, not on a stop before the row starts', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={nestedAfterKey([50, 200])} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    // 2 ms a pixel: the key at ruler 800 dragged to ruler 580 holds at the row's start, 600, 10 ms from the 590 stop.
    fireEvent.pointerDown(childKeys()[1]!, { clientX: 400, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 290, clientY: 10 });
    expect(screen.getByTestId('timeline-key-ghost').style.left).toBe('60%');
    fireEvent.pointerUp(document, { clientX: 290, clientY: 10 });
    expect(nestedKeys(onChange.mock.calls[0][0] as Track[])).toEqual([0, 50]);
  });

  it('in graph mode, lands a nested key beside a stop before the row starts rather than on the row start', () => {
    const onChange = vi.fn();
    const tracks = nestedAfterKey([50, 200]);
    (tracks[0] as SampledTrack<number>).keys[0]!.t = 598;
    renderWithIcons(<Timeline {...base} mode="graph" tracks={tracks} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    const graphKeys = screen.getAllByTestId('timeline-lane-track').at(-1)!.querySelectorAll('[data-keyframe-index]');
    // 2 ms a pixel: the key at ruler 800 dragged to ruler 602, 4 ms from the 598 stop the row cannot reach.
    fireEvent.pointerDown(graphKeys[1]!, { clientX: 400, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 301, clientY: 10 });
    fireEvent.pointerUp(document, { clientX: 301, clientY: 10 });
    expect(nestedKeys(onChange.mock.calls[0][0] as Track[])).toEqual([2, 50]);
  });

});

const plain = (): Track[] => ([
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
  { kind: 'sampled', label: 'y', keys: [{ t: 100, value: 0 }], onTick: () => {} },
] as Track[]);

const keyTimes = (out: Track[], i = 0): number[] => (out[i] as SampledTrack<number>).keys.map((k) => k.t);

describe('Timeline key drags under a hold that starts mid-drag', () => {
  it.each([{ readOnly: true }, { disabled: true }])('%o cancels the drag, puts its preview back, and commits nothing', (held) => {
    const calls = { onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() };
    const tracks = plain();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={tracks} {...calls} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    rerender(<Timeline {...base} tracks={tracks} {...calls} {...held} />);
    fireEvent.pointerMove(document, { clientX: 400, clientY: 10 });
    fireEvent.pointerUp(document, { clientX: 400, clientY: 10 });
    expect(calls.onChange).not.toHaveBeenCalled();
    expect(calls.onCancel).toHaveBeenCalledTimes(1);
    expect(keyTimes(calls.onInput.mock.calls.at(-1)![0] as Track[])).toEqual([0, 500]);
    expect(screen.queryByTestId('timeline-key-ghost')).toBeNull();
  });
});

describe('Timeline key drags torn down by an unmount', () => {
  it('sends nothing when the dragged key\'s row goes away mid-drag', () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() };
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={plain()} {...calls} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[2]!, { clientX: 50, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 10 });
    calls.onInput.mockClear();
    rerender(<Timeline {...base} tracks={plain().slice(0, 1)} {...calls} />);
    fireEvent.pointerUp(document, { clientX: 150, clientY: 10 });
    expect(calls.onInput).not.toHaveBeenCalled();
    expect(calls.onChange).not.toHaveBeenCalled();
    expect(calls.onCancel).not.toHaveBeenCalled();
  });

  it('sends nothing when the timeline unmounts mid-drag', () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() };
    const { unmount } = renderWithIcons(<Timeline {...base} tracks={plain()} {...calls} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    calls.onInput.mockClear();
    unmount();
    expect(calls.onInput).not.toHaveBeenCalled();
    expect(calls.onCancel).not.toHaveBeenCalled();
  });
});

describe('Timeline key drags on a row folded away mid-drag', () => {
  it('puts the preview back and reports the cancel', () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() };
    function Echo() {
      const [tracks, setTracks] = useState(() => nestedAfterKey([50, 200]));
      return <Timeline {...base} tracks={tracks} {...calls} onInput={(next) => { setTracks(next); calls.onInput(next); }} />;
    }
    renderWithIcons(<Echo />);
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    fireEvent.pointerDown(childKeys()[1]!, { clientX: 400, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 450, clientY: 10 });
    expect(nestedKeys(calls.onInput.mock.calls.at(-1)![0] as Track[])).toEqual([50, 300]);
    fireEvent.keyDown(screen.getByTestId('timeline-disclosure'), { key: 'Enter' });
    fireEvent.pointerUp(document, { clientX: 450, clientY: 10 });
    expect(nestedKeys(calls.onInput.mock.calls.at(-1)![0] as Track[])).toEqual([50, 200]);
    expect(calls.onCancel).toHaveBeenCalledTimes(1);
    expect(calls.onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline key drags held back on their own time', () => {
  it('previews keys sharing that time in the order they began in', () => {
    const input = [{ kind: 'sampled', label: 'hold', keys: [{ t: 500, value: 1 }, { t: 500, value: 2 }], onTick: () => {} }] as Track[];
    const onInput = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={input} onInput={onInput} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[0]!, { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    fireEvent.pointerMove(document, { clientX: 250, clientY: 10 });
    expect((onInput.mock.calls.at(-1)![0][0] as SampledTrack<number>).keys.map((k) => k.value)).toEqual([1, 2]);
    fireEvent.pointerUp(document, { clientX: 250, clientY: 10 });
  });
});

describe('Timeline key drags while a track is inserted above the dragged one', () => {
  const three = (): Track[] => ['a', 'b', 'c'].map((label) => (
    { kind: 'sampled', label, keys: [{ t: 0, value: 0 }, { t: 500, value: 1 }], onTick: () => {} }
  )) as Track[];
  const inserted = { kind: 'sampled', label: 'new', keys: [{ t: 0, value: 0 }], onTick: () => {} } as Track;
  const laneKey = (row: number, i: number) => within(screen.getAllByTestId('timeline-lane-track')[row]!).getAllByTestId('timeline-key')[i]!;

  it('lands the move on the dragged track where it now sits, leaving the track now at its old place untouched', () => {
    const onChange = vi.fn();
    const tracks = three();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={tracks} onChange={onChange} />);
    fireEvent.pointerDown(laneKey(2, 1), { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    rerender(<Timeline {...base} tracks={[inserted, ...tracks]} onChange={onChange} />);
    fireEvent.pointerUp(document, { clientX: 350, clientY: 10 });
    const out = onChange.mock.calls.at(-1)![0] as Track[];
    expect(out.map((t) => t.label)).toEqual(['new', 'a', 'b', 'c']);
    expect(keyTimes(out, 3)).toEqual([0, 700]);
    expect(out[2]).toBe(tracks[1]);
  });

  it('finds the dragged track by its echoed preview', () => {
    const onChange = vi.fn();
    const host: { insert?: () => void } = {};
    renderWithIcons(<EchoInserting start={three} inserted={inserted} host={host} onChange={onChange} />);
    fireEvent.pointerDown(laneKey(2, 1), { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    act(() => host.insert!());
    fireEvent.pointerUp(document, { clientX: 350, clientY: 10 });
    const out = onChange.mock.calls.at(-1)![0] as Track[];
    expect(out.map((t) => t.label)).toEqual(['new', 'a', 'b', 'c']);
    expect(keyTimes(out, 3)).toEqual([0, 700]);
    expect(keyTimes(out, 2)).toEqual([0, 500]);
  });

  it('lands nothing when the dragged track is gone, rebuilt with none of its own keys', () => {
    const onChange = vi.fn();
    const tracks = three();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={tracks} onChange={onChange} />);
    fireEvent.pointerDown(laneKey(2, 1), { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    const rebuilt = { ...tracks[2]!, keys: (tracks[2] as SampledTrack<number>).keys.map((k) => ({ ...k })) } as Track;
    rerender(<Timeline {...base} tracks={[...tracks.slice(0, 2), rebuilt]} onChange={onChange} />);
    fireEvent.pointerUp(document, { clientX: 350, clientY: 10 });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline key drags the consumer declines', () => {
  it('keeps the dragged key selected where it still is', () => {
    const onChange = vi.fn();
    const two = [{ kind: 'sampled', label: 'x', keys: [{ t: 100, value: 1 }, { t: 200, value: 2 }], onTick: () => {} }] as Track[];
    renderWithIcons(<Timeline {...base} tracks={two} onChange={onChange} renderKeyEditor={(ctx) => <span data-testid="editing">{String(ctx.key.value)}</span>} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[0]!, { clientX: 50, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 10, altKey: true });
    fireEvent.pointerUp(document, { clientX: 150, clientY: 10, altKey: true });
    expect(keyTimes(onChange.mock.calls[0]![0] as Track[])).toEqual([200, 300]);
    expect(screen.getByTestId('editing').textContent).toBe('1');
    fireEvent.keyDown(screen.getByTestId('timeline-root'), { key: 'Delete' });
    expect((onChange.mock.calls.at(-1)![0][0] as SampledTrack<number>).keys.map((k) => k.value)).toEqual([2]);
  });
});

describe('Timeline key drags grabbed off the key\'s center', () => {
  // 2 ms a pixel: the key at 500 is drawn at 250 and grabbed 6 px right of it.
  it('moves the key only as far as the pointer moves', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={plain()} onChange={onChange} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 256, clientY: 10, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 306, clientY: 10, altKey: true });
    fireEvent.pointerUp(document, { clientX: 306, clientY: 10, altKey: true });
    expect(keyTimes(onChange.mock.calls[0]![0] as Track[])).toEqual([0, 600]);
  });

  it('commits nothing for a drag that moves only up or down', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={plain()} onChange={onChange} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 256, clientY: 10, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 256, clientY: 40, altKey: true });
    fireEvent.pointerUp(document, { clientX: 256, clientY: 40, altKey: true });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline key drags released while the lane has no width', () => {
  it('lands the key where the drag last had a place, not at the window\'s start', () => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} tracks={plain()} onChange={onChange} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 250, clientY: 10, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 10, altKey: true });
    const laid = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => {} }) as DOMRect;
    try {
      fireEvent.pointerUp(document, { clientX: 300, clientY: 10, altKey: true });
    } finally {
      Element.prototype.getBoundingClientRect = laid;
    }
    expect(keyTimes(onChange.mock.calls[0]![0] as Track[])).toEqual([0, 600]);
  });
});

describe('Timeline key drags while the host edits the dragged track\'s other keys', () => {
  const keysOf = (out: Track[]) => (out[0] as SampledTrack<number>).keys.map((k) => [k.t, k.value]);

  it('moves only the dragged key, keeping the host\'s edit', () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn() };
    const host: { edit?: () => void } = {};
    renderWithIcons(<EchoEditing host={host} {...calls} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[0]!, { clientX: 0, clientY: 10, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 10, altKey: true });
    act(() => host.edit!());
    fireEvent.pointerUp(document, { clientX: 100, clientY: 10, altKey: true });
    expect(keysOf(calls.onChange.mock.calls.at(-1)![0] as Track[])).toEqual([[200, 0], [500, 99]]);
  });

  it('puts back only the dragged key\'s time on Escape', () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn() };
    const host: { edit?: () => void } = {};
    renderWithIcons(<EchoEditing host={host} {...calls} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[0]!, { clientX: 0, clientY: 10, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 10, altKey: true });
    act(() => host.edit!());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(keysOf(calls.onInput.mock.calls.at(-1)![0] as Track[])).toEqual([[0, 0], [500, 99]]);
    expect(calls.onChange).not.toHaveBeenCalled();
  });
});

/** A host echoing a timeline's input, with a way for a test to set the first track's second key's value to 99. */
function EchoEditing({ host, onInput, onChange }: {
  host: { edit?: () => void };
  onInput: (next: Track[]) => void;
  onChange: (next: Track[]) => void;
}) {
  const [tracks, setTracks] = useState(plain);
  host.edit = () => setTracks((now) => {
    const x = now[0] as SampledTrack<number>;
    return [{ ...x, keys: [x.keys[0]!, { ...x.keys[1]!, value: 99 }] } as Track, ...now.slice(1)];
  });
  return <Timeline {...base} tracks={tracks} onChange={onChange} onInput={(next) => { setTracks(next); onInput(next); }} />;
}

/** A host echoing a timeline's input, with a way for a test to insert a track at the top as an outside edit. */
function EchoInserting({ start, inserted, host, onChange }: {
  start: () => Track[];
  inserted: Track;
  host: { insert?: () => void };
  onChange: (next: Track[]) => void;
}) {
  const [tracks, setTracks] = useState(start);
  host.insert = () => setTracks((now) => [inserted, ...now]);
  return <Timeline {...base} tracks={tracks} onChange={onChange} onInput={setTracks} />;
}
