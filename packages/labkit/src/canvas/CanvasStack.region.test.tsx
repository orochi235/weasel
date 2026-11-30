import { render } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LensRegionsContext } from '../loupe/regions/lensRegionContext';
import { createLensRegions } from '../loupe/regions/lensRegions';
import { CanvasStack } from './CanvasStack';

beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => {} });
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ctx,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const stack = () => (
  <CanvasStack
    layers={[{ id: 'ink', visible: true, render: () => {} }]}
    view={{ zoom: 1, pan: { x: 0, y: 0 } }}
    onViewChange={() => {}}
  />
);

describe('<CanvasStack> as a lens region', () => {
  it('declares its element with a Live and a Pixels stack source inside a lab’s regions', () => {
    const regions = createLensRegions<unknown>();
    const { container, unmount } = render(
      <LensRegionsContext.Provider value={regions}>{stack()}</LensRegionsContext.Provider>,
    );
    const el = container.querySelector('.lk-canvas-stack');
    const region = regions.regionOf(el);
    expect(region?.element).toBe(el);
    expect(region?.sources.live).toMatchObject({ kind: 'live', produces: 'dom' });
    expect(region?.sources.pixels).toMatchObject({ kind: 'pixels', produces: 'pixels' });
    expect(region?.sources.live?.status()).toBe(true);
    unmount();
    expect(regions.all()).toHaveLength(0);
  });

  it('declares nothing for a stack outside them', () => {
    const regions = createLensRegions<unknown>();
    const { container } = render(
      <>
        <LensRegionsContext.Provider value={regions}>{stack()}</LensRegionsContext.Provider>
        <div className="lk-test-outside">{stack()}</div>
      </>,
    );
    expect(regions.all()).toHaveLength(1);
    expect(
      regions.regionOf(container.querySelector('.lk-test-outside .lk-canvas-stack')),
    ).toBeNull();
  });
});
