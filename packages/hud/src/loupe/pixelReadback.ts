import { canvasPaintsWith, createCanvasReader, regionOnCanvas } from '@weasel-js/core';
import { releaseImageSource, type DrawCommand } from '@weasel-js/core/renderer';
import { createSampler } from '@weasel-js/loupe';
import type { HudContentCtx } from '../widget';

type Point = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };

/** Where a read-back picture goes in the lens: `source`, the part of the bitmap the aimed-at crop holds, drawn over
 *  `at`, its share of the lens (0 to 1 each way). Only at the canvas's edge is it less than all of either. */
interface Placement { source: Rect; at: Rect }

/** The part of `got`, a device-px crop the readback clamped inside the canvas, that the `w` × `h` crop centered on
 *  device pixel `c` asked for, and its share of that crop: so the pixel at `c` lands in the middle of the lens. */
export function placementFor(got: Rect, c: Point, w: number, h: number): Placement {
  const x0 = c.x - Math.floor(w / 2), y0 = c.y - Math.floor(h / 2);
  const left = Math.max(x0, got.x), top = Math.max(y0, got.y);
  const right = Math.min(x0 + w, got.x + got.width), bottom = Math.min(y0 + h, got.y + got.height);
  const width = Math.max(0, right - left), height = Math.max(0, bottom - top);
  return {
    source: { x: left - got.x, y: top - got.y, width, height },
    at: { x: (left - x0) / w, y: (top - y0) / h, width: width / w, height: height / h },
  };
}

function bitmapOf(image: ImageData): Promise<ImageBitmap> {
  const bytes = new Uint8ClampedArray(image.data);
  for (let i = 0; i < bytes.length; i += 4) {
    const alpha = bytes[i + 3];
    if (alpha === 0 || alpha === 255) continue;
    const scale = 255 / alpha;
    bytes[i] *= scale;
    bytes[i + 1] *= scale;
    bytes[i + 2] *= scale;
  }
  return createImageBitmap(new ImageData(bytes, image.width, image.height));
}

/** What a pixel-mode lens reads off its canvas's framebuffer: the picture it magnifies, and the color at a point. */
export interface PixelReadback {
  /** The lens interior: `backdrop`, then the last picture read back over it. */
  draw(ctx: HudContentCtx, backdrop: DrawCommand): DrawCommand[];
  /** The framebuffer's RGBA at `at`, or `null` when it cannot answer. */
  pixel(at: Point): ArrayLike<number> | null;
  /** Refreshes the one-pixel cache on an asynchronous framebuffer. */
  readColor(at: Point, ready: () => void): boolean;
  /** A paint has landed: from now the framebuffer answers for this frame. */
  land(): void;
  /** Color at a fractional position in the last drawn picture. */
  pick(at: Point): string | null;
  /** Asks for the picture to be read again on a landed frame. */
  want(): void;
  /** Whether a landed frame should read the picture now: one is wanted and none is in flight. Clears the want. */
  due(): boolean;
  /** Reads the picture `width` × `height` CSS px around `aim`, shrunk by `factor`. */
  read(aim: Point, width: number, height: number, factor: number): void;
  dispose(): void;
}

/**
 * `surface` is the rect of `canvas` the lens's picture comes from, or undefined for the whole canvas.
 * `settled` hears each read finish, failed ones too: `later` says it was read back asynchronously, and the
 * color under the aim may have changed with it.
 */
export function createPixelReadback(
  canvas: HTMLCanvasElement, surface: () => Rect | undefined, settled: (later: boolean) => void,
): PixelReadback {
  const reader = createCanvasReader(canvas);
  let pixels: { image: ImageBitmap; place: Placement; data: ImageData } | null = null;
  let drawn: Pick<NonNullable<typeof pixels>, 'place' | 'data'> | null = null;
  const sample = createSampler([{ premultiplied: true, pixel: (p) => {
    if (!drawn) return null;
    const { at, source } = drawn.place;
    const x = (p.x - at.x) / at.width, y = (p.y - at.y) / at.height;
    if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return null;
    const col = source.x + Math.floor(x * source.width);
    const row = source.y + Math.floor(y * source.height);
    const i = (row * drawn.data.width + col) * 4;
    return drawn.data.data.subarray(i, i + 4);
  } }]);
  let pending = false;
  let wanted = false;
  let disposed = false;
  // Until a paint lands, the context on a shared canvas may not exist yet, and
  // opening it here would give every tenant one with no stencil buffer.
  let landed = false;

  const drop = () => {
    if (!pixels) return;
    releaseImageSource(pixels.image);
    pixels.image.close();
    pixels = null;
  };

  /** The device-px rect of the lens's region around `at`, or `null` when the framebuffer cannot answer. A
   *  view-backed lens knows its canvas, so over a detached pane it reads that pane's pixels without being told
   *  where the pane is. */
  const cropAt = (at: Point, width: number, height: number, factor: number) => {
    if (!landed) return null;
    const pane = surface();
    let dpr = 1, w = 1, h = 1;
    const region = regionOnCanvas(canvas, pane, at,
      (ratio) => {
        dpr = ratio;
        return (w = Math.max(1, Math.round(width * ratio / factor)));
      },
      (ratio) => (h = Math.max(1, Math.round(height * ratio / factor))),
    );
    if (!region) return null;
    const center = {
      x: Math.round((pane?.x ?? 0) * dpr) + Math.round(at.x * dpr),
      y: Math.round((pane?.y ?? 0) * dpr) + Math.round(at.y * dpr),
    };
    return { region, place: placementFor(region, center, w, h) };
  };

  return {
    draw(ctx, backdrop) {
      // The backdrop paints even with a bitmap in hand: a readback of a
      // transparent framebuffer is transparent, and before the first one
      // settles there is nothing at all, either of which leaves the lens a
      // hole onto the unmagnified canvas.
      drawn = pixels;
      const out: DrawCommand[] = [backdrop];
      if (pixels) {
        const { rect } = ctx, { source, at } = pixels.place;
        out.push({
          kind: 'image',
          image: pixels.image,
          x: rect.x + at.x * rect.width,
          y: rect.y + at.y * rect.height,
          width: at.width * rect.width,
          height: at.height * rect.height,
          source,
          sampling: 'nearest',
        });
      }
      return out;
    },
    pixel(at) {
      const crop = cropAt(at, 1, 1, 1);
      return crop?.place.source.width && crop.place.source.height ? reader.pixel(crop.region) : null;
    },
    readColor(at, ready) {
      if (canvasPaintsWith(canvas) !== 'webgpu') return false;
      const crop = cropAt(at, 1, 1, 1);
      if (!crop?.place.source.width || !crop.place.source.height) return false;
      const data = reader.region(crop.region);
      if (!(data instanceof Promise)) return false;
      const settle = () => { if (!disposed) ready(); };
      void data.then(settle, settle);
      return true;
    },
    pick(at) { return sample.sample(at) as string | null; },
    land() { landed = true; },
    want() { if (!disposed) wanted = true; },
    due() {
      // A refresh wanted while a bitmap is in flight is remembered rather than
      // dropped: the flag survives until a frame finds it settled, so the aim
      // the user ends a fast drag on is the one that gets read.
      if (!wanted || pending) return false;
      wanted = false;
      return true;
    },
    read(aim, width, height, factor) {
      if (disposed) return;
      const crop = cropAt(aim, width, height, factor);
      const data = crop?.place.source.width && crop.place.source.height ? reader.region(crop.region) : null;
      if (!crop || !data) { drop(); settled(false); return; }
      const { place } = crop;
      pending = true;
      // A region read back later also holds the color under the aim.
      const later = data instanceof Promise;
      const convert = (image: ImageData) => bitmapOf(image).then((bmp) => ({ bmp, image }));
      (later ? data.then(convert) : convert(data)).then(
        ({ bmp, image }) => {
          if (disposed) { bmp.close(); return; }
          drop();
          pixels = { image: bmp, place, data: image };
          pending = false;
          settled(later);
        },
        () => {
          pending = false;
          if (!disposed) { drop(); settled(false); }
        },
      );
    },
    dispose() {
      disposed = true;
      drawn = null;
      drop();
    },
  };
}
