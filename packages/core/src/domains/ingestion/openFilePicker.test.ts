import { describe, it, expect, vi } from 'vitest';
import { openFilePicker } from './openFilePicker';

describe('openFilePicker', () => {
  it.each(['change', 'cancel', 'focus'])('settles on %s after detachment', async (event) => {
    vi.useFakeTimers();
    try {
      const pending = openFilePicker();
      const input = document.querySelector('input[type=file]')!;
      const settled = vi.fn();
      void pending.then(settled);
      input.remove();
      (event === 'focus' ? window : input).dispatchEvent(new Event(event));
      await vi.runAllTimersAsync();
      expect(settled).toHaveBeenCalledWith([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cleans up and rejects when the browser blocks the picker', async () => {
    const error = new DOMException('A user gesture is required', 'NotAllowedError');
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'showPicker');
    Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
      configurable: true,
      value() { throw error; },
    });
    try {
      const rejected = vi.fn();
      void openFilePicker().catch(rejected);
      await Promise.resolve();
      expect(rejected).toHaveBeenCalledWith(error);
      expect(document.querySelector('input[type=file]')).toBeNull();
    } finally {
      if (descriptor) Object.defineProperty(HTMLInputElement.prototype, 'showPicker', descriptor);
      else Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker');
    }
  });

  it('resolves the chosen files and removes its input', async () => {
    const p = openFilePicker({ accept: 'image/*', multiple: true });
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.accept).toBe('image/*');
    expect(input.multiple).toBe(true);
    const f = new File(['x'], 'a.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [f] });
    input.dispatchEvent(new Event('change'));
    await expect(p).resolves.toEqual([f]);
    expect(document.querySelector('input[type=file]')).toBeNull();
  });

  it('resolves [] on cancel', async () => {
    const p = openFilePicker();
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    input.dispatchEvent(new Event('cancel'));
    await expect(p).resolves.toEqual([]);
    expect(document.querySelector('input[type=file]')).toBeNull();
  });

  it('resolves [] and removes its input when the page takes focus back with no change or cancel', async () => {
    vi.useFakeTimers();
    try {
      const p = openFilePicker();
      window.dispatchEvent(new Event('focus'));
      vi.advanceTimersByTime(1000);
      await expect(p).resolves.toEqual([]);
      expect(document.querySelector('input[type=file]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes a change that trails the page taking focus back', async () => {
    vi.useFakeTimers();
    try {
      const p = openFilePicker();
      const input = document.querySelector('input[type=file]') as HTMLInputElement;
      window.dispatchEvent(new Event('focus'));
      const f = new File(['x'], 'a.png', { type: 'image/png' });
      Object.defineProperty(input, 'files', { value: [f] });
      input.dispatchEvent(new Event('change'));
      vi.advanceTimersByTime(1000);
      await expect(p).resolves.toEqual([f]);
    } finally {
      vi.useRealTimers();
    }
  });
});
