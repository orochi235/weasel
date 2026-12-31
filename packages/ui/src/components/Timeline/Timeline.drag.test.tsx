import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { renderWithIcons } from '../../testing/withIcons';
import type { SampledTrack, TimelineTrack, Track } from '@weasel-js/animator';
import { Timeline } from './Timeline';
import { keyPart } from './keyPart';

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

it.each(['graph', 'dope'] as const)('cancels an event drag when switching from %s', (mode) => {
  const calls = { onInput: vi.fn(), onChange: vi.fn(), onCancel: vi.fn() };
  const tracks = [{ kind: 'event', label: 'step', events: [{ t: 300, fire: () => {} }] }] as Track[];
  const view = renderWithIcons(<Timeline {...base} {...calls} tracks={tracks} mode={mode} />);
  fireEvent.pointerDown(screen.getByTestId('timeline-event'), { clientX: 150, clientY: 10, button: 0 });
  fireEvent.pointerMove(document, { clientX: 225, clientY: 10 });
  expect(calls.onInput).toHaveBeenCalled();
  view.rerender(<Timeline {...base} {...calls} tracks={tracks} mode={mode === 'graph' ? 'dope' : 'graph'} />);
  fireEvent.pointerUp(document, { clientX: 225, clientY: 10 });
  expect(calls.onCancel).toHaveBeenCalledOnce();
  expect(calls.onChange).not.toHaveBeenCalled();
});

it.each([
  ['dope', 2, 502], ['dope', 498, 998], ['graph', 2, 502], ['graph', 498, 998],
] as const)('in %s mode ignores an off-window stop near x=%d', (mode, x, time) => {
  const tracks = [
    { kind: 'sampled', label: 'x', keys: [{ t: 750, value: 0 }], onTick: () => {} },
    { kind: 'sampled', label: 'y', keys: [{ t: 495, value: 0 }], onTick: () => {} },
  ] as Track[];
  const onChange = vi.fn();
  renderWithIcons(<Timeline {...base} duration={1005} tracks={tracks} mode={mode} window={{ from: 500, to: 1000 }} onChange={onChange} />);
  const mark = screen.getAllByTestId('timeline-lane-track')[0]!.querySelector('[data-keyframe-index]')!;
  fireEvent.pointerDown(mark, { clientX: 250, clientY: 10, button: 0 });
  fireEvent.pointerMove(document, { clientX: x, clientY: 10 });
  fireEvent.pointerUp(document, { clientX: x, clientY: 10 });
  expect(keyTimes(onChange.mock.calls[0]![0] as Track[])[0]).toBeCloseTo(time, 5);
});

it.each(['drag', 'commit'])('keeps the selected key when an empty lane is pressed during a deferred %s', (when) => {
  const tracks = [{ kind: 'sampled', label: 'x', keys: [
    { t: 100, value: 0 }, { t: 300, value: 1 }, { t: 500, value: 2 },
  ], onTick: () => {} }] as Track[];
  const onChange = vi.fn();
  const onInput = vi.fn();
  const view = renderWithIcons(<Timeline {...base} tracks={tracks} onInput={onInput} onChange={onChange} />);
  const marks = () => screen.getAllByTestId('timeline-key');
  const empty = () => fireEvent.pointerDown(screen.getByTestId('timeline-lane-track'), { clientX: 350, clientY: 10, button: 0, pointerId: 2 });
  fireEvent.pointerDown(marks()[0]!, { clientX: 50, clientY: 10, button: 0, pointerId: 1 });
  fireEvent.pointerMove(document, { clientX: 400, clientY: 10, pointerId: 1 });
  if (when === 'drag') empty();
  fireEvent.pointerUp(document, { clientX: 400, clientY: 10, pointerId: 1 });
  if (when === 'commit') empty();
  expect(marks()[0]).toHaveAttribute('aria-current', 'true');
  view.rerender(<Timeline {...base} tracks={onChange.mock.calls[0]![0]} onInput={onInput} onChange={onChange} />);
  expect(marks()[2]).toHaveAttribute('aria-current', 'true');
});

it('shows a fixed Graph mode on a disabled switch', () => {
  renderWithIcons(<Timeline {...base} tracks={plain()} mode="graph" />);
  const control = screen.getByRole('switch', { name: 'Graph mode' });
  expect(control).toBeDisabled();
  expect(control).toHaveAttribute('aria-checked', 'true');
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

  /** A drag of the last track's second key, its track replaced by `replace`'s copy of it before the release. */
  const dragThrough = (replace: (copy: Track) => Track) => {
    const onChange = vi.fn();
    const tracks = three();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={tracks} onChange={onChange} />);
    fireEvent.pointerDown(laneKey(2, 1), { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 10 });
    const copy = { ...tracks[2]!, keys: (tracks[2] as SampledTrack<number>).keys.map((k) => ({ ...k })) } as Track;
    rerender(<Timeline {...base} tracks={[...tracks.slice(0, 2), replace(copy)]} onChange={onChange} />);
    fireEvent.pointerUp(document, { clientX: 350, clientY: 10 });
    return onChange;
  };

  it('lands the move on the dragged track where its owner rebuilt it as it was', () => {
    const onChange = dragThrough((copy) => copy);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(keyTimes(onChange.mock.calls[0]![0] as Track[], 2)).toEqual([0, 700]);
  });

  it.each([
    ['another label', (copy: Track) => ({ ...copy, label: 'other' }) as Track],
    ['another number of keys', (copy: Track) => ({ ...copy, keys: [...(copy as SampledTrack<number>).keys, { t: 900, value: 2 }] }) as Track],
  ])('lands nothing when the dragged track is gone, one of %s in its place', (_, replace) => {
    expect(dragThrough(replace)).not.toHaveBeenCalled();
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

describe('Timeline key drags over a window with no length', () => {
  const empty = { from: 500, to: 500 };
  const late = (): Track[] => [{ kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 800, value: 10 }], onTick: () => {} } as Track];
  const secondKey = () => document.querySelectorAll('[data-keyframe-index]')[1]!;

  it.each(['dope', 'graph'] as const)('leaves the key\'s time alone where the window is empty at the press (%s)', (mode) => {
    const onChange = vi.fn();
    renderWithIcons(<Timeline {...base} mode={mode} window={empty} tracks={late()} onChange={onChange} />);
    fireEvent.pointerDown(secondKey(), { clientX: 0, clientY: 1.6, button: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 1.6 });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 1.6 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(['dope', 'graph'] as const)('lands the key where the drag last had it once the window empties (%s)', (mode) => {
    const onChange = vi.fn();
    const props = { ...base, mode, tracks: late(), onChange };
    const { rerender } = renderWithIcons(<Timeline {...props} />);
    fireEvent.pointerDown(secondKey(), { clientX: 400, clientY: 1.6, button: 0, altKey: true });
    fireEvent.pointerMove(document, { clientX: 350, clientY: 1.6, altKey: true });
    rerender(<Timeline {...props} window={empty} />);
    fireEvent.pointerMove(document, { clientX: 300, clientY: 1.6, altKey: true });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 1.6, altKey: true });
    expect(keyTimes(onChange.mock.calls[0]![0] as Track[])).toEqual([0, 700]);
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

describe('Timeline key drags on a key its owner changes or shares', () => {
  type Keys = SampledTrack<number>['keys'];
  const lane = (keys: Keys, more: object = {}): Track => ({ kind: 'sampled', keys, onTick: () => {}, ...more }) as Track;
  const three = (): Keys => [{ t: 0, value: 0 }, { t: 500, value: 1 }, { t: 900, value: 2 }];
  const press = (mark: Element, x = 250): void => { fireEvent.pointerDown(mark, { clientX: x, clientY: 10, button: 0 }); };
  const move = (x: number): void => { fireEvent.pointerMove(document, { clientX: x, clientY: 10, altKey: true }); };
  const release = (x: number): void => { fireEvent.pointerUp(document, { clientX: x, clientY: 10, altKey: true }); };
  const mark = (i: number): HTMLElement => screen.getAllByTestId('timeline-key')[i]!;

  /** The commit of a drag of the second key of `from`'s first track to 700, the tracks set to `next` before its release. */
  const dragThrough = (from: Track[], next: Track[]) => {
    const onChange = vi.fn<(next: Track[]) => void>();
    const { rerender, unmount } = renderWithIcons(<Timeline {...base} tracks={from} onChange={onChange} />);
    press(mark(1));
    move(350);
    rerender(<Timeline {...base} tracks={next} onChange={onChange} />);
    release(350);
    unmount();
    return onChange.mock.calls[0]?.[0];
  };

  it('ends without an edit once a track animating another target takes the place of the dragged one', () => {
    expect(dragThrough([lane(three(), { targetName: 'opacity' })], [lane(three(), { targetName: 'scale' })])).toBeUndefined();
  });

  it('ends without an edit once another key takes the place of the dragged one, and not for one clamped or revalued', () => {
    const [a, b, c] = three();
    const put = (key: Keys[number]) => [lane([a!, key, c!])];
    expect(dragThrough(put(b!), put({ t: 600, value: 9 }))).toBeUndefined();
    expect(keyTimes(dragThrough(put(b!), put({ t: 600, value: 1 }))!)).toEqual([0, 700, 900]);
    expect(keyTimes(dragThrough(put(b!), put({ t: 500, value: 9 }))!)).toEqual([0, 700, 900]);
  });

  it('keeps to its own lane after a preview, though another shares the key it began from', () => {
    const shared = three();
    const onChange = vi.fn<(next: Track[]) => void>();
    let set: (next: (now: Track[]) => Track[]) => void = () => {};
    function Host() {
      const [tracks, setTracks] = useState(() => [lane(shared), lane(shared)]);
      set = setTracks;
      return <Timeline {...base} tracks={tracks} onInput={setTracks} onChange={onChange} />;
    }
    renderWithIcons(<Host />);
    press(mark(4));
    move(300);
    act(() => set((now) => [now[0]!, { ...now[1]! }]));
    move(350);
    release(350);
    const out = onChange.mock.calls[0]![0];
    expect([keyTimes(out), keyTimes(out, 1)]).toEqual([[0, 500, 900], [0, 700, 900]]);
  });

  it('writes nothing for a key with an id the owner replaced at its place', () => {
    const track = lane([{ t: 0, value: 0, id: 'a' }, { t: 500, value: 1, id: 'b' }, { t: 900, value: 2, id: 'c' }] as Keys, { label: 'x' });
    const keys = (track as SampledTrack<number>).keys;
    const replaced = { ...track, keys: [keys[0]!, { t: 500, value: 1, id: 'd' }, keys[2]!] } as Track;
    const part = keyPart([track], { trackPath: [0], keyIndex: 1 }, ['t', 'value']);
    expect(part.read([replaced])).toBeUndefined();
    expect(part.write([replaced], { t: 600, value: 3 })).toEqual([replaced]);
    const copied = { ...track, keys: keys.map((k) => ({ ...k })) } as Track;
    expect((part.write([copied], { t: 600, value: 3 })[0] as SampledTrack<number>).keys[1]).toEqual({ t: 600, value: 3, id: 'b' });
  });

  it('leaves keys at one time in the order the owner put them in while an easing or value is dragged', () => {
    const [p, q] = [{ t: 500, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }, { t: 500, value: 2 }] as Keys;
    const track = lane([{ t: 0, value: 0 }, p!, q!], { label: 'x' });
    const swapped = { ...track, keys: [{ t: 0, value: 0 }, q!, p!] } as Track;
    const part = (fields: ('t' | 'value' | 'easing')[]) => keyPart([track], { trackPath: [0], keyIndex: 1 }, fields);
    const values = (out: readonly Track[]) => (out[0] as SampledTrack<number>).keys.map((k) => k.value);
    expect(values(part(['easing']).write([swapped], { easing: 'linear' }))).toEqual([0, 2, 1]);
    expect(values(part(['t', 'value']).write([swapped], { t: 500, value: 7 }))).toEqual([0, 2, 7]);
  });
});
