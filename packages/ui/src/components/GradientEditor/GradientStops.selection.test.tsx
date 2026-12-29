import { useState } from 'react';
import { flushSync } from 'react-dom';
import { describe, it, expect, vi } from 'vitest';
import { act, screen, fireEvent, within } from '@testing-library/react';
import { isGradientPaint, type GradientPaint, type Paint } from '@weasel-js/paint';
import { stubRect } from '../Slider/testing/stubRect';
import { GradientEditor } from './GradientEditor';
import { PaintInput } from '../PaintInput';
import { renderWithIcons } from '../../testing/withIcons';

const THREE: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 0.5, color: '#00ff00ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'local',
};

const handle = (place: number) => screen.getByRole('slider', { name: `Gradient stop ${place}` });

/** An app holding both the value and the selection, telling the editor each. */
function Owned(props: { initial: GradientPaint; picks: (index: number) => void; later?: boolean }) {
  const [value, setValue] = useState<Paint>(props.initial);
  const [selected, setSelected] = useState(0);
  const apply = (next: Paint) => {
    if (props.later) queueMicrotask(() => setValue(next));
    else setValue(next);
  };
  return (
    <GradientEditor
      value={value}
      selectedStop={selected}
      onSelectionChange={(index) => { setSelected(index); props.picks(index); }}
      onChange={apply}
    />
  );
}

function Live({ initial, record }: { initial: GradientPaint; record?: (paint: Paint) => void }) {
  const [value, setValue] = useState<Paint>(initial);
  return <GradientEditor value={value} onInput={setValue} onChange={(next) => {
    record?.(next);
    setValue(next);
  }} />;
}

const pressTrackAt = (clientX: number) => {
  const rail = document.querySelector<HTMLElement>('[data-slider-rail]')!;
  stubRect(rail, { left: 0, width: 200 });
  fireEvent.pointerDown(rail.parentElement!, { clientX, clientY: 12, pointerId: 1, button: 0 });
};

describe('GradientEditor selection', () => {
  it('falls back to the first stop for a selection that is not a whole index', () => {
    renderWithIcons(<GradientEditor value={THREE} selectedStop={0.5} onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'Stop 1 of 3' })).toBeInTheDocument();
  });

  it('drops a pending addition when the owner changes', () => {
    const commit = vi.fn<(next: Paint) => void>();
    const picks = vi.fn();
    const editor = (owner: string, value: Paint) => (
      <GradientEditor owner={owner} value={value} onChange={commit} onSelectionChange={picks} />
    );
    const { rerender } = renderWithIcons(editor('first', THREE));
    pressTrackAt(50);
    rerender(editor('second', commit.mock.calls[0][0]));
    expect(picks).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Stop 1 of 4' })).toBeInTheDocument();
  });

  it.each([true, false])('focuses the added stop after rounding offsets (sorted: %s)', (sorted) => {
    const initial = { ...THREE, stops: [{ offset: 0, color: 'red' }, { offset: 0.608, color: 'red' }] };
    const commit = vi.fn<(next: Paint) => void>();
    const editor = (value: Paint) => <GradientEditor value={value} onChange={commit} />;
    const { rerender } = renderWithIcons(editor(initial));
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    const next = commit.mock.calls[0][0] as GradientPaint;
    const stops = next.stops.map(({ offset }) => ({ offset: Math.round(offset * 100) / 100, color: '#ff0000' }));
    if (sorted) stops.sort((a, b) => a.offset - b.offset);
    rerender(editor({ ...next, stops }));
    expect(handle(2)).toHaveFocus();
    expect(handle(2)).toHaveAttribute('aria-valuenow', '0.3');
  });

  it('focuses the added stop when the owner only canonicalizes colors', () => {
    const initial = { ...THREE, stops: [{ offset: 0, color: 'red' }, { offset: 1, color: 'red' }] };
    const commit = vi.fn<(next: Paint) => void>();
    const editor = (value: Paint) => <GradientEditor value={value} onChange={commit} />;
    const { rerender } = renderWithIcons(editor(initial));
    pressTrackAt(50);
    const next = commit.mock.calls[0][0] as GradientPaint;
    rerender(editor({ ...next, stops: next.stops.map((stop) => ({ ...stop, color: '#ff0000' })) }));
    expect(handle(2)).toHaveFocus();
  });

  it.each([true, false])('preserves a newer controlled selection through removal (same render: %s)', (together) => {
    const picks = vi.fn();
    const commit = vi.fn<(next: Paint) => void>();
    const editor = (value: Paint, selectedStop: number) => (
      <GradientEditor value={value} selectedStop={selectedStop} onChange={commit} onSelectionChange={picks} />
    );
    const { rerender } = renderWithIcons(editor(THREE, together ? 0 : 1));
    fireEvent.contextMenu(handle(1));
    const next = commit.mock.calls[0][0];
    if (!together) rerender(editor(THREE, 2));
    rerender(editor(next, together ? 1 : 2));
    expect(picks.mock.calls).toEqual(together ? [] : [[1]]);
    expect(handle(1)).not.toHaveFocus();
  });

  it('reports the stop an add selects once', () => {
    const picks = vi.fn();
    renderWithIcons(<Owned initial={THREE} picks={picks} />);
    pressTrackAt(50);
    expect(picks.mock.calls).toEqual([[3]]);
  });

  it('keeps a typed position when clicking to insert another stop', () => {
    const record = vi.fn();
    renderWithIcons(<Live initial={THREE} record={record} />);
    const position = screen.getByLabelText('Stop 1 position');
    act(() => position.focus());
    fireEvent.change(position, { target: { value: '20%' } });
    expect(record).not.toHaveBeenCalled();
    pressTrackAt(75);
    expect(record.mock.calls.map(([paint]) => paint.stops.length)).toEqual([3, 4]);
    expect(handle(1)).toHaveAttribute('aria-valuenow', '0.2');
    expect(handle(2)).toHaveAttribute('aria-valuenow', '0.375');
    expect(document.activeElement).toBe(handle(2));
  });

  it('inserts into the paint the owner applied when it finished an open pick', () => {
    const commit = vi.fn((next: Paint | null) => {
      if (!isGradientPaint(next) || next.stops.length !== 3) return next;
      return { ...next, stops: [{ ...next.stops[0], color: '#abcdef' }, ...next.stops.slice(1)] };
    });
    renderWithIcons(<PaintInput value={THREE} onChange={commit} />);
    fireEvent.input(screen.getByLabelText('Stop 1'), { target: { value: '#123456' } });
    pressTrackAt(75);
    expect(commit.mock.calls[1]?.[0]).toMatchObject({
      stops: [{ offset: 0, color: '#abcdef' }, THREE.stops[1], THREE.stops[2], { offset: 0.375 }],
    });
  });

  it('finishes an open color pick and adds a stop on a press on bare track', () => {
    const record = vi.fn();
    renderWithIcons(<Live initial={THREE} record={record} />);
    fireEvent.input(screen.getByLabelText('Stop 1'), { target: { value: '#123456' } });
    expect(record).not.toHaveBeenCalled();
    pressTrackAt(75);
    expect(record.mock.calls.map(([paint]) => paint.stops.length)).toEqual([3, 4]);
    expect(record.mock.calls[0][0].stops[0].color).toBe('#123456ff');
    expect(record.mock.calls[1][0].stops[0].color).toBe('#123456ff');
    expect(document.activeElement).toBe(handle(2));
  });

  it('adds and focuses a stop from the stop editor button', () => {
    renderWithIcons(<Live initial={THREE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    expect(document.activeElement).toBe(handle(2));
    expect(handle(2)).toHaveAttribute('aria-valuenow', '0.25');
  });

  it('reports the selection a removal moves once', () => {
    const picks = vi.fn();
    renderWithIcons(<Owned initial={THREE} picks={picks} />);
    fireEvent.focus(handle(2));
    picks.mockClear();
    fireEvent.keyDown(handle(2), { key: 'Delete' });
    expect(picks.mock.calls).toEqual([[0]]);
  });

  it('selects and focuses an added stop when the caller applies the commit after a microtask', async () => {
    const picks = vi.fn();
    renderWithIcons(<Owned initial={THREE} picks={picks} later />);
    pressTrackAt(50);
    await act(async () => { await Promise.resolve(); });
    expect(picks).toHaveBeenCalledWith(3);
    expect(screen.getByRole('group', { name: 'Stop 2 of 4' })).toBeInTheDocument();
    expect(document.activeElement).toBe(handle(2));
  });

  it('leaves focus where the user moved it before a late caller applies a removal', async () => {
    const picks = vi.fn();
    renderWithIcons(<><Owned initial={THREE} picks={picks} later /><button type="button">Elsewhere</button></>);
    handle(3).focus();
    fireEvent.keyDown(handle(3), { key: 'Delete' });
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    elsewhere.focus();
    picks.mockClear();
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole('group', { name: /of 2$/ })).toBeInTheDocument();
    expect(document.activeElement).toBe(elsewhere);
    expect(picks).not.toHaveBeenCalled();
  });

  it('forgets a declined removal once focus leaves, so a later list of its stops pulls nothing back', () => {
    const picks = vi.fn();
    const editor = (value: GradientPaint) => (
      <>
        <GradientEditor value={value} selectedStop={2} onSelectionChange={picks} onChange={() => {}} />
        <button type="button">Elsewhere</button>
      </>
    );
    const { rerender } = renderWithIcons(editor(THREE));
    handle(3).focus();
    fireEvent.keyDown(handle(3), { key: 'Delete' });
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    elsewhere.focus();
    rerender(editor({ ...THREE, stops: THREE.stops.slice(0, 2) }));
    expect(document.activeElement).toBe(elsewhere);
    expect(picks).not.toHaveBeenCalled();
  });

  it('lands an addition applied synchronously during preview', () => {
    function Editor() {
      const [value, setValue] = useState<Paint>(THREE);
      return <GradientEditor value={value} onInput={(next) => flushSync(() => setValue(next))} onChange={() => {}} />;
    }
    renderWithIcons(<Editor />);
    pressTrackAt(75);
    expect(document.activeElement).toBe(handle(2));
  });

  it('lands a delayed rounded addition after a copy of the previous value', () => {
    let committed: GradientPaint | undefined;
    const editor = (value: GradientPaint) => (
      <GradientEditor value={value} onChange={(next) => { committed = next as GradientPaint; }} />
    );
    const { rerender } = renderWithIcons(editor(THREE));
    pressTrackAt(75);
    rerender(editor({ ...THREE, stops: THREE.stops.map((stop) => ({ ...stop })) }));
    const next = committed!;
    rerender(editor({ ...next, stops: next.stops.map((stop) => ({ ...stop, offset: Math.round(stop.offset * 100) / 100 })) }));
    expect(document.activeElement).toBe(handle(2));
  });

  it('lands an addition a late caller applies a render after the typed position committed before it', () => {
    const commits: GradientPaint[] = [];
    const editor = (value: GradientPaint) => (
      <GradientEditor value={value} onChange={(next) => { commits.push(next as GradientPaint); }} />
    );
    const { rerender } = renderWithIcons(editor(THREE));
    const position = screen.getByLabelText('Stop 1 position');
    act(() => position.focus());
    fireEvent.change(position, { target: { value: '20%' } });
    pressTrackAt(75);
    expect(commits.map((paint) => paint.stops.length)).toEqual([3, 4]);
    rerender(editor(commits[0]!));
    rerender(editor(commits[1]!));
    expect(handle(2)).toHaveAttribute('aria-valuenow', '0.375');
    expect(document.activeElement).toBe(handle(2));
  });

  it('keeps focus in a field of the same shadow root reached before a late addition', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    let committed: GradientPaint | undefined;
    const editor = (value: GradientPaint) => (
      <><GradientEditor value={value} onChange={(next) => { committed = next as GradientPaint; }} /><input aria-label="Other" /></>
    );
    const { rerender } = renderWithIcons(editor(THREE), { container });
    const rail = container.querySelector<HTMLElement>('[data-slider-rail]')!;
    stubRect(rail, { left: 0, width: 200 });
    fireEvent.pointerDown(rail.parentElement!, { clientX: 75, clientY: 12, pointerId: 1, button: 0 });
    const other = within(container).getByLabelText('Other');
    act(() => other.focus());
    rerender(editor(committed!));
    expect(shadow.activeElement).toBe(other);
    host.remove();
  });

  it('keeps focus in a field reached before a late addition', () => {
    let committed: GradientPaint | undefined;
    const editor = (value: GradientPaint) => (
      <GradientEditor value={value} onChange={(next) => { committed = next as GradientPaint; }} />
    );
    const { rerender } = renderWithIcons(editor(THREE));
    pressTrackAt(75);
    const field = screen.getByLabelText('Stop 1 position');
    act(() => field.focus());
    rerender(editor(committed!));
    expect(document.activeElement).toBe(field);
  });

  it('returns focus to a surviving stop after removing the last stop with the button', () => {
    const initial = { ...THREE, stops: [...THREE.stops.slice(0, 2), { offset: 0.75, color: '#ffffffff' }, THREE.stops[2]] };
    renderWithIcons(<Live initial={initial} />);
    act(() => handle(4).focus());
    const remove = screen.getByRole('button', { name: 'Remove stop 4' });
    act(() => remove.focus());
    fireEvent.click(remove);
    expect(document.activeElement).toBe(handle(3));
  });

  it('does not land a removal on a simultaneous unrelated gradient', () => {
    const different = { ...THREE, stops: [{ offset: 0, color: '#101010ff' }, { offset: 1, color: '#202020ff' }] };
    const picks = vi.fn();
    function Editor() {
      const [value, setValue] = useState<Paint>(THREE);
      return <GradientEditor value={value} selectedStop={1} onSelectionChange={picks} onChange={() => setValue(different)} />;
    }
    renderWithIcons(<Editor />);
    fireEvent.keyDown(handle(2), { key: 'Delete' });
    expect(picks).not.toHaveBeenCalled();
  });

  it('keeps a delayed removal tied to its own commit after an intervening arrow edit', () => {
    const commits: GradientPaint[] = [];
    const editor = (value: GradientPaint) => (
      <GradientEditor value={value} onChange={(next) => { commits.push(next as GradientPaint); }} />
    );
    const { rerender } = renderWithIcons(editor(THREE));
    act(() => handle(3).focus());
    fireEvent.keyDown(handle(3), { key: 'Delete' });
    fireEvent.keyDown(handle(1), { key: 'ArrowRight' });
    expect(commits).toHaveLength(2);
    rerender(editor(commits[0]));
    expect(document.activeElement).toBe(handle(2));
  });

  it('cancels an opacity scrub on the stop it began on when the caller moves the selection mid-scrub', () => {
    const seen: Paint[] = [];
    const onCancel = vi.fn();
    const onChange = vi.fn();
    const editor = (selected: number) => (
      <GradientEditor value={THREE} selectedStop={selected} onInput={(next) => seen.push(next)} onChange={onChange} onCancel={onCancel} />
    );
    const { rerender } = renderWithIcons(editor(0));
    const opacity = screen.getByLabelText('Stop 1 opacity');
    fireEvent.pointerDown(opacity);
    fireEvent.input(opacity, { target: { value: '25' } });
    rerender(editor(1));
    expect((seen.at(-1) as GradientPaint).stops).toEqual(THREE.stops);
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(document);
    fireEvent.keyDown(screen.getByLabelText('Stop 2 opacity'), { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('hands the selection to the neighbor of a stop pressed and dragged off the track', () => {
    renderWithIcons(<Live initial={THREE} />);
    const third = handle(3);
    stubRect(third.parentElement!, { left: 0, width: 200, top: 0, bottom: 24, height: 24 });
    fireEvent.pointerDown(third, { clientX: 200, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.focus(third);
    expect(screen.getByRole('group', { name: 'Stop 3 of 3' })).toBeInTheDocument();
    fireEvent.pointerMove(document, { clientX: 200, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 200, clientY: 100, pointerId: 1 });
    expect(screen.getByRole('group', { name: 'Stop 2 of 2' })).toBeInTheDocument();
    expect(screen.getByLabelText('Stop 2')).toHaveValue('#00ff00');
  });
});
