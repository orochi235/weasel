import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { act, screen, fireEvent } from '@testing-library/react';
import type { GradientPaint, Paint } from '@weasel-js/paint';
import { stubRect } from '../Slider/testing/stubRect';
import { GradientEditor } from './GradientEditor';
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

function Live({ initial }: { initial: GradientPaint }) {
  const [value, setValue] = useState<Paint>(initial);
  return <GradientEditor value={value} onInput={setValue} onChange={setValue} />;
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

  it('reports the stop an add selects once', () => {
    const picks = vi.fn();
    renderWithIcons(<Owned initial={THREE} picks={picks} />);
    pressTrackAt(50);
    expect(picks.mock.calls).toEqual([[3]]);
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
