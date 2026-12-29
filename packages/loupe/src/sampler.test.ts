import { describe, expect, it, vi } from 'vitest';
import type { CanvasSource } from './canvasSource';
import { canvasPixelSource, compositeOver, createSampler, type PixelSource } from './sampler';

const solid = (rgba: number[] | null, premultiplied = false): PixelSource => ({
  pixel: () => rgba,
  premultiplied,
});

describe('compositeOver', () => {
  it('takes an opaque top layer as it is', () => {
    expect(compositeOver([[255, 0, 0, 255], [0, 0, 255, 255]])).toEqual([255, 0, 0, 255]);
  });

  it('composites a translucent layer over a translucent one, to what a viewer sees', () => {
    // Half red over half blue: red covers half, blue half of what is left.
    expect(compositeOver([[255, 0, 0, 128], [0, 0, 255, 128]])).toEqual([170, 0, 85, 192]);
  });

  it('is null where every layer is transparent, and skips empty layers', () => {
    expect(compositeOver([[9, 9, 9, 0], null])).toBeNull();
    expect(compositeOver([null, [1, 2, 3, 255]])).toEqual([1, 2, 3, 255]);
  });

  it('reads premultiplied bytes as such', () => {
    expect(compositeOver([[96, 0, 0, 128]], [true])).toEqual([191, 0, 0, 128]);
  });
});

describe('createSampler', () => {
  it('reads the stack top-down and stops at the first opaque layer', () => {
    const under = vi.fn(() => [0, 0, 255, 255]);
    const sampler = createSampler([{ pixel: under }, solid([0, 255, 0, 255])]);
    expect(sampler.sample({ x: 0, y: 0 })).toBe('#00ff00');
    expect(under).not.toHaveBeenCalled();
  });

  it('composites translucent layers, listed bottom first', () => {
    const sampler = createSampler([solid([0, 0, 255, 128]), solid([255, 0, 0, 128])]);
    expect(sampler.rgba({ x: 0, y: 0 })).toEqual([170, 0, 85, 192]);
  });

  it('answers null where nothing is drawn', () => {
    expect(createSampler([solid(null), solid([5, 5, 5, 0])]).sample({ x: 0, y: 0 })).toBeNull();
    expect(createSampler([]).sample({ x: 0, y: 0 })).toBeNull();
  });

  it('answers with a promise once a source does, and keeps compositing beneath it', async () => {
    const asyncTop: PixelSource = { pixel: () => Promise.resolve([255, 0, 0, 128]) };
    const sampler = createSampler([solid([0, 0, 255, 128]), asyncTop]);
    const got = sampler.sample({ x: 0, y: 0 });
    expect(got).toBeInstanceOf(Promise);
    await expect(got).resolves.toBe('#aa0055');
  });

  it('reads a stack given as a thunk fresh on every sample', () => {
    let stack = [solid([1, 1, 1, 255])];
    const sampler = createSampler(() => stack);
    expect(sampler.sample({ x: 0, y: 0 })).toBe('#010101');
    stack = [solid([2, 2, 2, 255])];
    expect(sampler.sample({ x: 0, y: 0 })).toBe('#020202');
  });
});

describe('a stack edited while a read is pending', () => {
  it.each(['a list', 'a function'])('finishes the read over the layers it started with (%s)', async (form) => {
    let answer = (_px: number[]) => {};
    const top: PixelSource = { pixel: () => new Promise((resolve) => { answer = resolve; }) };
    const read = async (edit: (stack: PixelSource[]) => void) => {
      const stack = [solid([0, 0, 255, 255]), top];
      const got = createSampler(form === 'a list' ? stack : () => stack).sample({ x: 0, y: 0 });
      edit(stack);
      answer([255, 0, 0, 128]);
      return got;
    };
    expect(await read((stack) => { stack[0] = solid([0, 255, 0, 255]); })).toBe('#80007f');
    expect(await read((stack) => { stack.unshift(solid([0, 255, 0, 255])); })).toBe('#80007f');
    expect(await read((stack) => { stack.length = 0; })).toBe('#80007f');
  });
});

describe('a stack covered to within a byte of opaque', () => {
  const white = [255, 255, 255, 255];
  const [reddish, black] = [[12, 0, 0, 244], [0, 0, 0, 244]];

  it('still composites the layer beneath, read now or later', async () => {
    const want = compositeOver([black, reddish, white]);
    expect(want).toEqual([1, 0, 0, 255]);
    expect(createSampler([white, reddish, black].map((px) => solid(px))).rgba({ x: 0, y: 0 })).toEqual(want);
    const later = [white, reddish, black].map((px): PixelSource => ({ pixel: () => Promise.resolve(px) }));
    await expect(createSampler(later).rgba({ x: 0, y: 0 })).resolves.toEqual(want);
  });
});

describe('canvasPixelSource', () => {
  it('maps a surface point through the box to the backing store, per axis', () => {
    const pixel = vi.fn(() => Uint8ClampedArray.from([1, 2, 3, 255]));
    const canvas = { width: 200, height: 150 };
    const source = { canvas, frame: () => canvas, pixel } as unknown as CanvasSource;
    const layer = canvasPixelSource(source, () => ({ x: 10, y: 20, width: 100, height: 50 }));
    layer.pixel({ x: 60, y: 45 });
    expect(pixel).toHaveBeenCalledWith({ x: 100, y: 75 });
  });

  it('scales to the frame it reads, not to a canvas resized since that frame was captured', () => {
    const pixel = vi.fn(() => Uint8ClampedArray.from([1, 2, 3, 255]));
    const source = { canvas: { width: 400, height: 300 }, frame: () => ({ width: 200, height: 150 }), pixel } as unknown as CanvasSource;
    canvasPixelSource(source, () => ({ x: 10, y: 20, width: 100, height: 50 })).pixel({ x: 60, y: 45 });
    expect(pixel).toHaveBeenCalledWith({ x: 100, y: 75 });
  });

  it.each([
    ['an image', { naturalWidth: 200, naturalHeight: 150 }],
    ['a video', { videoWidth: 200, videoHeight: 150 }],
    ['a video frame', { displayWidth: 200, displayHeight: 150 }],
  ])('scales to the intrinsic size of %s, not to the size it is laid out at', (_, size) => {
    const pixel = vi.fn(() => Uint8ClampedArray.from([1, 2, 3, 255]));
    const source = { frame: () => ({ width: 50, height: 25, ...size }), pixel } as unknown as CanvasSource;
    canvasPixelSource(source, () => ({ x: 10, y: 20, width: 100, height: 50 })).pixel({ x: 60, y: 45 });
    expect(pixel).toHaveBeenCalledWith({ x: 100, y: 75 });
  });

  it('reads nothing from a frame with no size yet, as a video has before it loads', () => {
    const pixel = vi.fn();
    const source = { frame: () => ({ width: 50, height: 25, videoWidth: 0, videoHeight: 0 }), pixel } as unknown as CanvasSource;
    expect(canvasPixelSource(source, () => ({ x: 0, y: 0, width: 100, height: 50 })).pixel({ x: 1, y: 1 })).toBeNull();
    expect(pixel).not.toHaveBeenCalled();
  });

  it('reads nothing from a box with no width or height, so a layer below shows through', () => {
    const pixel = vi.fn(() => Uint8ClampedArray.from([1, 2, 3, 255]));
    const canvas = { width: 200, height: 150 };
    const source = { canvas, frame: () => canvas, pixel } as unknown as CanvasSource;
    expect(canvasPixelSource(source, () => ({ x: 0, y: 0, width: 0, height: 50 })).pixel({ x: 0, y: 1 })).toBeNull();
    expect(canvasPixelSource(source, () => ({ x: 0, y: 0, width: 50, height: 0 })).pixel({ x: 1, y: 0 })).toBeNull();
    expect(pixel).not.toHaveBeenCalled();
  });

  it('reads nothing while the source has no frame', () => {
    const pixel = vi.fn();
    const source = { canvas: { width: 1, height: 1 }, frame: () => null, pixel } as unknown as CanvasSource;
    expect(canvasPixelSource(source, () => ({ x: 0, y: 0, width: 1, height: 1 })).pixel({ x: 0, y: 0 })).toBeNull();
    expect(pixel).not.toHaveBeenCalled();
  });

  it('reads nothing while the box is unknown', () => {
    const pixel = vi.fn();
    const source = { canvas: { width: 1, height: 1 }, pixel } as unknown as CanvasSource;
    expect(canvasPixelSource(source, () => null).pixel({ x: 0, y: 0 })).toBeNull();
    expect(pixel).not.toHaveBeenCalled();
  });
});

it('reads every layer at the original point even when the caller moves it during a read', async () => {
  const bottom = vi.fn(() => [0, 0, 255, 255]);
  const sampler = createSampler([{ pixel: bottom }, { pixel: async () => [255, 0, 0, 128] }]);
  const at = { x: 10, y: 20 };
  const reading = sampler.rgba(at);
  at.x = 30;
  await reading;
  expect(bottom).toHaveBeenCalledWith({ x: 10, y: 20 });
});
