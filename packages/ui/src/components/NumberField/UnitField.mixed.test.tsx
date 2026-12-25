import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { UnitField, type UnitFieldProps } from './UnitField';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** One selection's callbacks, so a test can tell which selection heard what. */
const selection = () => ({ onChange: vi.fn(), onInput: vi.fn(), onCancel: vi.fn() });

function field(props: Partial<UnitFieldProps> & ReturnType<typeof selection>) {
  return <UnitField aria-label="Width" value={20} settleWhenIdle={false} {...props} />;
}

const input = () => screen.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement;

// A selection changing under a draft, as a shortcut changing it while the field keeps focus.
describe('UnitField turning mixed under typing', () => {
  it.each([
    ['a readable preview', '12'],
    ['text it cannot read', 'x'],
  ])('drops a draft begun for one value, with %s, and commits nothing to the new selection', (_, text) => {
    const first = selection();
    const next = selection();
    const { rerender } = render(field(first));
    input().focus();
    fireEvent.change(input(), { target: { value: text } });
    rerender(field({ ...next, mixed: true, value: 3 }));
    expect(input().value).toBe('');
    expect(input()).toHaveAttribute('placeholder', 'Mixed');
    fireEvent.blur(input());
    expect(next.onChange).not.toHaveBeenCalled();
    expect(next.onInput).not.toHaveBeenCalled();
    expect(first.onChange).not.toHaveBeenCalled();
    if (text === '12') {
      // The edit ends where it began: the selection it previewed on gets its starting value back.
      expect(first.onInput.mock.calls).toEqual([[12], [20]]);
    }
  });

  it('leaves no pending pause to commit the dropped draft', () => {
    vi.useFakeTimers();
    const first = selection();
    const next = selection();
    const { rerender } = render(field({ ...first, settleWhenIdle: true }));
    input().focus();
    fireEvent.change(input(), { target: { value: '12' } });
    rerender(field({ ...next, settleWhenIdle: true, mixed: true, value: 3 }));
    act(() => { vi.advanceTimersByTime(IDLE_SETTLE_MS * 2); });
    expect(first.onChange).not.toHaveBeenCalled();
    expect(next.onChange).not.toHaveBeenCalled();
    expect(input().value).toBe('');
  });

  it('keeps typing begun mixed, whose own preview cleared mixed, when mixed comes back', () => {
    const cb = selection();
    const { rerender } = render(field({ ...cb, mixed: true }));
    input().focus();
    fireEvent.change(input(), { target: { value: '12' } });
    rerender(field({ ...cb, value: 12 }));
    rerender(field({ ...cb, mixed: true, value: 12 }));
    expect(input().value).toBe('12');
    fireEvent.blur(input());
    expect(cb.onChange).toHaveBeenCalledWith(12);
  });

  it('takes typing begun after it turned mixed', () => {
    const first = selection();
    const next = selection();
    const { rerender } = render(field(first));
    input().focus();
    fireEvent.change(input(), { target: { value: '12' } });
    rerender(field({ ...next, mixed: true, value: 3 }));
    fireEvent.change(input(), { target: { value: '7' } });
    expect(input().value).toBe('7');
    fireEvent.blur(input());
    expect(next.onChange).toHaveBeenCalledWith(7);
    expect(first.onChange).not.toHaveBeenCalled();
  });
});
