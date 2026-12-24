import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpanStrip } from './SpanStrip';
import type { SpanStripSpan } from './spanLayout';

const SPANS: SpanStripSpan[] = [{ id: 'a', label: 'a', ms: 1000 }];
const rect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });

describe('SpanStrip seeking', () => {
  it('sends the release to the callback that saw the hold when onSeek goes away mid-drag', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    screen.getByRole('slider').getBoundingClientRect = rect;
    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 20, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(100, true);
    rerender(<SpanStrip spans={SPANS} at={450} aria-label="lane" />);
    expect(onSeek).toHaveBeenLastCalledWith(450, false);
  });

  it('leaves the arrows alone while a pointer holds the playhead', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = rect;
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
    const calls = onSeek.mock.calls.length;
    expect(fireEvent.keyDown(slider, { key: 'ArrowRight' })).toBe(true);
    expect(onSeek).toHaveBeenCalledTimes(calls);
    fireEvent.pointerUp(slider, { clientX: 100, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(500, false);
  });

  it('leaves a modified arrow to the browser', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
      expect(fireEvent.keyDown(slider, { key: 'ArrowLeft', [mod]: true })).toBe(true);
      expect(fireEvent.keyDown(slider, { key: 'Home', [mod]: true })).toBe(true);
    }
    expect(onSeek).not.toHaveBeenCalled();
    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true });
    expect(onSeek).toHaveBeenLastCalledWith(350, false);
  });

  it('maps a press inside the border onto the track the playhead is drawn across', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.style.borderLeft = '1px solid';
    slider.style.borderRight = '1px solid';
    slider.getBoundingClientRect = () => ({ ...rect(), width: 202, right: 202 });
    slider.style.paddingLeft = '20px';
    fireEvent.pointerDown(slider, { clientX: 101, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(500, true);
    fireEvent.pointerUp(slider, { clientX: 201, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(1000, false);
  });
});

it('restores the displayed time on Escape', () => {
  const onSeek = vi.fn();
  render(<SpanStrip spans={SPANS} at={1500} aria-label="lane" onSeek={onSeek} />);
  const slider = screen.getByRole('slider');
  slider.getBoundingClientRect = rect;
  fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
  fireEvent.keyDown(slider, { key: 'Escape' });
  expect(onSeek).toHaveBeenLastCalledWith(1000, false);
});

it('ends the previous owner’s hold when the owner changes', () => {
  const before = vi.fn();
  const after = vi.fn();
  const { rerender } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" owner="before" onSeek={before} />);
  const slider = screen.getByRole('slider');
  slider.getBoundingClientRect = rect;
  fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
  rerender(<SpanStrip spans={SPANS} at={300} aria-label="lane" owner="after" onSeek={after} />);
  fireEvent.pointerUp(slider, { clientX: 100, pointerId: 1 });
  expect(before.mock.calls).toEqual([[500, true], [450, false]]);
  expect(after).not.toHaveBeenCalled();
});
