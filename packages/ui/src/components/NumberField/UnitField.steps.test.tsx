import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnitField, type UnitFieldProps } from './UnitField';

afterEach(cleanup);

function setup(props: Partial<UnitFieldProps>) {
  const onChange = vi.fn();
  render(<UnitField value={5} onChange={onChange} settleWhenIdle={false} steppers aria-label="Width" {...props} />);
  const field = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width' });
  field.focus();
  return { onChange, field };
}

function wheel(field: HTMLElement, deltaY: number): boolean {
  const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
  act(() => { field.dispatchEvent(e); });
  return e.defaultPrevented;
}

// The arrow keys, the wheel, and the steppers answer alike whether a step is there to take.
describe('UnitField, whether a step is available', () => {
  it.each([['empty', { value: Number.NaN }], ['mixed', { mixed: true }]])('steps a field showing nothing, being %s, to the bound a step from 0 lands on', (_, props) => {
    const { onChange, field } = setup({ minValue: 0, ...props });
    expect(screen.getByRole('button', { name: /^Decrease/ })).not.toBeDisabled();
    expect(wheel(field, 100)).toBe(true);
    cleanup();
    const keyed = setup({ minValue: 0, ...props });
    expect(fireEvent.keyDown(keyed.field, { key: 'ArrowDown' })).toBe(false);
    for (const calls of [onChange.mock.calls, keyed.onChange.mock.calls]) expect(calls).toEqual([[0]]);
  });

  it('refuses a step at the bound, leaving text it cannot read for blur or Escape', () => {
    const { onChange, field } = setup({ value: 10, maxValue: 10 });
    fireEvent.change(field, { target: { value: '1x' } });
    expect(screen.getByRole('button', { name: /^Increase/ })).toBeDisabled();
    expect(wheel(field, -100)).toBe(false);
    expect(fireEvent.keyDown(field, { key: 'ArrowUp' })).toBe(true);
    expect(field).toHaveValue('1x');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('UnitField, stepping from a typed infinity', () => {
  it('steps from the bound an infinity settles to, as blur reads it', () => {
    const { onChange, field } = setup({ value: 5, minValue: 0, maxValue: 10 });
    fireEvent.change(field, { target: { value: '∞' } });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(9);
  });

  it('steps from the value where no bound settles the infinity', () => {
    const { onChange, field } = setup({ value: 5 });
    fireEvent.change(field, { target: { value: '∞' } });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(4);
  });
});
