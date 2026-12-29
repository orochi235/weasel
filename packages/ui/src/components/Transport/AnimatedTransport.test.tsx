import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { stubRect } from '../Slider/testing/stubRect';
import { AnimatedTransport } from './AnimatedTransport';
import { fakeHandle } from './timelineHandle.fixtures';

describe('AnimatedTransport', () => {
  it('plays, loops, and scrubs the handle it is given, and shows where it stands', () => {
    const h = fakeHandle();
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.resume).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Loop' }));
    expect(h.setLoop).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Loop' }).getAttribute('aria-checked')).toBe('true');
    act(() => { h.seek(250); });
    expect(screen.getByTestId('timeline-time').textContent).toBe('0.25s / 1.00s');
  });

  it('leaves out the scrub bar given scrub={false}', () => {
    renderWithIcons(<AnimatedTransport handle={fakeHandle()} scrub={false} />);
    expect(screen.queryByRole('slider', { name: 'Position' })).toBeNull();
  });

  it.each(['Position', 'Rate'])('keeps a canceled handle untouched after a %s drag', (name) => {
    const h = fakeHandle();
    renderWithIcons(<AnimatedTransport handle={h} rates={[0.5, 1, 2]} />);
    const thumb = screen.getByRole('slider', { name });
    stubRect(thumb.parentElement!, { left: 0, width: 200, right: 200 });
    fireEvent.pointerDown(thumb, { clientX: name === 'Rate' ? 100 : 0, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 4, pointerId: 1 });
    const write = name === 'Rate' ? h.setTimeScale : h.seek;
    expect(write).toHaveBeenCalledTimes(1);
    act(() => h.cancel());
    fireEvent.pointerUp(document, { clientX: 100, clientY: 4, pointerId: 1 });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('ends a scrub begun on one handle when given another', () => {
    const a = fakeHandle();
    const b = fakeHandle();
    const { rerender } = renderWithIcons(<AnimatedTransport handle={a} />);
    const thumb = screen.getByRole('slider', { name: 'Position' });
    stubRect(thumb.parentElement!, { left: 0, width: 200, right: 200 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 4, pointerId: 1 });
    expect(a.seek).toHaveBeenCalled();
    rerender(<AnimatedTransport handle={b} />);
    fireEvent.pointerMove(document, { clientX: 150, clientY: 4, pointerId: 1 });
    fireEvent.pointerCancel(document, { pointerId: 1 });
    expect(b.seek).not.toHaveBeenCalled();
  });
});
