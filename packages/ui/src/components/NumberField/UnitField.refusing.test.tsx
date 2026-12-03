import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitSettingsProvider } from '@weasel-js/react';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { UnitField } from './UnitField';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function field(props: { disabled?: boolean; readOnly?: boolean }, calls: { onChange: () => void; onInput: () => void; onCancel: () => void }) {
  return (
    <KitSettingsProvider value={{ typing: { settleWhenIdle: true } }}>
      <UnitField value={12} aria-label="Width" {...calls} {...props} />
    </KitSettingsProvider>
  );
}

it.each([{ disabled: true }, { readOnly: true }])('drops a draft once the field refuses input (%o)', (refusing) => {
  vi.useFakeTimers();
  const calls = { onChange: vi.fn(), onInput: vi.fn(), onCancel: vi.fn() };
  const { rerender } = render(field({}, calls));
  const input = screen.getByRole('spinbutton', { name: 'Width' });
  input.focus();
  fireEvent.change(input, { target: { value: '40' } });
  rerender(field(refusing, calls));
  act(() => { vi.advanceTimersByTime(IDLE_SETTLE_MS * 2); });
  fireEvent.blur(input);
  expect(calls.onChange).not.toHaveBeenCalled();
  expect(calls.onInput.mock.calls).toEqual([[40], [12]]);
  expect(calls.onCancel).toHaveBeenCalledOnce();
});
