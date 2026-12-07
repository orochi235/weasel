import { createSampler } from '@weasel-js/loupe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CanvasStackContextValue, CanvasStackSurface } from '../../canvas/CanvasStackContext';
import type { CanvasLayerDescriptor } from '../../canvas/useLayerScheduler';
import { DEFAULT_FRAME } from '../../canvas/worldSpec';
import { stackSources } from '../canvasLens';
import type { LensSource } from './lensSource';
import { createPixelSource } from './pixelSource';
import { sampleOf } from './sampling';
import { createStackSource } from './stackSource';

type Rgba = [number, number, number, number];

/** A presented canvas holding one color: jsdom draws nothing, so the probe a canvas source reads through is a
 *  stand-in that returns the color of the canvas last drawn into it. */
const fakeCanvas = (pixel: Rgba) =>
  ({ width: 200, height: 100, getContext: () => null, pixel }) as unknown as HTMLCanvasElement;

class Probe {
  last: Rgba = [0, 0, 0, 0];
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext() {
    return {
      globalCompositeOperation: 'source-over',
      drawImage: (from: { pixel: Rgba }) => {
        this.last = from.pixel;
      },
      getImageData: () => ({ data: Uint8ClampedArray.from(this.last) }),
    };
  }
}

beforeEach(() => vi.stubGlobal('OffscreenCanvas', Probe));
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function elementAt(left: number, top: number): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width: 200,
      height: 100,
      right: left + 200,
      bottom: top + 100,
      x: left,
      y: top,
    }) as DOMRect;
  document.body.append(el);
  return el;
}

describe('a stack source’s sample', () => {
  const layers: CanvasLayerDescriptor[] = [
    { id: 'under', visible: true, render: () => {} },
    { id: 'over', visible: true, render: () => {} },
  ];
  const canvases = new Map([
    ['under', fakeCanvas([0, 0, 255, 255])],
    ['over', fakeCanvas([255, 0, 0, 128])],
  ]);
  const size = { width: 200, height: 100, dpr: 1 };
  const surface: CanvasStackSurface = {
    element: { current: null },
    size,
    canvases: { current: canvases },
    layers,
  };
  const stack: CanvasStackContextValue = {
    view: { zoom: 1, pan: { x: 0, y: 0 } },
    frame: DEFAULT_FRAME,
    surface,
  };

  it('answers what a sampler over the stack’s layers answers at that point in the stack’s px', () => {
    const el = elementAt(100, 50);
    const at = { ...stack, surface: { ...surface, element: { current: el } } };
    const source = createStackSource<null>({ onFrame: () => {}, stack: () => at, mode: 'vector' });
    const direct = createSampler(() => stackSources(layers, canvases, size));
    expect(source.sample?.({ x: 110, y: 60 })).toBe(direct.sample({ x: 10, y: 10 }));
    expect(source.sample?.({ x: 110, y: 60 })).toBe('#80007f');
    // Client (10, 10) is (-90, -40) in the stack: off its backing store.
    expect(source.sample?.({ x: 10, y: 10 })).toBeNull();
  });

  it('tells its subscribers on every tick of a stack with timed layers, and never for a still one', () => {
    const ticks = vi.fn((_fn: () => void) => () => {});
    const timed = (t: boolean): CanvasStackContextValue => ({
      ...stack,
      surface: { ...surface, layers: [{ ...layers[0], timed: t }], ticks },
    });
    const fn = vi.fn();
    createStackSource<null>({
      onFrame: () => {},
      stack: () => timed(false),
      mode: 'vector',
    }).subscribe(fn);
    expect(ticks).not.toHaveBeenCalled();
    createStackSource<null>({
      onFrame: () => {},
      stack: () => timed(true),
      mode: 'vector',
    }).subscribe(fn);
    expect(ticks).toHaveBeenCalledTimes(1);
    ticks.mock.calls[0]?.[0]();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('says nothing with no stack', () => {
    const source = createStackSource<null>({
      onFrame: () => {},
      stack: () => null,
      mode: 'vector',
    });
    expect(source.sample?.({ x: 0, y: 0 })).toBeNull();
  });
});

describe('a pixel source’s sample', () => {
  it('reads the canvas at the point in its host’s px', () => {
    const host = elementAt(100, 50);
    const canvas = fakeCanvas([0, 255, 0, 255]);
    const source = createPixelSource<null>({
      source: () => canvas,
      host: () => host,
      onFrame: () => {},
    });
    expect(source.sample?.({ x: 110, y: 60 })).toBe('#00ff00');
    expect(source.sample?.({ x: 10, y: 10 })).toBeNull();
  });
});

describe('sampleOf', () => {
  it('answers null through a source with no sample, and with no source', () => {
    const bare = { kind: 'live', produces: 'dom' } as unknown as LensSource<null>;
    expect(sampleOf(bare)({ x: 0, y: 0 })).toBeNull();
    expect(sampleOf(null)({ x: 0, y: 0 })).toBeNull();
  });

  it('answers the source’s own sample', () => {
    const source = { sample: () => '#123456' } as unknown as LensSource<null>;
    expect(sampleOf(source)({ x: 0, y: 0 })).toBe('#123456');
  });
});
