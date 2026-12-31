/**
 * Reading a presented canvas back: the one readback a loupe, an eyedropper or
 * anything else showing the canvas's own pixels goes through.
 */
import { readWebGlRgba } from '@weasel-js/renderer';
import { clamp, type Rect } from '@weasel-js/geom';
import { contentBoxOf } from '@weasel-js/routing';
import { canvasPaintsWith } from '../backend/canvasBackend';
import { readCanvasPixels } from './readCanvasPixels';

/** `size` device pixels centered on `center`, inside `[start, start + extent)` and no longer than it. */
function spanAround(center: number, size: number, start: number, extent: number): { start: number; size: number } {
  const length = Math.min(size, Math.max(1, extent));
  return { start: clamp(center - Math.floor(length / 2), start, start + Math.max(0, extent - length)), size: length };
}

/**
 * The `rw × rh` device-pixel rect centered on the pixel holding `pointer`, top-left origin.
 * `pointer` is in CSS px relative to `target`, the rect of the buffer the
 * canvas paints into (device px), `density` is the device px in a CSS px along
 * each axis, and the rect is clamped inside `target`, cut down to its size
 * where it is larger.
 */
export function regionAround(
  target: Rect, pointer: { x: number; y: number }, density: { x: number; y: number }, rw: number, rh: number,
): Rect {
  const x = spanAround(target.x + Math.floor(pointer.x * density.x), rw, target.x, target.width);
  const y = spanAround(target.y + Math.floor(pointer.y * density.y), rh, target.y, target.height);
  return { x: x.start, y: y.start, width: x.size, height: y.size };
}

/** The device-px rect around `at` on `canvas`, sized by `rw` and `rh` from the
 *  buffer's density along each axis and clamped inside `region`, its painted
 *  rect in CSS px (default: all of it), and the buffer; null while the canvas
 *  has no layout box, and where `region` covers none of the buffer. */
export function regionOnCanvas(
  canvas: HTMLCanvasElement, region: Rect | undefined, at: { x: number; y: number },
  rw: (dpr: number) => number, rh: (dpr: number) => number,
): Rect | null {
  // The CSS size the buffer is stretched across, which `region` is in: inside the border and padding, and
  // unchanged by an ancestor transform, which changes the client rect and not the buffer.
  const css = contentBoxOf(canvas);
  if (css.width === 0 || css.height === 0) return null;
  const { x: left, y: top, width, height } = region ?? { x: 0, y: 0, width: css.width, height: css.height };
  const along = (start: number, size: number, center: number, density: number, buffer: number, want: number) => {
    const { from, to } = deviceSpan(start, size, density);
    const lo = clamp(from, 0, buffer);
    const hi = clamp(to, 0, buffer);
    return hi > lo ? spanAround(deviceAt(start, center, density, size), want, lo, hi - lo) : null;
  };
  const dx = canvas.width / css.width, dy = canvas.height / css.height;
  const x = along(left, width, at.x, dx, canvas.width, rw(dx));
  const y = along(top, height, at.y, dy, canvas.height, rh(dy));
  return x && y && { x: x.start, y: y.start, width: x.size, height: y.size };
}

/** The device pixels `size` CSS px from `start` cover. Edges, not sizes, are rounded, so two regions sharing a CSS edge
 *  share a device one. */
function deviceSpan(start: number, size: number, density: number): { from: number; to: number } {
  return { from: Math.round(start * density), to: Math.round((start + size) * density) };
}

/** The device pixel holding the point `at` CSS px past `start`, at `density` device px per CSS px. Converted once, from
 *  the summed CSS coordinate: converting the two apart can land a pixel off at a fractional density. A point inside a
 *  region `size` long is held to the region's own pixels, which its rounded edges can leave it outside of. */
function deviceAt(start: number, at: number, density: number, size = 0): number {
  const pixel = Math.floor((start + at) * density);
  if (!(at >= 0 && at < size)) return pixel;
  const { from, to } = deviceSpan(start, size, density);
  return to > from ? clamp(pixel, from, to - 1) : pixel;
}

/**
 * The device pixel of the buffer that {@link regionOnCanvas} centers its rect on: the one holding `at`, in CSS px from
 * the corner of `region` (default the whole canvas), at `density` device px per CSS px along each axis. Give the
 * region's size too, as `regionOnCanvas` is given it: a point inside the region then answers one of its pixels.
 */
export function devicePointOnCanvas(
  region: { x: number; y: number; width?: number; height?: number } | undefined, at: { x: number; y: number },
  density: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: deviceAt(region?.x ?? 0, at.x, density.x, region?.width),
    y: deviceAt(region?.y ?? 0, at.y, density.y, region?.height),
  };
}

/** `rect` of the drawing buffer, top-down and premultiplied as the buffer
 *  holds it. GL reports rows bottom-up, so both the read origin and the rows
 *  are flipped. */
export function readGl(gl: WebGL2RenderingContext, bufferHeight: number, rect: Rect): ImageData {
  const raw = new Uint8Array(rect.width * rect.height * 4);
  readWebGlRgba(gl, { ...rect, y: bufferHeight - rect.y - rect.height }, raw);
  const flipped = new Uint8ClampedArray(raw.length);
  const stride = rect.width * 4;
  for (let row = 0; row < rect.height; row++) {
    flipped.set(raw.subarray((rect.height - 1 - row) * stride, (rect.height - row) * stride), row * stride);
  }
  return new ImageData(flipped, rect.width, rect.height);
}

/** What {@link createCanvasReader} answers with. */
export interface CanvasReader {
  /** `rect`'s pixels, top-down and premultiplied, or null when the canvas cannot answer, as before its first renderer. */
  region(rect: Rect): ImageData | Promise<ImageData> | null;
  /** The RGBA of the pixel at `rect`'s corner, read at once or from the last region read. */
  pixel(rect: Rect): ArrayLike<number> | null;
}

/**
 * Reads `canvas` back: at once on WebGL, and on WebGPU, which reads back only
 * asynchronously, through `readCanvasPixels`, keeping the last region read so
 * a pixel inside it is answered at once. Device px from the canvas's top-left.
 */
export function createCanvasReader(canvas: HTMLCanvasElement): CanvasReader {
  let last: { rect: Rect; data: ImageData } | null = null;
  let issued = 0;
  let kept = 0;
  const now = (rect: Rect): ImageData | null => {
    // Before its first renderer the canvas has chosen no context kind, and getContext would choose one for it.
    if (canvasPaintsWith(canvas) !== 'webgl2') return null;
    const gl = canvas.getContext('webgl2');
    // The buffer can be smaller than the canvas, when the canvas is past the GPU's largest.
    return gl ? readGl(gl, gl.drawingBufferHeight, rect) : null;
  };
  return {
    region(rect: Rect): ImageData | Promise<ImageData> | null {
      const sync = now(rect);
      if (sync || canvasPaintsWith(canvas) !== 'webgpu') return sync;
      const seq = ++issued;
      return readCanvasPixels(canvas, rect)?.then((bytes) => {
        const data = new ImageData(new Uint8ClampedArray(bytes), rect.width, rect.height);
        // A read that settles after a later one holds older pixels.
        if (seq > kept) {
          kept = seq;
          last = { rect, data };
        }
        return data;
      }) ?? null;
    },
    pixel(rect: Rect): ArrayLike<number> | null {
      if (canvasPaintsWith(canvas) !== 'webgpu') return now({ ...rect, width: 1, height: 1 })?.data ?? null;
      if (!last) return null;
      const dx = rect.x - last.rect.x;
      const dy = rect.y - last.rect.y;
      if (dx < 0 || dy < 0 || dx >= last.rect.width || dy >= last.rect.height) return null;
      const i = (dy * last.rect.width + dx) * 4;
      return last.data.data.subarray(i, i + 4);
    },
  };
}
