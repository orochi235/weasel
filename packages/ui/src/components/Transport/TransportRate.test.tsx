import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { stubRect } from '../Slider/testing/stubRect';
import { Transport } from './Transport';

/** A transport whose caller renders each rate it previews, as a live one does, recording each. */
function renderControlled(start: number, rates?: readonly number[]) {
  const heard: number[] = [];
  let changeRate: (rate: number) => void;
  let changeHold: (hold: 'readOnly' | 'disabled') => void;
  function Harness() {
    const [rate, setRate] = useState(start);
    changeRate = setRate;
    const [held, setHeld] = useState<'readOnly' | 'disabled'>();
    changeHold = setHeld;
    return (
      <Transport
        playing={false} loop={false} playhead={0} duration={1000} rates={rates}
        onPlayingChange={() => {}} onLoopChange={() => {}}
        readOnly={held === 'readOnly'} disabled={held === 'disabled'}
        rate={rate} onRateChange={(r) => { heard.push(r); setRate(r); }}
      />
    );
  }
  renderWithIcons(<Harness />);
  const thumb = screen.getByRole('slider', { name: 'Rate' });
  stubRect(thumb.parentElement!, { left: 0, width: 300, right: 300 });
  return {
    thumb, heard,
    setRate: (rate: number) => act(() => changeRate(rate)),
    hold: (state: 'readOnly' | 'disabled') => act(() => changeHold(state)),
  };
}

describe('Transport rate edits', () => {
  it('keeps each detent meaning the same rate through a drag away from an off-list rate', () => {
    const { thumb, heard } = renderControlled(0.75, [0.5, 1, 2]);
    // Detents 0.5, 0.75, 1, 2 at x 0, 100, 200, 300.
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 4, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 205, clientY: 4, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 205, clientY: 4, pointerId: 1 });
    expect(heard).toEqual([1]);
  });

  it.each([false, true])('keeps press-time detents across an outside rate change (already moved: %s)', (moved) => {
    const { thumb, heard, setRate } = renderControlled(1, [0.5, 1, 2]);
    fireEvent.pointerDown(thumb, { clientX: 150, clientY: 4, pointerId: 1, button: 0 });
    if (moved) fireEvent.pointerMove(document, { clientX: 0, clientY: 4, pointerId: 1 });
    setRate(0.75);
    expect(thumb).toHaveAttribute('aria-valuetext', '0.75 times');
    expect(thumb).toHaveAttribute('aria-valuemax', '2');
    fireEvent.pointerMove(document, { clientX: 300, clientY: 4, pointerId: 1 });
    expect(heard.at(-1)).toBe(2);
    if (moved) {
      fireEvent.pointerCancel(document, { pointerId: 1 });
      expect(heard.at(-1)).toBe(1);
    } else {
      fireEvent.pointerUp(document, { clientX: 300, clientY: 4, pointerId: 1 });
    }
    setRate(0.75);
    expect(thumb).toHaveAttribute('aria-valuemax', '3');
  });

  it.each(['readOnly', 'disabled'] as const)('restores the starting rate when the transport becomes %s', (state) => {
    const { thumb, heard, hold } = renderControlled(1, [0.5, 1, 2]);
    fireEvent.pointerDown(thumb, { clientX: 150, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 4, pointerId: 1 });
    hold(state);
    fireEvent.pointerMove(document, { clientX: 0, clientY: 4, pointerId: 1 });
    fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
    fireEvent.pointerUp(document, { clientX: 0, clientY: 4, pointerId: 1 });
    expect(heard).toEqual([2, 1]);
  });

  it('puts back the off-list rate a canceled edit started from', () => {
    const { thumb, heard } = renderControlled(1.5);
    // Detents 0.25, 0.5, 1, 1.5, 2, 4 at x 0, 60, 120, 180, 240, 300.
    fireEvent.pointerDown(thumb, { clientX: 180, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 4, pointerId: 1 });
    fireEvent.pointerCancel(document, { pointerId: 1 });
    expect(heard.slice(0, 2)).toEqual([2, 4]);
    expect(heard.at(-1)).toBe(1.5);
    expect(screen.getByRole('slider', { name: 'Rate' }).getAttribute('aria-valuetext')).toMatch(/1\.5/);
  });
});
