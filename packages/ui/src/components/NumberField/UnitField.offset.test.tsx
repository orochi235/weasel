import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { act, cleanup, render, fireEvent, screen } from '@testing-library/react';
import { unit } from '@weasel-js/quantity';
import { UnitField } from './UnitField';

const CM = { mm: 0.1, cm: 1 };

function type(text: string, props: Partial<Parameters<typeof UnitField>[0]> = {}) {
  const onChange = vi.fn();
  render(<UnitField value={5} onChange={onChange} accepts={CM} aria-label="X" {...props} />);
  const field = screen.getByRole('spinbutton', { name: 'X' });
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
  return { onChange, field };
}

describe('UnitField offsets', () => {
  it('sends += and -= to onOffset as an amount, units read', () => {
    const onOffset = vi.fn();
    const { onChange } = type('-= 20mm', { onOffset });
    expect(onOffset).toHaveBeenCalledWith(-2);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes an offset in a mixed field, which has no value of its own', () => {
    const onOffset = vi.fn();
    type('+=3', { value: NaN, onOffset });
    expect(onOffset).toHaveBeenCalledWith(3);
  });

  it('subtracts an offset written with the display minus sign', () => {
    expect(type('−=2').onChange).toHaveBeenCalledWith(3);
  });

  it('adds an offset to the value without onOffset', () => {
    expect(type('+=3').onChange).toHaveBeenCalledWith(8);
  });

  it('commits nothing for an offset that does not read, showing the value again', () => {
    const onOffset = vi.fn();
    const { onChange, field } = type('+=lots', { onOffset });
    expect(onOffset).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(field).toHaveValue('5');
  });

  it('commits nothing for an infinite offset when the caller takes offsets', () => {
    const onOffset = vi.fn();
    const { onChange, field } = type('+=∞', { onOffset, maxValue: 10 });
    expect(onOffset).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(field).toHaveValue('5');
  });

  it('steps each value of a mixed field by its own amount through onOffset', () => {
    const onOffset = vi.fn();
    const onChange = vi.fn();
    render(<UnitField value={NaN} mixed step={2} minValue={0} onChange={onChange} onOffset={onOffset} steppers aria-label="Mixed" />);
    const field = screen.getByRole('spinbutton', { name: 'Mixed' });
    fireEvent.keyDown(field, { key: 'ArrowUp' });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'PageUp' });
    expect(onOffset.mock.calls).toEqual([[2], [-2], [20]]);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Decrease/ })).not.toBeDisabled();
    fireEvent.keyDown(field, { key: 'Home' });
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('applies an offset once when its host settles the field and blurs it in one event', () => {
    const onOffset = vi.fn();
    const settle = createRef<() => void>();
    render(<UnitField value={5} onChange={() => {}} onOffset={onOffset} settleRef={settle} aria-label="X" />);
    const field = screen.getByRole('spinbutton', { name: 'X' });
    field.focus();
    fireEvent.change(field, { target: { value: '+=2' } });
    act(() => {
      settle.current?.();
      field.blur();
    });
    expect(onOffset.mock.calls).toEqual([[2]]);
  });

  it.each<[string, Partial<Parameters<typeof UnitField>[0]>]>([
    ['its own units', { accepts: { K: 1, degC: { factor: 1, offset: 273.15 } } }],
    ["its display's units", { accepts: undefined, display: unit('K', { accepts: { degC: { factor: 1, offset: 273.15 } } }) }],
  ])('reads an offset as a difference in %s, without the unit\'s zero point', (_, props) => {
    const onOffset = vi.fn();
    type('+=2degC', { ...props, onOffset });
    expect(onOffset).toHaveBeenCalledWith(2);
    cleanup();
    expect(type('-=2degC', props).onChange).toHaveBeenCalledWith(3);
    cleanup();
    expect(type('2degC', props).onChange).toHaveBeenCalledWith(275.15);
  });
});
