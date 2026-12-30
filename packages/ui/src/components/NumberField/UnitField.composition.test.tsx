import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// An input method's text is provisional until the composition ends: nothing reads it as typed.
function setup(before: string | null) {
  const onChange = vi.fn();
  const onInput = vi.fn();
  const onCancel = vi.fn();
  const settle = createRef<() => void>();
  const field = (shown: boolean) => (
    <div>
      {shown && <UnitField value={5} onChange={onChange} onInput={onInput} onCancel={onCancel} settleRef={settle} settleWhenIdle={false} steppers aria-label="Width" />}
    </div>
  );
  const { rerender } = render(field(true));
  const input = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width' });
  input.focus();
  if (before !== null) fireEvent.change(input, { target: { value: before } });
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: `${before ?? ''}12` } });
  return { onChange, onInput, onCancel, input, settle, remove: () => rerender(field(false)) };
}

const BEFORE: [string, string | null, number | null][] = [['with text typed before it', '7', 7], ['with none', null, null]];

describe('UnitField during a composition', () => {
  it.each(BEFORE)('takes no wheel step, %s', (_, before) => {
    const { onChange, input } = setup(before);
    const e = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
    act(() => { input.dispatchEvent(e); });
    expect(e.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(BEFORE)('takes no stepper click, %s', (_, before) => {
    const { onChange } = setup(before);
    fireEvent.click(screen.getByRole('button', { name: /^Increase/ }), { detail: 0 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(BEFORE)('takes no held stepper step, %s', (_, before) => {
    const { onChange } = setup(before);
    fireEvent.pointerDown(screen.getByRole('button', { name: /^Increase/ }), { pointerId: 1, button: 0, isPrimary: true });
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not start a repeat from a press made while composing', () => {
    const { onChange, input } = setup(null);
    fireEvent.pointerDown(screen.getByRole('button', { name: /^Increase/ }), { pointerId: 1, button: 0, isPrimary: true });
    fireEvent.compositionEnd(input);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(BEFORE)('settles the text from before it on removal, %s', (_, before, kept) => {
    const { onChange, onInput, onCancel, remove } = setup(before);
    remove();
    if (kept === null) {
      expect(onChange).not.toHaveBeenCalled();
      expect(onInput).not.toHaveBeenCalled();
      expect(onCancel).not.toHaveBeenCalled();
    } else {
      expect(onChange.mock.calls).toEqual([[kept]]);
    }
  });

  it.each(BEFORE)('settles the text from before it through settleRef, %s', (_, before, kept) => {
    const { onChange, settle, input } = setup(before);
    act(() => settle.current?.());
    expect(onChange.mock.calls).toEqual(kept === null ? [] : [[kept]]);
    // The caller here keeps 5, so the field shows it again either way.
    expect(input).toHaveValue('5');
  });

  it('previews finalized text only after composition ends', () => {
    const { onInput, input } = setup(null);
    expect(onInput).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    expect(onInput.mock.calls).toEqual([[12]]);
  });

  it('restores the pre-composition draft when composition is canceled', () => {
    const { onInput, onCancel, input } = setup(null);
    fireEvent.compositionEnd(input, { target: { value: '5' }, data: '' });
    expect(input).toHaveValue('5');
    expect(onInput).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('commits what the input method left once a real blur ends it', () => {
    const { onChange, input } = setup('7');
    fireEvent.blur(input);
    expect(onChange.mock.calls).toEqual([[712]]);
  });
});
