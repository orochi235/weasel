import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PropertyField } from '../PropertyField';

const field = (value: number, onChange: (n: number) => void) => (
  <PropertyField kind="number" control="slider" label="Width" value={value} min={0} max={100} onChange={onChange} />
);

it('follows an outside change while focused with nothing typed, and steps from the new value', () => {
  const onChange = vi.fn();
  const { rerender } = render(field(30, onChange));
  const readout = screen.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement;
  act(() => readout.focus());
  rerender(field(60, onChange));
  expect(readout.value).toBe('60');
  fireEvent.keyDown(readout, { key: 'ArrowUp' });
  expect(onChange).toHaveBeenLastCalledWith(61);
});

it('keeps a typed draft through an outside change', () => {
  const onChange = vi.fn();
  const { rerender } = render(field(30, onChange));
  const readout = screen.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement;
  act(() => readout.focus());
  fireEvent.change(readout, { target: { value: '45' } });
  rerender(field(60, onChange));
  expect(readout.value).toBe('45');
  fireEvent.blur(readout);
  expect(onChange).toHaveBeenLastCalledWith(45);
});
