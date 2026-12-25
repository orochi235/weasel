import { createSampler } from '@weasel-js/loupe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { labWorldToScreen } from '../canvas/canvasCoords';
import type { CanvasLayerDescriptor } from '../canvas/useLayerScheduler';
import { DEFAULT_FRAME, resolveFrame } from '../canvas/worldSpec';
import { drawCanvasLens, lensCamera, lensSourceRect, stackSources } from './canvasLens';

const outer = { zoom: 2, pan: { x: 30, y: -10 } };

describe('lensCamera', () => {
  it('multiplies the stack zoom by the factor', () => {
    expect(lensCamera({ x: 50, y: 50 }, outer, DEFAULT_FRAME, 6, 200).view.zoom).toBe(12);
  });

  it('puts the aimed world point at the middle of the lens', () => {
    const aim = { x: 137, y: 61 };
    const lens = lensCamera(aim, outer, DEFAULT_FRAME, 6, 200);
    // The world point the stack shows at `aim`, projected through the lens.
    const world = {
      x: (aim.x - outer.pan.x) / outer.zoom,
      y: (aim.y - outer.pan.y) / outer.zoom,
    };
    const p = labWorldToScreen(world, lens.view, lens.frame);
    expect(p.x).toBeCloseTo(100, 8);
    expect(p.y).toBeCloseTo(100, 8);
  });

  it('resolves the world spec against the lens, not the stack', () => {
    const spec = { origin: { x: 0.5, y: 0.5 }, yAxis: 'up' as const };
    const stackFrame = resolveFrame(spec, { width: 800, height: 600 });
    const lens = lensCamera({ x: 137, y: 61 }, outer, stackFrame, 6, 200, spec);
    expect(lens.frame.originPx).toEqual({ x: 100, y: 100 });
    expect(lens.frame.yDir).toBe(-1);
  });

  it('centres the same world point on a flipped, re-origined frame', () => {
    const spec = { origin: { x: 0.5, y: 0.5 }, yAxis: 'up' as const };
    const stackFrame = resolveFrame(spec, { width: 800, height: 600 });
    const aim = { x: 137, y: 61 };
    const lens = lensCamera(aim, outer, stackFrame, 6, 200, spec);
    const world = {
      x: (aim.x - stackFrame.originPx.x - outer.pan.x) / outer.zoom,
      y: (aim.y - stackFrame.originPx.y - outer.pan.y) / (outer.zoom * stackFrame.yDir),
    };
    const p = labWorldToScreen(world, lens.view, lens.frame);
    expect(p.x).toBeCloseTo(100, 8);
    expect(p.y).toBeCloseTo(100, 8);
  });
});

describe('lensSourceRect', () => {
  it('copies the diameter-over-factor CSS px around the aim', () => {
    expect(lensSourceRect({ x: 100, y: 50 }, 4, 200, 1)).toEqual({
      sx: 75,
      sy: 25,
      sw: 50,
      sh: 50,
    });
  });

  it('is measured in backing-store pixels', () => {
    expect(lensSourceRect({ x: 100, y: 50 }, 4, 200, 2)).toEqual({
      sx: 150,
      sy: 50,
      sw: 100,
      sh: 100,
    });
  });
});

type Rgba = [number, number, number, number];

/** A presented canvas holding one color. jsdom draws nothing, so the probe a
 *  canvas source reads through is a stand-in that returns the color of the
 *  canvas last drawn into it. */
function fakeCanvas(pixel: Rgba): HTMLCanvasElement {
  return { width: 200, height: 200, getContext: () => null, pixel } as unknown as HTMLCanvasElement;
}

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

describe('stackSources', () => {
  beforeEach(() => vi.stubGlobal('OffscreenCanvas', Probe));
  afterEach(() => vi.unstubAllGlobals());

  const layers = (ids: string[]): CanvasLayerDescriptor[] =>
    ids.map((id) => ({ id, visible: true, render: vi.fn() }));
  const size = { width: 100, height: 100 };
  const sampleAt = (
    stack: CanvasLayerDescriptor[],
    canvases: Map<string, HTMLCanvasElement>,
    x = 5,
    y = 5,
  ) => createSampler(stackSources(stack, canvases, size)).sample({ x, y });

  it('reports the topmost layer with something opaque there', () => {
    const canvases = new Map([
      ['under', fakeCanvas([0, 0, 255, 255])],
      ['over', fakeCanvas([255, 0, 0, 255])],
    ]);
    expect(sampleAt(layers(['under', 'over']), canvases)).toBe('#ff0000');
  });

  it('composites a translucent layer onto the one below', () => {
    const canvases = new Map([
      ['under', fakeCanvas([0, 0, 255, 255])],
      ['over', fakeCanvas([255, 0, 0, 128])],
    ]);
    expect(sampleAt(layers(['under', 'over']), canvases)).toBe('#80007f');
  });

  it('skips a hidden layer even when it has pixels', () => {
    const stack = layers(['under', 'over']);
    stack[1].visible = false;
    const canvases = new Map([
      ['under', fakeCanvas([0, 0, 255, 255])],
      ['over', fakeCanvas([255, 0, 0, 255])],
    ]);
    expect(sampleAt(stack, canvases)).toBe('#0000ff');
  });

  it('says nothing rather than black when every layer is transparent, or off the backing store', () => {
    expect(sampleAt(layers(['only']), new Map([['only', fakeCanvas([0, 0, 0, 0])]]))).toBeNull();
    expect(
      sampleAt(layers(['only']), new Map([['only', fakeCanvas([255, 0, 0, 255])]]), 400),
    ).toBeNull();
  });
});

function recordingContext(): CanvasRenderingContext2D & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  const ctx = {
    calls,
    canvas: { width: 0, height: 0 },
    imageSmoothingEnabled: true,
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
    setTransform: (...a: unknown[]) => calls.push(['setTransform', ...a]),
    clearRect: (...a: unknown[]) => calls.push(['clearRect', ...a]),
    beginPath: () => calls.push(['beginPath']),
    drawImage: (...a: unknown[]) => calls.push(['drawImage', ...a]),
  };
  return ctx as unknown as CanvasRenderingContext2D & { calls: unknown[][] };
}

describe('drawCanvasLens', () => {
  const base = {
    aim: { x: 100, y: 50 },
    factor: 4,
    diameter: 200,
    dpr: 1,
    outer,
    layers: [] as CanvasLayerDescriptor[],
    canvases: new Map<string, HTMLCanvasElement>(),
  };

  it('re-runs each visible layer at the lens camera in vector mode', () => {
    const under = vi.fn();
    const over = vi.fn();
    const hidden = vi.fn();
    const layers: CanvasLayerDescriptor[] = [
      { id: 'under', visible: true, render: under },
      { id: 'hidden', visible: false, render: hidden },
      { id: 'over', visible: true, render: over },
    ];
    const ctx = recordingContext();
    drawCanvasLens(ctx, { ...base, mode: 'vector', layers });

    expect(hidden).not.toHaveBeenCalled();
    const expected = lensCamera(base.aim, outer, DEFAULT_FRAME, 4, 200);
    for (const fn of [under, over]) {
      expect(fn).toHaveBeenCalledWith(ctx, expected.view, expected.frame);
    }
    // Bottom layer first, so the stack composites the way the trial shows it.
    expect(under.mock.invocationCallOrder[0]).toBeLessThan(over.mock.invocationCallOrder[0]);
  });

  it('draws each layer on a surface of its own in vector mode, so one erasing leaves those beneath', () => {
    const scratch = recordingContext() as CanvasRenderingContext2D & { calls: unknown[][] };
    const scratchCanvas = document.createElement('canvas');
    Object.assign(scratch, { canvas: scratchCanvas });
    const spy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(scratch as never);
    const lensCanvas = document.createElement('canvas');
    lensCanvas.width = 400;
    lensCanvas.height = 400;
    const ctx = Object.assign(recordingContext(), { canvas: lensCanvas });
    const under = vi.fn();
    const eraser = vi.fn();
    drawCanvasLens(ctx, {
      ...base,
      dpr: 2,
      mode: 'vector',
      layers: [
        { id: 'under', visible: true, render: under },
        { id: 'eraser', visible: true, render: eraser },
      ],
    });
    spy.mockRestore();
    expect(under.mock.calls[0][0]).toBe(scratch);
    expect(eraser.mock.calls[0][0]).toBe(scratch);
    expect(scratchCanvas.width).toBe(400);
    // Cleared before each layer, then laid onto the lens bottom first.
    expect(scratch.calls.filter((c) => c[0] === 'clearRect')).toEqual([
      ['clearRect', 0, 0, 400, 400],
      ['clearRect', 0, 0, 400, 400],
    ]);
    // Laid on backing pixel for backing pixel, under no transform.
    const laid = ctx.calls.flatMap((c, i) => (c[0] === 'drawImage' ? [[ctx.calls[i - 1], c]] : []));
    expect(laid).toEqual([
      [
        ['setTransform', 1, 0, 0, 1, 0, 0],
        ['drawImage', scratchCanvas, 0, 0],
      ],
      [
        ['setTransform', 1, 0, 0, 1, 0, 0],
        ['drawImage', scratchCanvas, 0, 0],
      ],
    ]);
  });

  it('draws the healthy layers above one that throws, logging it once, and restores both contexts', () => {
    const scratch = Object.assign(recordingContext(), { canvas: document.createElement('canvas') });
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(scratch);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ctx = Object.assign(recordingContext(), { canvas: document.createElement('canvas') });
    const ink: CanvasLayerDescriptor = {
      id: 'ink',
      visible: true,
      render: () => {
        throw new Error('layer failed');
      },
    };
    const over = vi.fn();
    const layers = [ink, { id: 'over', visible: true, render: over }];
    try {
      drawCanvasLens(ctx, { ...base, mode: 'vector', layers });
      drawCanvasLens(ctx, { ...base, mode: 'vector', layers });
      expect(over).toHaveBeenCalledTimes(2);
      expect(ctx.calls.filter((c) => c[0] === 'drawImage')).toHaveLength(2);
      expect(logged).toHaveBeenCalledTimes(1);
      expect(scratch.calls.at(-1)).toEqual(['restore']);
      expect(ctx.calls.at(-1)).toEqual(['restore']);
    } finally {
      spy.mockRestore();
      logged.mockRestore();
    }
  });

  it('starts each vector layer from a fresh path, on the scratch and straight onto the lens', () => {
    for (const withScratch of [true, false]) {
      const scratch = Object.assign(recordingContext(), {
        canvas: document.createElement('canvas'),
      });
      const spy = vi
        .spyOn(HTMLCanvasElement.prototype, 'getContext')
        .mockReturnValue(withScratch ? scratch : null);
      const ctx = Object.assign(recordingContext(), { canvas: document.createElement('canvas') });
      const into = withScratch ? scratch : ctx;
      const layer = (id: string): CanvasLayerDescriptor => ({
        id,
        visible: true,
        render: () => into.calls.push(['render', id]),
      });
      try {
        drawCanvasLens(ctx, { ...base, mode: 'vector', layers: [layer('a'), layer('b')] });
      } finally {
        spy.mockRestore();
      }
      const order = into.calls.filter((c) => c[0] === 'beginPath' || c[0] === 'render');
      expect(order).toEqual([['beginPath'], ['render', 'a'], ['beginPath'], ['render', 'b']]);
    }
  });

  it('enlarges the presented pixels with smoothing off in pixel mode', () => {
    const canvases = new Map([['only', fakeCanvas([0, 0, 0, 255])]]);
    const layers: CanvasLayerDescriptor[] = [{ id: 'only', visible: true, render: vi.fn() }];
    const ctx = recordingContext();
    drawCanvasLens(ctx, { ...base, mode: 'pixel', layers, canvases });

    expect(ctx.imageSmoothingEnabled).toBe(false);
    const draw = ctx.calls.find((c) => c[0] === 'drawImage');
    expect(draw?.slice(2)).toEqual([75, 25, 50, 50, 0, 0, 200, 200]);
  });

  it('copies from the stack at its own density when the lens draws at another', () => {
    const canvases = new Map([['only', fakeCanvas([0, 0, 0, 255])]]);
    const layers: CanvasLayerDescriptor[] = [{ id: 'only', visible: true, render: vi.fn() }];
    const ctx = recordingContext();
    drawCanvasLens(ctx, { ...base, dpr: 1, sourceDpr: 2, mode: 'pixel', layers, canvases });
    const draw = ctx.calls.find((c) => c[0] === 'drawImage');
    expect(draw?.slice(2)).toEqual([150, 50, 100, 100, 0, 0, 200, 200]);
  });

  it('copies at each canvas’s own backing scale over the stack’s size, when given it', () => {
    // 101 CSS px at DPR 1.25 is backed by 126 px, not 126.25.
    const canvas = {
      width: 126,
      height: 126,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;
    const layers: CanvasLayerDescriptor[] = [{ id: 'only', visible: true, render: vi.fn() }];
    const ctx = recordingContext();
    drawCanvasLens(ctx, {
      ...base,
      aim: { x: 100.05, y: 50 },
      sourceDpr: 1.25,
      sourceSize: { width: 101, height: 101 },
      mode: 'pixel',
      layers,
      canvases: new Map([['only', canvas]]),
    });
    const draw = ctx.calls.find((c) => c[0] === 'drawImage') as number[] | undefined;
    // Each of its px is drawn 4 / (126 / 101) CSS px wide.
    const [sw, dw] = [draw?.[4] ?? 0, draw?.[8] ?? 0];
    expect(dw / sw).toBeCloseTo((4 * 101) / 126, 9);
  });

  it('does not re-run a layer draw in pixel mode', () => {
    const render = vi.fn();
    const canvases = new Map([['only', fakeCanvas([0, 0, 0, 255])]]);
    drawCanvasLens(recordingContext(), {
      ...base,
      mode: 'pixel',
      layers: [{ id: 'only', visible: true, render }],
      canvases,
    });
    expect(render).not.toHaveBeenCalled();
  });

  it('skips a backing store with no pixels rather than throwing', () => {
    const empty = { width: 0, height: 0, getContext: () => null } as unknown as HTMLCanvasElement;
    const ctx = recordingContext();
    drawCanvasLens(ctx, {
      ...base,
      mode: 'pixel',
      layers: [{ id: 'only', visible: true, render: vi.fn() }],
      canvases: new Map([['only', empty]]),
    });
    expect(ctx.calls.some((c) => c[0] === 'drawImage')).toBe(false);
  });
});
