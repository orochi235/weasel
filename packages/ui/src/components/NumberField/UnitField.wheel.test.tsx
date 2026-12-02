import { describe, it, expect, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

describe('UnitField wheel', () => {
  function wheel(field: HTMLElement, deltaY: number, deltaMode = 0, ctrlKey = false): boolean {
    const e = new WheelEvent('wheel', { deltaY, deltaMode, ctrlKey, bubbles: true, cancelable: true });
    act(() => { field.dispatchEvent(e); });
    return e.defaultPrevented;
  }

  it('leaves the page to scroll when the focused field cannot step', () => {
    const onChange = vi.fn();
    const { rerender } = render(<UnitField value={5} readOnly onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    expect(wheel(field, -100)).toBe(false);
    rerender(<UnitField value={10} maxValue={10} onChange={onChange} aria-label="Width" />);
    expect(wheel(field, -100)).toBe(false);
    expect(wheel(field, 100)).toBe(true);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(9);
  });

  it('steps once per notch however a trackpad slices its distance into events', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    for (let i = 0; i < 30; i++) expect(wheel(field, 4)).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('steps once for a notch however far it reaches', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    wheel(field, 3, WheelEvent.DOM_DELTA_LINE);
    wheel(field, 400);
    expect(onChange.mock.calls).toEqual([[4], [4]]);
  });

  it('drops a partial swipe that turns back', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    wheel(field, 40);
    wheel(field, -40);
    expect(onChange).not.toHaveBeenCalled();
  });

  // A trackpad pinch arrives as a ctrl+wheel; it zooms the page rather than edit the number.
  it('leaves a ctrl+wheel to the page', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    expect(wheel(field, -100, 0, true)).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('steps a field focused inside a shadow root', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const container = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
    const onChange = vi.fn();
    const { unmount } = render(<UnitField value={5} onChange={onChange} aria-label="Width" />, { container });
    const field = container.querySelector('input')!;
    field.focus();
    expect(wheel(field, -100)).toBe(true);
    expect(onChange).toHaveBeenCalledWith(6);
    unmount();
    host.remove();
  });
});
