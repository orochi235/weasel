import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { INITIAL_NODES, outputGrid, type DitherLayer, type DitherNodeData } from '../ditherDemoScene';

const exportPage = vi.hoisted(() => vi.fn());
vi.mock('../ditherDemoExport', async (actual) => ({ ...(await actual<object>()), exportPage }));

const { DitherDemo } = await import('../DitherDemo');

afterEach(() => {
  cleanup();
  exportPage.mockReset();
});

/** Past the export's settle delay, and the export's promise. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 150)); });
const IMAGE = { width: 4, height: 2, data: new Uint8ClampedArray(4 * 2 * 4) };

describe('DitherDemo export pane', () => {
  it('clears the last export and its size when the next one fails, so neither the caption nor the pane shows a stale picture', async () => {
    exportPage.mockResolvedValue({ width: 4, height: 2, data: new Uint8ClampedArray(4 * 2 * 4) });
    const { getByRole, getByLabelText } = render(<DitherDemo />);
    await settle();
    const out = getByLabelText('Exported page') as HTMLCanvasElement;
    expect([out.width, out.height]).toEqual([4, 2]);
    expect(out.style.getPropertyValue('--print-w')).not.toBe('');

    exportPage.mockRejectedValue(new Error('no'));
    await act(async () => { fireEvent.click(getByRole('radio', { name: 'Atkinson' })); });
    await settle();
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
      await settle();
      const out = getByLabelText('Exported page') as HTMLCanvasElement;
      expect(out.style.getPropertyValue('--print-w')).toBe('4px');

      vi.stubGlobal('devicePixelRatio', 2);
      await act(async () => { for (const cb of [...listeners]) cb(); });
      expect([out.style.getPropertyValue('--print-w'), out.style.getPropertyValue('--print-h')]).toEqual(['2px', '1px']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('exports once for a burst of threshold changes', async () => {
    exportPage.mockResolvedValue(IMAGE);
    const { container } = render(<DitherDemo />);
    await settle();
    exportPage.mockClear();
    const range = container.querySelector('input[type="range"]')!;
    await act(async () => {
      for (const value of ['90', '91', '92']) fireEvent.change(range, { target: { value } });
    });
    await settle();
    expect(exportPage).toHaveBeenCalledTimes(1);
    expect(exportPage.mock.calls[0]![1]).toMatchObject({ threshold: 92 });
  });

  it('aborts an export still running once the settings change', async () => {
    const signals: AbortSignal[] = [];
    exportPage.mockImplementation((_scene, _settings, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise(() => {});
    });
    const { getByRole } = render(<DitherDemo />);
    await settle();
    expect(signals).toHaveLength(1);
    await act(async () => { fireEvent.click(getByRole('radio', { name: 'Atkinson' })); });
    expect(signals[0]!.aborted).toBe(true);
  });
});

describe('exportPage', () => {
  it('rejects without rendering once its signal has aborted', async () => {
    const actual = await vi.importActual<typeof import('../ditherDemoExport')>('../ditherDemoExport');
    const scene = createScene<DitherNodeData, DitherLayer, RectPose>({ systemLayers: [{ id: 'art' }, { id: 'marks' }], initial: INITIAL_NODES });
    const run = new AbortController();
    run.abort();
    await expect(actual.exportPage(scene, { grid: outputGrid(180), method: 'bayer', threshold: 128, crisp: 'layer' }, run.signal))
      .rejects.toMatchObject({ name: 'AbortError' });
  });
});
