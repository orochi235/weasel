import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { UnitField } from './UnitField';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup() {
  const onKeyDown = vi.fn();
  render(<div onKeyDown={onKeyDown}><UnitField value={5} onChange={() => {}} aria-label="Width" /></div>);
  const field = screen.getByRole('spinbutton', { name: 'Width' });
  field.focus();
  return { onKeyDown, field };
}

it.each(['9', 'x', ''])('keeps an Escape that ends typing from what is around it (%o)', (text) => {
  const { onKeyDown, field } = setup();
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(field).toHaveValue('5');
  expect(onKeyDown).not.toHaveBeenCalled();
});

it('keeps an Escape after a pause has committed the typing', () => {
  vi.useFakeTimers();
  const { onKeyDown, field } = setup();
  fireEvent.change(field, { target: { value: '5.0' } });
  act(() => { vi.advanceTimersByTime(IDLE_SETTLE_MS); });
  expect(field).toHaveValue('5.0');
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(onKeyDown).not.toHaveBeenCalled();
});

it('lets an Escape through with nothing typed, so a dialog closes on it', () => {
  const { onKeyDown, field } = setup();
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(onKeyDown).toHaveBeenCalledOnce();
});
