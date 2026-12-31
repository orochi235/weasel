import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDLE_SETTLE_MS } from '../../../useIdleSettle';
import { PropertyControl } from '../PropertyField';
import type { PropertyNumberFieldProps } from '../controls/fieldTypes';

afterEach(() => vi.useRealTimers());

type Extra = Partial<Omit<PropertyNumberFieldProps, 'kind' | 'value' | 'onChange'>>;

function slider(value: number, extra: Extra = {}) {
  const onChange = vi.fn();
  render(<PropertyControl kind="number" control="slider" name="Gap" value={value} {...extra} onChange={onChange} />);
  return { onChange, readout: screen.getByRole('spinbutton', { name: 'Gap' }) as HTMLInputElement };
}

function type(readout: HTMLElement, text: string) {
  fireEvent.focus(readout);
  fireEvent.change(readout, { target: { value: text } });
  fireEvent.blur(readout);
}

describe('a slider readout reads typed numbers in value units', () => {
  it('keeps a finite number near an endless stop finite', () => {
    const { readout, onChange } = slider(50, { min: 0, max: 100, endless: 'max', valueRange: { min: 0 } });
    type(readout, '100.75');
    expect(onChange).toHaveBeenLastCalledWith(100.75);
    type(readout, '101.25');
    expect(onChange).toHaveBeenLastCalledWith(101.25);
  });

  it('holds a number past a declared endless end to that end', () => {
    const { readout, onChange } = slider(50, { min: 0, max: 5000, step: 100, endless: 'max' });
    type(readout, '5060');
    expect(onChange).toHaveBeenLastCalledWith(5000);
  });
});

describe('a slider readout announces the value itself', () => {
  it('omits aria-valuenow at an endless stop, where aria-valuetext says the word', () => {
    const { readout } = slider(Infinity, { min: 0, max: 5000, step: 100, endless: 'max' });
    expect(readout).not.toHaveAttribute('aria-valuenow');
    expect(readout.getAttribute('aria-valuetext')).toBeTruthy();
  });

  it('keeps its current value and its bounds in one domain', () => {
    const { readout } = slider(Infinity, { min: 0, max: 100, endless: 'max', valueRange: { min: 20, max: 80 } });
    expect(readout).not.toHaveAttribute('aria-valuenow');
    expect(readout).toHaveAttribute('aria-valuemin', '20');
    expect(readout).toHaveAttribute('aria-valuemax', '80');
  });

  it('reports a finite value as it is', () => {
    const { readout } = slider(42, { min: 0, max: 100 });
    expect(readout).toHaveAttribute('aria-valuenow', '42');
  });
});

describe('a slider readout takes += and -=', () => {
  it('reports the amount to onOffset', () => {
    const onOffset = vi.fn();
    const { readout, onChange } = slider(20, { min: 0, max: 100, onOffset });
    type(readout, '+=5');
    expect(onOffset).toHaveBeenCalledWith(5);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves the value by the amount without onOffset', () => {
    const { readout, onChange } = slider(20, { min: 0, max: 100 });
    type(readout, '-=5');
    expect(onChange).toHaveBeenLastCalledWith(15);
  });
});

describe('a slider readout settles once typing rests', () => {
  it('commits while focus stays where settleWhenIdle holds', () => {
    vi.useFakeTimers();
    const { readout, onChange } = slider(20, { min: 0, max: 100, settleWhenIdle: true });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '45' } });
    act(() => { vi.advanceTimersByTime(IDLE_SETTLE_MS + 50); });
    expect(onChange.mock.calls).toEqual([[45]]);
    fireEvent.blur(readout);
    expect(onChange.mock.calls).toEqual([[45]]);
  });

  it('waits for blur where settleWhenIdle is false', () => {
    vi.useFakeTimers();
    const { readout, onChange } = slider(20, { min: 0, max: 100, settleWhenIdle: false });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '45' } });
    act(() => { vi.advanceTimersByTime(IDLE_SETTLE_MS * 3); });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(readout);
    expect(onChange.mock.calls).toEqual([[45]]);
  });
});

describe('a slider readout is as wide as what it shows', () => {
  it('fits a value past an open track', () => {
    const { readout } = slider(500000, { min: 200 });
    expect(readout.style.getPropertyValue('--wzl-property-readout-fit')).toBe('6ch');
  });

  it('fits the text being typed', () => {
    const { readout } = slider(250, { min: 200 });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '12345678' } });
    expect(readout.style.getPropertyValue('--wzl-property-readout-fit')).toBe('8ch');
  });
});

describe('a slider readout\'s keys stop only at the stops its track draws', () => {
  it('passes a stop past the track', () => {
    const { readout, onChange } = slider(99, { min: 0, max: 100, step: 10, valueRange: { min: 0 }, stops: [105] });
    fireEvent.keyDown(readout, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(109);
  });
});
