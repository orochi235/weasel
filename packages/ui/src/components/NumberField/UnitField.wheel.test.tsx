import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { act, fireEvent, render, screen } from '@testing-library/react';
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

  it.each([[24, 4], [32, 3]])('steps twice for 96 px however it is sliced (%i px × %i)', (delta, count) => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    for (let i = 0; i < count; i++) wheel(field, delta);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('steps once per 48 px of a distance sliced into events smaller than a step', async () => {
    await fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 47 }), { minLength: 1, maxLength: 40 }), (slices) => {
        const onChange = vi.fn();
        const { unmount } = render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
        const field = screen.getByRole('spinbutton', { name: 'Width' });
        field.focus();
        for (const d of slices) wheel(field, d);
        unmount();
        const total = slices.reduce((a, b) => a + b, 0);
        expect(onChange).toHaveBeenCalledTimes(Math.floor(total / 48));
      }),
      { numRuns: 40 },
    );
  });

  it('steps once for a notch however far it reaches', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    wheel(field, 3, WheelEvent.DOM_DELTA_LINE);
    wheel(field, 400);
    expect(onChange.mock.calls).toEqual([[4], [3]]);
  });

  it('drops what a gesture left short of a step once the wheel rests', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    const at = (deltaY: number, timeStamp: number) => {
      const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      Object.defineProperty(e, 'timeStamp', { value: timeStamp });
      act(() => { field.dispatchEvent(e); });
    };
    at(40, 1000);
    at(8, 1600);
    expect(onChange).not.toHaveBeenCalled();
    at(40, 1900);
    expect(onChange).toHaveBeenCalledTimes(1);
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

  it('leaves a swipe more sideways than vertical to the page, and drops the travel before it', () => {
    const onChange = vi.fn();
    render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    const sideways = (init: WheelEventInit) => {
      const e = new WheelEvent('wheel', { ...init, bubbles: true, cancelable: true });
      act(() => { field.dispatchEvent(e); });
      return e.defaultPrevented;
    };
    wheel(field, 40);
    for (let i = 0; i < 5; i++) expect(sideways({ deltaX: 100, deltaY: 6 })).toBe(false);
    expect(sideways({ deltaY: 100, shiftKey: true })).toBe(false);
    wheel(field, 8);
    expect(onChange).not.toHaveBeenCalled();
    expect(sideways({ deltaX: 10, deltaY: 60 })).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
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

  // A free-spinning wheel sends several notches before the field renders the first step.
  it('steps each notch that arrives before the field renders the last', () => {
    function Host() {
      const [value, setValue] = useState(5);
      return <UnitField value={value} onChange={setValue} aria-label="Width" />;
    }
    render(<Host />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    act(() => {
      for (let i = 0; i < 3; i++) field.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    });
    expect(field).toHaveValue('8');
  });

  it('steps on from typed text the first of several notches has already taken', () => {
    function Host() {
      const [value, setValue] = useState(5);
      return <UnitField value={value} onChange={setValue} aria-label="Width" />;
    }
    render(<Host />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    fireEvent.change(field, { target: { value: '20' } });
    act(() => {
      for (let i = 0; i < 2; i++) field.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    });
    expect(field).toHaveValue('22');
  });

  it('starts a new swipe after one the page scrolled by', () => {
    const onChange = vi.fn();
    const { rerender } = render(<UnitField value={9} maxValue={10} onChange={onChange} aria-label="Width" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    wheel(field, -40);
    rerender(<UnitField value={10} maxValue={10} onChange={onChange} aria-label="Width" />);
    expect(wheel(field, -8)).toBe(false);
    rerender(<UnitField value={9} maxValue={10} onChange={onChange} aria-label="Width" />);
    wheel(field, -8);
    expect(onChange).not.toHaveBeenCalled();
  });
});

it('drops partial travel when the page cannot yield the next wheel event', () => {
  const onChange = vi.fn();
  render(<UnitField value={5} onChange={onChange} aria-label="Width" />);
  const field = screen.getByRole('spinbutton', { name: 'Width' });
  field.focus();
  fireEvent.wheel(field, { deltaY: 40, cancelable: true });
  fireEvent.wheel(field, { deltaY: 48, cancelable: false });
  fireEvent.wheel(field, { deltaY: 8, cancelable: true });
  expect(onChange).not.toHaveBeenCalled();
});
