import { afterEach, expect, it, vi } from 'vitest';
import type { CaptureResult } from '../types';
import { copyCapture } from './saveCapture';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('reports a failed capture alone when the browser refuses the write before reading it', async () => {
  vi.stubGlobal('ClipboardItem', class {});
  vi.stubGlobal('navigator', { clipboard: { write: () => Promise.reject(new Error('denied')) } });
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  try {
    const pending = Promise.reject(new Error('the base failed to load')) as Promise<CaptureResult>;
    await expect(copyCapture(pending, 'png')).rejects.toThrow('the base failed to load');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
  }
});
