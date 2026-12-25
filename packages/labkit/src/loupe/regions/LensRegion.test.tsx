import { act, cleanup, render } from '@testing-library/react';
import type { View } from '@weasel-js/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraContext, type CameraContextValue } from '../../canvas/cameraScope';
import { CanvasStackContext, type CanvasStackContextValue } from '../../canvas/CanvasStackContext';
import type { LoupeRenderArgs } from '../lite/types';
import type { LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { LensRegion } from './LensRegion';
import { LensRegionsContext } from './lensRegionContext';
import { createLensRegions, type LensRegions } from './lensRegions';

const request: LensSourceRequest<unknown> = {
  lensId: 'a',
  reticle: { x: 0, y: 0 },
  factor: 4,
  size: { width: 40, height: 40 },
  slotScale: { x: 1, y: 1 },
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

  it('tells the Pixels source’s subscribers when a render hands it another canvas', () => {
    const regions = createLensRegions<unknown>();
    const a = document.createElement('canvas');
    const b = document.createElement('canvas');
    const shown = (canvas: HTMLCanvasElement) => (
      <LensRegionsContext.Provider value={regions}>
        <LensRegion source={canvas} />
      </LensRegionsContext.Provider>
    );
    const { container, rerender } = render(shown(a));
    const pixels = regionIn(regions, container)?.sources.pixels;
    const heard = vi.fn();
    const off = pixels?.subscribe(heard);
    rerender(shown(b));
    expect(heard).toHaveBeenCalledTimes(1);
    off?.();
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

  it('draws `render` again when the camera it falls back to pans under a still lens', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const tick = () =>
      act(() => {
        for (const cb of frames.splice(0)) cb(performance.now());
      });
    let at: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const camera = {
      view: { get: () => at, set: () => {} },
      frame: { originPx: { x: 0, y: 0 }, yDir: 1 },
      element: () => null,
    } as unknown as CameraContextValue;
    const seen: LoupeRenderArgs[] = [];
    const regions = createLensRegions<unknown>();
    const { container } = render(
      <CameraContext.Provider value={camera}>
        <LensRegionsContext.Provider value={regions}>
          <LensRegion
            render={(args) => {
              seen.push(args);
              return null;
            }}
          />
        </LensRegionsContext.Provider>
      </CameraContext.Provider>,
    );
    const slot = document.createElement('div');
    document.body.append(slot);
    act(() => {
      regionIn(regions, container)?.sources.live?.attach(slot, request);
    });
    tick();
    const before = seen.at(-1)?.view;
    at = { x: 50, y: 0, scale: { x: 1, y: 1 } };
    tick();
    expect(seen.at(-1)?.view).not.toEqual(before);
    slot.remove();
  });

  it("carries the stack's touch policy when empty, and leaves it off a region holding controls", () => {
    const stack = {
      view: { zoom: 1, pan: { x: 0, y: 0 } },
      frame: {},
      touch: 'none',
    } as unknown as CanvasStackContextValue;
    const { container } = render(
      <CanvasStackContext.Provider value={stack}>
        <LensRegion mode="pixel" />
        <LensRegion mode="pixel">
          <button type="button">x</button>
        </LensRegion>
      </CanvasStackContext.Provider>,
    );
    const [empty, holding] = container.querySelectorAll<HTMLElement>('.lk-lens-region');
    expect(empty?.dataset.lkTouch).toBe('none');
    expect(holding?.hasAttribute('data-lk-touch')).toBe(false);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
