import { createEmitter } from '@weasel-js/registry';
import { type LoupePoint, type LoupeSize, loupeExtent } from './geometry';
import type { Rect } from '@weasel-js/geom';

/** A canvas whose pixels a loupe can read. */
export type SourceCanvas = HTMLCanvasElement | OffscreenCanvas;

/** A rendering context on a {@link SourceCanvas}. Passing one, rather than the
 *  bare canvas, is what tells a source whether the canvas keeps its pixels. */
export type SourceContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D
  | WebGLRenderingContext
  | WebGL2RenderingContext
  | ImageBitmapRenderingContext;

/** Options for {@link createCanvasSource}. */
export interface CanvasSourceOptions {
  /**
   * Called when a reader starts and there is no current frame to read: draw
   * the canvas again, and call `capture()` after it. Only needed by a canvas
   * that is captured and does not redraw every frame on its own — without it
   * such a lens stays empty until the next redraw.
   */
  requestRedraw?: () => void;
  /** Where the canvas sits on the magnified surface, in that surface's CSS px.
   *  The backing store is stretched over it, so its width against the canvas's
   *  own `width` is the device-pixel ratio. Omitted, a reader works it out — a
   *  painter over the DOM measures the canvas's own box. */
  box?: () => Rect | null;
}

/**
 * Any canvas, as something a loupe reads pixels from: 2D, WebGL or WebGL2,
 * on the page or offscreen, owned by whoever drew it.
 *
 * A WebGL canvas made without `preserveDrawingBuffer` is cleared once the
 * browser composites it, so reading it from any later task — the lens's own
 * frame — returns nothing. Such a source is *captured*: whoever draws the
 * canvas calls {@link capture} right after drawing, in the same task, and the
 * source copies the frame while it still exists. Every other canvas holds its
 * pixels and is read directly.
 */
export interface CanvasSource {
  readonly canvas: SourceCanvas;
  /**
   * Whether frames reach readers only through {@link capture}. True for a
   * source made from a WebGL context without `preserveDrawingBuffer`, and for
   * any source once `capture()` has been called on it.
   */
  readonly captured: boolean;
  readonly box?: () => Rect | null;
  /**
   * Copy the frame just drawn. Call it in the same task as the draw — right
   * after `gl.drawArrays`, `renderer.render(...)` or whatever finished the
   * frame. Free while nothing is reading: it copies only while a reader holds
   * the source.
   */
  capture(): void;
  /** The pixels to read now: the last capture, or the canvas itself when it
   *  keeps its own. `null` while a captured source has no current frame,
   *  which includes whenever no reader holds it. */
  frame(): CanvasImageSource | null;
  /** RGBA of the backing-store pixel at `p` (device px, not CSS px), or
   *  `null` off the canvas, while there is no frame, or from a canvas tainted by another origin's image. Read it through
   *  {@link canvasPixelSource} to sample it at a surface point. */
  pixel(p: LoupePoint): Uint8ClampedArray | null;
  /** Start reading. While any reader holds the source, `capture` copies;
   *  returns the release. A captured source has no frame while nobody holds
   *  it, so anything reading one — a {@link canvasPixelSource} included —
   *  holds it for as long as it reads. */
  retain(): () => void;
  /** Run `fn` after each capture lands; returns an unsubscribe. */
  subscribeFrame(fn: () => void): () => void;
}

/** Frames read for this long with no capture behind them mean the drawing code is not calling `capture()`. Timed
 *  rather than counted, since a lens and an eyedropper's hover may both read every frame. */
const MISSED_MS_BEFORE_WARNING = 2000;

function isWebGL(ctx: SourceContext): ctx is WebGLRenderingContext | WebGL2RenderingContext {
  return 'drawArrays' in ctx;
}

function isContext(target: SourceCanvas | SourceContext): target is SourceContext {
  return 'canvas' in target && !('getContext' in target);
}

function makeCanvas(width: number, height: number): SourceCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function context2d(canvas: SourceCanvas, willReadFrequently = false): Ctx2D | null {
  return canvas.getContext('2d', { willReadFrequently }) as Ctx2D | null;
}

/** Reads one pixel of a frame through a 1×1 canvas made on first use: `null` where there is no 2D context to read
 *  through, or the frame is tainted by another origin's image, which it reports through `onTaint`. */
function createProbe(
  onTaint: (frame: SourceCanvas) => void,
): (frame: SourceCanvas, x: number, y: number) => Uint8ClampedArray | null {
  let ctx: Ctx2D | null | undefined;
  let taintWarned = false;
  return (frame, x, y) => {
    if (ctx === undefined) ctx = context2d(makeCanvas(1, 1), true);
    if (!ctx) return null;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(frame, x, y, 1, 1, 0, 0, 1, 1);
    try {
      return ctx.getImageData(0, 0, 1, 1).data;
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'SecurityError')) throw e;
      // Taint never leaves a canvas that keeps its size, so the next read starts on a clean one.
      ctx = undefined;
      onTaint(frame);
      if (!taintWarned) {
        taintWarned = true;
        console.warn(
          '[weasel loupe] A canvas source cannot read its canvas: it holds an image drawn from another origin ' +
            'without CORS. Its pixels answer null.',
        );
      }
      return null;
    }
  };
}

/** Warns, once each, of a captured source read while nothing holds it, and of one read for
 *  {@link MISSED_MS_BEFORE_WARNING} with no capture landing; `reset` starts that wait over. */
function createMissWatch(): { reset(): void; unheld(): void; missed(): void } {
  let missedSince: number | null = null;
  let warned = false;
  let unheldWarned = false;
  return {
    reset() {
      missedSince = null;
    },
    unheld() {
      if (unheldWarned) return;
      unheldWarned = true;
      console.warn(
        '[weasel loupe] A captured canvas source is being read while nothing holds it, so ' +
          'capture() copies nothing and there is no frame to read. Call source.retain() ' +
          'for as long as you read it, and call the release it returns when you stop.',
      );
    },
    missed() {
      const now = performance.now();
      missedSince ??= now;
      if (warned || now - missedSince < MISSED_MS_BEFORE_WARNING) return;
      warned = true;
      console.warn(
        '[weasel loupe] A WebGL canvas without preserveDrawingBuffer is being read, ' +
          'and nothing has called capture() on its source. Call source.capture() right ' +
          'after drawing each frame, or pass requestRedraw if the canvas draws on demand.',
      );
    },
  };
}

/**
 * Make a {@link CanvasSource} for a canvas, or for a context on one.
 *
 * Pass the context when there is one: a WebGL context without
 * `preserveDrawingBuffer` is then known to need capturing before anything has
 * gone blank. A bare canvas is read directly until `capture()` is first
 * called on it. The source never calls `getContext` on the canvas it reads —
 * on a canvas with no context yet, that would create one with the wrong
 * attributes and leave whoever draws it unable to get theirs.
 */
export function createCanvasSource(
  target: SourceCanvas | SourceContext,
  options: CanvasSourceOptions = {},
): CanvasSource {
  const canvas = (isContext(target) ? target.canvas : target) as SourceCanvas;
  const mustCapture =
    isContext(target) && isWebGL(target) && !target.getContextAttributes()?.preserveDrawingBuffer;

  let captured = mustCapture;
  let readers = 0;
  let snapshot: SourceCanvas | null = null;
  let current = false;
  const misses = createMissWatch();
  let snapshotTainted = false;
  const probe = createProbe((frame) => {
    if (frame === snapshot) snapshotTainted = true;
  });
  const frames = createEmitter();

  const source: CanvasSource = {
    canvas,
    get captured() {
      return captured;
    },
    box: options.box,

    capture() {
      captured = true;
      if (readers === 0) return;
      const { width, height } = canvas;
      if (width === 0 || height === 0) {
        misses.reset();
        // The canvas shows nothing now; the last copy is of a picture that has gone.
        if (current) {
          current = false;
          frames.emit();
        }
        return;
      }
      if (!snapshot || snapshotTainted) {
        snapshot = makeCanvas(width, height);
        snapshotTainted = false;
      } else if (snapshot.width !== width || snapshot.height !== height) {
        snapshot.width = width;
        snapshot.height = height;
      }
      const ctx = context2d(snapshot);
      if (!ctx) return;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(canvas, 0, 0);
      current = true;
      misses.reset();
      frames.emit();
    },

    frame() {
      if (!captured) return canvas.width > 0 && canvas.height > 0 ? canvas : null;
      if (current && snapshot) return snapshot;
      if (canvas.width === 0 || canvas.height === 0) return null;
      if (readers === 0) misses.unheld();
      else misses.missed();
      return null;
    },

    pixel(p) {
      const frame = source.frame() as SourceCanvas | null;
      if (!frame) return null;
      const x = Math.floor(p.x);
      const y = Math.floor(p.y);
      // The frame's own size: a capture taken before the canvas was resized is smaller or larger than it.
      if (!(x >= 0 && y >= 0 && x < frame.width && y < frame.height)) return null;
      return probe(frame, x, y);
    },

    retain() {
      readers++;
      if (readers === 1 && captured) {
        // Whatever was copied before the last reader left may be long stale.
        current = false;
        misses.reset();
        try {
          options.requestRedraw?.();
        } catch (e) {
          readers--;
          throw e;
        }
      }
      let held = true;
      return () => {
        if (!held) return;
        held = false;
        readers--;
        if (readers === 0) {
          // Nothing copies frames now, so the last one only goes staler.
          current = false;
          snapshot = null;
          snapshotTainted = false;
        }
      };
    },

    subscribeFrame: frames.subscribe,
  };
  return source;
}

/**
 * The rectangle of `source`'s backing store a lens of `size` CSS px
 * magnifying `factor` times about `aim` shows, in device px. `box` is where
 * the canvas sits in the same CSS px as `aim`; the scale between the two is
 * measured per axis, so a canvas stretched unevenly is read correctly too.
 */
export function sourceRegion(
  aim: LoupePoint,
  factor: number,
  size: LoupeSize,
  box: Rect,
  backing: { width: number; height: number },
): { sx: number; sy: number; sw: number; sh: number } {
  const { width, height } = loupeExtent(size);
  const spanX = width / factor;
  const spanY = height / factor;
  const kx = box.width > 0 ? backing.width / box.width : 1;
  const ky = box.height > 0 ? backing.height / box.height : 1;
  return {
    sx: (aim.x - spanX / 2 - box.x) * kx,
    sy: (aim.y - spanY / 2 - box.y) * ky,
    sw: spanX * kx,
    sh: spanY * ky,
  };
}
