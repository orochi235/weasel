import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import type { SampledTrack, Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Timeline, type KeyEditorCtx } from './Timeline';

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const tracks = (): Track[] => ([
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
  { kind: 'sampled', label: 'y', keys: [{ t: 100, value: 0 }], onTick: () => {} },
] as Track[]);

const base = { duration: 1000, playhead: 0, onSeek: () => {} };
const sel = { trackPath: [0], keyIndex: 1 };
const keyOf = (out: readonly Track[], i = 1) => (out[0] as SampledTrack<number>).keys[i]!;

/** A key editor that hands its context out, so a test can call it as a consumer's editor would, late or twice. */
function capture() {
  const ctx: { current?: KeyEditorCtx } = {};
  const render = (c: KeyEditorCtx) => { ctx.current = c; return <span data-testid="editor" />; };
  return { ctx, render };
}

/** A host applying every change, whose key editor sets a value and an easing in one click. */
function PresetHost({ onChange }: { onChange: (next: Track[]) => void }) {
  const [value, setValue] = useState(tracks);
  return (
    <Timeline
      {...base} tracks={value} selection={sel}
      onChange={(next) => { onChange(next); setValue(next); }}
      renderKeyEditor={(ctx) => (
        <button type="button" data-testid="preset" onClick={() => { ctx.commit({ ...ctx.key, value: 42 }); ctx.setEasing('easeInQuad'); }} />
      )}
    />
  );
}

describe('Timeline key editor edits made together', () => {
  it('keeps both a value and an easing set in one click', () => {
    const onChange = vi.fn();
    renderWithIcons(<PresetHost onChange={onChange} />);
    fireEvent.click(screen.getByTestId('preset'));
    expect(keyOf(onChange.mock.calls.at(-1)![0] as Track[])).toMatchObject({ t: 500, value: 42, easing: 'easeInQuad' });
  });
});

describe('Timeline key editor edits that arrive late', () => {
  it('lands on the tracks as they are now, keeping an edit to another track made meanwhile', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    const start = tracks();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={start} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    const late = ctx.current!;
    const moved = [start[0]!, { ...start[1]!, label: 'y2' }];
    rerender(<Timeline {...base} tracks={moved} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    act(() => late.commit({ ...late.key, value: 7 }));
    const out = onChange.mock.calls.at(-1)![0] as Track[];
    expect(keyOf(out).value).toBe(7);
    expect(out[1]!.label).toBe('y2');
  });

  it('changes nothing once the timeline is held', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    const start = tracks();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={start} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    const late = ctx.current!;
    rerender(<Timeline {...base} readOnly tracks={start} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    act(() => { late.commit({ ...late.key, value: 7 }); late.setEasing('easeInQuad'); });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes nothing once its key is no longer at the place it was edited from', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    const start = tracks();
    const { rerender } = renderWithIcons(<Timeline {...base} tracks={start} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    const late = ctx.current!;
    const x = start[0] as SampledTrack<number>;
    rerender(<Timeline {...base} tracks={[{ ...x, keys: [x.keys[0]!, { t: 400, value: 3 }] } as Track, start[1]!]} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    act(() => late.commit({ ...late.key, value: 7 }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline key editor edits kept past their row or their timeline', () => {
  const nested = (): Track[] => [
    { kind: 'timeline', label: 'n', at: 0, timeline: { tracks: tracks() } } as unknown as Track,
    ...tracks(),
  ];
  const editLate = (late: KeyEditorCtx): void => act(() => { late.commit({ ...late.key, value: 7 }); late.setEasing('easeInQuad'); });

  it('changes nothing once its row is folded away, and lands again once it is drawn', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    renderWithIcons(<Timeline {...base} tracks={nested()} onChange={onChange} renderKeyEditor={render} />);
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    fireEvent.click(screen.getAllByTestId('timeline-key')[1]!);
    const late = ctx.current!;
    expect(late.selection).toEqual({ trackPath: [0, 0], keyIndex: 1 });
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    editLate(late);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('timeline-disclosure'));
    act(() => late.commit({ ...late.key, value: 7 }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('lands while its row is drawn, though another key is selected since', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    renderWithIcons(<Timeline {...base} tracks={tracks()} onChange={onChange} renderKeyEditor={render} />);
    fireEvent.click(screen.getAllByTestId('timeline-key')[1]!);
    const late = ctx.current!;
    fireEvent.click(screen.getAllByTestId('timeline-key')[2]!);
    act(() => late.commit({ ...late.key, value: 7 }));
    expect(keyOf(onChange.mock.calls[0]![0] as Track[]).value).toBe(7);
  });

  it('changes nothing once the timeline has unmounted', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    const { unmount } = renderWithIcons(<Timeline {...base} tracks={tracks()} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    const late = ctx.current!;
    unmount();
    editLate(late);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Timeline key editor edits during a press on the lanes', () => {
  it('refuses an editor commit while a key drag is held, leaving the drag\'s commit alone', () => {
    const onChange = vi.fn();
    const { ctx, render } = capture();
    renderWithIcons(<Timeline {...base} tracks={tracks()} selection={sel} onChange={onChange} renderKeyEditor={render} />);
    fireEvent.pointerDown(screen.getAllByTestId('timeline-key')[1]!, { clientX: 250, clientY: 10, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 10 });
    act(() => ctx.current!.commit({ ...ctx.current!.key, value: 99 }));
    act(() => ctx.current!.setEasing('easeInQuad'));
    fireEvent.pointerUp(document, { clientX: 300, clientY: 10 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(keyOf(onChange.mock.calls[0]![0] as Track[])).toEqual({ t: 600, value: 10 });
  });
});
