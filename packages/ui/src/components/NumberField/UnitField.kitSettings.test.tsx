import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import { UnitField } from './UnitField';
import { REPEAT_DELAY_MS, REPEAT_EVERY_MS } from '@weasel-js/ui-input';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Host() {
  const [value, setValue] = useState(0);
  return <UnitField value={value} steppers onChange={setValue} aria-label="Count" />;
}

/** The value after the stepper is held through each of `waits` in turn, each its own render. */
function heldFor(settings: KitSettingsOverrides | undefined, ...waits: number[]): string {
  vi.useFakeTimers();
  const host: ReactNode = <Host />;
  render(settings === undefined ? host : <KitSettingsProvider value={settings}>{host}</KitSettingsProvider>);
  fireEvent.pointerDown(screen.getByRole('button', { name: /^Increase/ }));
  for (const ms of waits) act(() => { vi.advanceTimersByTime(ms); });
  return (screen.getByRole('spinbutton', { name: 'Count' }) as HTMLInputElement).value;
}

describe('UnitField kit settings', () => {
  it('repeats after the constants with no provider', () => {
    expect(heldFor(undefined, REPEAT_DELAY_MS - 1)).toBe('1');
    cleanup();
    expect(heldFor(undefined, REPEAT_DELAY_MS, REPEAT_EVERY_MS)).toBe('3');
  });

  it("repeats after the provider's numberField.repeatDelayMs, every numberField.repeatEveryMs", () => {
    const settings = { numberField: { repeatDelayMs: 100, repeatEveryMs: 10 } };
    expect(heldFor(settings, 99)).toBe('1');
    cleanup();
    expect(heldFor(settings, 100, 10, 10, 10)).toBe('5');
  });
});

it('steps on touch tap or hold and leaves a canceled touch alone', () => {
  vi.useFakeTimers();
  render(<Host />);
  const button = screen.getByRole('button', { name: /^Increase/ });
  const input = screen.getByRole('spinbutton', { name: 'Count' });
  const touch = { pointerType: 'touch', pointerId: 1, button: 0, buttons: 1, isPrimary: true };
  fireEvent.pointerDown(button, touch);
  expect(input).toHaveValue('0');
  fireEvent.pointerCancel(button, touch);
  act(() => { vi.advanceTimersByTime(REPEAT_DELAY_MS); });
  expect(input).toHaveValue('0');

  fireEvent.pointerDown(button, touch);
  fireEvent.pointerUp(button, { ...touch, buttons: 0 });
  expect(input).toHaveValue('1');

  fireEvent.pointerDown(button, touch);
  act(() => { vi.advanceTimersByTime(REPEAT_DELAY_MS); });
  expect(input).toHaveValue('2');
  act(() => { vi.advanceTimersByTime(REPEAT_EVERY_MS); });
  expect(input).toHaveValue('3');
});

it('never repeats a held touch under an endless delay, and still steps on its tap', () => {
  vi.useFakeTimers();
  render(
    <KitSettingsProvider value={{ numberField: { repeatDelayMs: Infinity } }}><Host /></KitSettingsProvider>,
  );
  const button = screen.getByRole('button', { name: /^Increase/ });
  const input = screen.getByRole('spinbutton', { name: 'Count' });
  const touch = { pointerType: 'touch', pointerId: 1, button: 0, buttons: 1, isPrimary: true };
  fireEvent.pointerDown(button, touch);
  act(() => { vi.advanceTimersByTime(REPEAT_DELAY_MS + REPEAT_EVERY_MS); });
  expect(input).toHaveValue('0');
  fireEvent.pointerUp(button, { ...touch, buttons: 0 });
  expect(input).toHaveValue('1');
});

it('ends a repeat when the enclosing fieldset becomes disabled', () => {
  vi.useFakeTimers();
  const { rerender } = render(<fieldset><Host /></fieldset>);
  fireEvent.pointerDown(screen.getByRole('button', { name: /^Increase/ }));
  rerender(<fieldset disabled><Host /></fieldset>);
  act(() => { vi.advanceTimersByTime(REPEAT_DELAY_MS + REPEAT_EVERY_MS); });
  expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveValue('1');
});
