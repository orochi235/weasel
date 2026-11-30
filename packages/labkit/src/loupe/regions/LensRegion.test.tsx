import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { LensRegion } from './LensRegion';
import { LensRegionsContext } from './lensRegionContext';
import { createLensRegions, type LensRegions } from './lensRegions';

const request: LensSourceRequest<unknown> = {
  lensId: 'a',
  reticle: { x: 0, y: 0 },
  factor: 4,
  size: { width: 40, height: 40 },
  conditions: null,
  dpr: 1,
};

function regionIn(regions: LensRegions<unknown>, container: HTMLElement) {
  const el = container.querySelector('.lk-lens-region');
  return el ? regions.regionOf(el) : null;
}

describe('<LensRegion>', () => {
  it('declares a Live source drawing `render` again, portaled into a lens inside the lab’s tree', () => {
    const regions = createLensRegions<unknown>();
    const { container } = render(
      <LensRegionsContext.Provider value={regions}>
        <LensRegion render={({ factor }) => <b>{`at ${factor}×`}</b>}>
          <i>content</i>
        </LensRegion>
      </LensRegionsContext.Provider>,
    );
    const region = regionIn(regions, container);
    expect(region?.sources.live?.kind).toBe('live');
    expect(region?.sources.pixels).toBeUndefined();
    const slot = document.createElement('div');
    document.body.append(slot);
    let handle: LensSourceHandle<unknown> | undefined;
    act(() => {
      handle = region?.sources.live?.attach(slot, request);
    });
    expect(slot.textContent).toBe('at 4×');
    act(() => handle?.detach());
    expect(slot.textContent).toBe('');
    slot.remove();
  });

  it('declares a Pixels source for `source`, which a Live source beside it samples through', () => {
    const regions = createLensRegions<unknown>();
    const canvas = document.createElement('canvas');
    const { container } = render(
      <LensRegionsContext.Provider value={regions}>
        <LensRegion render={() => null} source={() => canvas} />
      </LensRegionsContext.Provider>,
    );
    const { live, pixels } = regionIn(regions, container)?.sources ?? {};
    expect(pixels?.kind).toBe('pixels');
    expect(pixels?.produces).toBe('pixels');
    expect(live?.sample).toBe(pixels?.sample);
  });

  it('declares a Live source for `sceneView`', () => {
    const regions = createLensRegions<unknown>();
    const { container } = render(
      <LensRegionsContext.Provider value={regions}>
        <LensRegion
          sceneView={{
            scene: {} as never,
            view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
            drawOne: () => [],
          }}
        />
      </LensRegionsContext.Provider>,
    );
    expect(regionIn(regions, container)?.sources.live?.produces).toBe('dom');
  });

  it('undeclares itself on unmount, and declares nothing outside a lab', () => {
    const regions = createLensRegions<unknown>();
    const { container, unmount } = render(
      <LensRegionsContext.Provider value={regions}>
        <LensRegion render={() => null} />
      </LensRegionsContext.Provider>,
    );
    expect(regionIn(regions, container)).not.toBeNull();
    unmount();
    expect(regions.all()).toHaveLength(0);
    const bare = render(<LensRegion render={() => null}>here</LensRegion>);
    expect(bare.container.textContent).toBe('here');
  });
});
