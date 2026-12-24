import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LensSource, LensSourceRequest, LensSources } from '../sources/lensSource';
import { LensChrome } from './LensChrome';
import { LensSlot } from './LensSlot';
import { createLensCells, LensCellsContext } from './lensCells';
import { LENS_DEFAULTS, type LensIds, type LensSettings } from './lensTypes';
import { GRID_NEEDS } from './pixelGrid';

vi.mock('./pixelGrid', async (load) => ({
  ...(await load<typeof import('./pixelGrid')>()),
  readBitmap: () => null,
}));

const IDS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;
const SIZE = { width: 160, height: 160 };

function source(kind: 'live' | 'pixels') {
  const capture = vi.fn(async (request: LensSourceRequest<string>) => ({
    bitmap: { width: request.dpr * 5, height: request.dpr * 5 } as ImageBitmap,
    box: { width: 5, height: 5 },
    at: { x: 2.5, y: 2.5 },
    dpr: request.dpr,
  }));
  const s: LensSource<string> = {
    kind,
    ...(kind === 'pixels' ? { produces: 'pixels', capture } : { produces: 'dom' }),
    label: () => kind,
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
  };
  return { s, capture };
}

function mount(
  patch: Partial<LensSettings<string>>,
  sources: LensSources<string>,
  reactStrictMode = false,
) {
  const props = {
    lens: IDS,
    settings: { ...LENS_DEFAULTS, ...patch },
    sources,
    reticle: { x: 10, y: 20 },
    size: SIZE,
    slotScale: { x: 1, y: 1 },
    describe: String,
  };
  render(
    <LensCellsContext.Provider value={createLensCells()}>
      <div data-testid="slot">
        <LensSlot {...props} />
      </div>
      <div data-testid="chrome">
        <LensChrome {...props} hostReadouts />
      </div>
    </LensCellsContext.Provider>,
    { reactStrictMode },
  );
}

const grids = () => screen.getByTestId('slot').querySelectorAll('canvas.lk-lens-grid');
const gridToggle = () => screen.getByRole('button', { name: /^Grid/ }).textContent;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

describe('the Pixel grid canvas', () => {
  it('mounts over a Pixels lens at 8× and asks the source for the capture the cell shows', async () => {
    const pixels = source('pixels');
    mount({ source: 'pixels', factor: 8, readouts: ['grid'] }, { pixels: pixels.s });
    await settle();
    expect(grids()).toHaveLength(1);
    expect(pixels.capture).toHaveBeenCalledTimes(1);
    expect(pixels.capture.mock.calls[0]?.[0]).toMatchObject({
      factor: 8,
      dpr: 1,
      conditions: null,
    });
  });

  it('takes its first capture at once under StrictMode, not after the rest a repeat waits', async () => {
    const pixels = source('pixels');
    mount({ source: 'pixels', factor: 8, readouts: ['grid'] }, { pixels: pixels.s }, true);
    await settle();
    expect(pixels.capture).toHaveBeenCalledTimes(1);
  });

  it('is not mounted until the lens has switched it on', () => {
    mount({ source: 'pixels', factor: 8, readouts: [] }, { pixels: source('pixels').s });
    expect(grids()).toHaveLength(0);
  });

  it('reports that a denser capture needs more magnification', async () => {
    mount(
      { source: 'pixels', factor: 12, dprs: [2], readouts: ['grid'] },
      { pixels: source('pixels').s },
    );
    await settle();
    expect(screen.getByTestId('chrome').textContent).toContain(GRID_NEEDS);
  });

  it('is not mounted over a Live lens, which has no pixels to draw between', () => {
    mount({ source: 'live', factor: 16, readouts: ['grid'] }, { live: source('live').s });
    expect(grids()).toHaveLength(0);
  });

  it('has its toggle say what it needs when it is on and cannot draw', () => {
    mount({ source: 'live', factor: 16, readouts: ['grid'] }, { live: source('live').s });
    expect(screen.getByTestId('chrome').textContent).toContain(GRID_NEEDS);
    expect(GRID_NEEDS).toBe('Grid needs Pixels at 8× per captured pixel (zoom ÷ DPR)');
  });

  it('keeps its plain label once it draws', async () => {
    mount({ source: 'pixels', factor: 8, readouts: ['grid'] }, { pixels: source('pixels').s });
    await settle();
    expect(screen.getByRole('button', { name: 'Grid' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Contrast' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(screen.getByTestId('chrome').textContent).not.toContain(GRID_NEEDS);
  });

  it('keeps its plain label while one DPR’s cell draws a grid and another cannot', async () => {
    mount(
      { source: 'pixels', factor: 8, dprs: [1, 2], readouts: ['grid'] },
      { pixels: source('pixels').s },
    );
    await settle();
    expect(grids()).toHaveLength(2);
    expect(screen.getByTestId('chrome').textContent).not.toContain(GRID_NEEDS);
  });

  it('says why a capture was refused, not that the lens needs more zoom', async () => {
    const pixels = source('pixels');
    pixels.capture.mockResolvedValue({ reason: 'too large to capture' } as never);
    mount({ source: 'pixels', factor: 16, readouts: ['grid'] }, { pixels: pixels.s });
    expect(gridToggle()).toBe('Grid');
    await settle();
    expect(gridToggle()).toBe('Grid: too large to capture');
  });

  it('says that Difference shows no grid, whatever the zoom', () => {
    mount(
      { source: 'pixels', factor: 16, compare: 'b', view: 'difference', readouts: ['grid'] },
      { pixels: source('pixels').s },
    );
    expect(gridToggle()).toBe('Grid does not show in Difference');
  });

  it('drops its grid, rather than rejecting unhandled, when the capture fails', async () => {
    const pixels = source('pixels');
    pixels.capture.mockRejectedValue(new Error('the context was lost'));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      mount({ source: 'pixels', factor: 8, readouts: ['grid'] }, { pixels: pixels.s });
      await settle();
      await settle();
      expect(pixels.capture).toHaveBeenCalledTimes(1);
      expect(unhandled).not.toHaveBeenCalled();
      expect(gridToggle()).toBe('Grid: the context was lost');
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});
