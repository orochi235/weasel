import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const exportPage = vi.hoisted(() => vi.fn());
vi.mock('../ditherDemoExport', async (actual) => ({ ...(await actual<object>()), exportPage }));

const { DitherDemo } = await import('../DitherDemo');

afterEach(cleanup);

describe('DitherDemo export pane', () => {
  it('clears the last export and its size when the next one fails, so neither the caption nor the pane shows a stale picture', async () => {
    exportPage.mockResolvedValue({ width: 4, height: 2, data: new Uint8ClampedArray(4 * 2 * 4) });
    const { getByRole, getByLabelText } = render(<DitherDemo />);
    await act(async () => {});
    const out = getByLabelText('Exported page') as HTMLCanvasElement;
    expect([out.width, out.height]).toEqual([4, 2]);
    expect(out.style.getPropertyValue('--print-w')).not.toBe('');

    exportPage.mockRejectedValue(new Error('no'));
    await act(async () => { fireEvent.click(getByRole('radio', { name: 'Atkinson' })); });
    expect([out.width, out.height]).toEqual([0, 0]);
    expect([out.style.getPropertyValue('--print-w'), out.style.getPropertyValue('--print-h')]).toEqual(['', '']);
  });

  it('resizes the export to one pixel per device pixel when the pixel ratio changes', async () => {
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    }));
    vi.stubGlobal('devicePixelRatio', 1);
    try {
      exportPage.mockResolvedValue({ width: 4, height: 2, data: new Uint8ClampedArray(4 * 2 * 4) });
      const { getByLabelText } = render(<DitherDemo />);
      await act(async () => {});
      const out = getByLabelText('Exported page') as HTMLCanvasElement;
      expect(out.style.getPropertyValue('--print-w')).toBe('4px');

      vi.stubGlobal('devicePixelRatio', 2);
      await act(async () => { for (const cb of [...listeners]) cb(); });
      expect([out.style.getPropertyValue('--print-w'), out.style.getPropertyValue('--print-h')]).toEqual(['2px', '1px']);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
