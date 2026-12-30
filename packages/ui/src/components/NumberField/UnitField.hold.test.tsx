import { Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const up = () => screen.getByRole('button', { name: /^Increase/ });
const down = () => screen.getByRole('button', { name: /^Decrease/ });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

function setup() {
  const onChange = vi.fn();
  const field = (maxValue?: number) => <UnitField value={1} maxValue={maxValue} steppers onChange={onChange} aria-label="Width" />;
  const { rerender } = render(field());
  return { onChange, limit: (max?: number) => rerender(field(max)) };
}

describe('UnitField, a held stepper and other pointers', () => {
  it('ignores a second pointer, whose press, release, and leaving neither step nor end the hold', () => {
    const { onChange } = setup();
    fireEvent.pointerDown(up(), { pointerId: 1 });
    fireEvent.pointerDown(down(), { pointerId: 2 });
    fireEvent.pointerUp(down(), { pointerId: 2 });
    fireEvent.pointerLeave(down(), { pointerId: 2 });
    fireEvent.pointerCancel(up(), { pointerId: 2 });
    expect(onChange.mock.calls).toEqual([[2]]);
    wait(1000);
    expect(onChange.mock.calls.length).toBeGreaterThan(2);
    expect(onChange).not.toHaveBeenCalledWith(0);
  });

  it.each([
    ['is released', () => fireEvent.pointerUp(up(), { pointerId: 1 })],
    ['is canceled', () => fireEvent.pointerCancel(up(), { pointerId: 1 })],
    ['leaves the button', () => fireEvent.pointerLeave(up(), { pointerId: 1 })],
  ])('ends the hold when its own pointer %s, and takes the next press', (_, end) => {
    const { onChange } = setup();
    fireEvent.pointerDown(up(), { pointerId: 1 });
    end();
    wait(1000);
    expect(onChange.mock.calls).toEqual([[2]]);
    fireEvent.pointerDown(down(), { pointerId: 2 });
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  it('does not resume a hold whose button was disabled for a moment', () => {
    const { onChange, limit } = setup();
    fireEvent.pointerDown(up(), { pointerId: 1 });
    limit(1);
    limit();
    wait(1000);
    expect(onChange.mock.calls).toEqual([[2]]);
  });
});

describe('UnitField, a stepper held by touch or pen', () => {
  // A touch or pen press captures its pointer to the button, and a captured pointer sends no leave. jsdom has no
  // capture, so the button's capture methods stand in for the browser's.
  it.each(['touch', 'pen'])('lets go of the %s pointer it captured, so leaving the button ends the hold', (pointerType) => {
    const { onChange } = setup();
    const button = up() as HTMLButtonElement & { hasPointerCapture: (id: number) => boolean; releasePointerCapture: (id: number) => void };
    const captured = new Set([7]);
    button.hasPointerCapture = (id) => captured.has(id);
    button.releasePointerCapture = vi.fn((id: number) => { captured.delete(id); });
    fireEvent.pointerDown(button, { pointerId: 7, pointerType });
    expect(button.releasePointerCapture).toHaveBeenCalledWith(7);
    fireEvent.pointerLeave(button, { pointerId: 7, pointerType });
    const steps = onChange.mock.calls.length;
    wait(1000);
    expect(onChange.mock.calls.length).toBe(steps);
  });
});

it('ends a held stepper when Suspense hides it', () => {
  const onChange = vi.fn();
  const waiting = new Promise<never>(() => {});
  function Field({ hidden }: { hidden: boolean }) {
    if (hidden) throw waiting;
    return <UnitField value={1} steppers onChange={onChange} aria-label="Width" />;
  }
  const tree = (hidden: boolean) => <Suspense fallback="Loading"><Field hidden={hidden} /></Suspense>;
  const { rerender } = render(tree(false));
  fireEvent.pointerDown(up(), { pointerId: 1 });
  expect(onChange.mock.calls).toEqual([[2]]);
  rerender(tree(true));
  expect(screen.getByText('Loading')).toBeVisible();
  wait(1000);
  expect(onChange.mock.calls).toEqual([[2]]);
});
