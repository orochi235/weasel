/** The WebGL 2 context a headless render draws with, its own or the caller's. */
import { CANVAS_CONTEXT_ATTRIBUTES } from './contextAttributes';
import type { HeadlessCanvasLike, RasterSessionOptions } from './renderSceneToPixelsTypes';

function pageCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function defaultCreateCanvas(width: number, height: number): HeadlessCanvasLike {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== 'undefined') return pageCanvas(width, height);
  throw new Error('renderSceneToPixels: no canvas source in this environment — supply `gl` or `createCanvas`');
}

const webgl2Of = (canvas: HeadlessCanvasLike): WebGL2RenderingContext | undefined =>
  (canvas.getContext('webgl2', CANVAS_CONTEXT_ATTRIBUTES) as WebGL2RenderingContext | null) ?? undefined;

/** A `width × height` canvas from `create`, or the default source, and its WebGL 2 context if it opens one. */
function openCanvas(
  create: ((width: number, height: number) => HeadlessCanvasLike) | undefined, width: number, height: number,
): { canvas: HeadlessCanvasLike; gl: WebGL2RenderingContext | undefined } {
  const canvas = (create ?? defaultCreateCanvas)(width, height);
  canvas.width = width;
  canvas.height = height;
  const gl = webgl2Of(canvas);
  // An OffscreenCanvas may offer only a 2D context where the page's own canvas offers WebGL 2.
  if (!gl && !create && typeof document !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
    && canvas instanceof OffscreenCanvas) {
    const page = pageCanvas(width, height);
    return { canvas: page, gl: webgl2Of(page) };
  }
  return { canvas, gl };
}

/** The context a session draws with: the caller's, or one on a canvas of its own. */
export interface RasterTarget {
  /** The context, its drawing buffer at least `width × height`. Throws where there is none to draw that with. */
  sized(width: number, height: number): WebGL2RenderingContext;
  /** Let go of it: a canvas it opened, the factory's included, loses its context; a caller's `gl` keeps it. */
  drop(): void;
}

export function rasterTarget(options: RasterSessionOptions): RasterTarget {
  let canvas: HeadlessCanvasLike | null = null;
  let gl: WebGL2RenderingContext | undefined = options.gl;
  return {
    sized(width, height) {
      if (!options.gl) {
        if (!canvas) {
          ({ canvas, gl } = openCanvas(options.createCanvas, width, height));
        } else {
          if (canvas.width < width) canvas.width = width;
          if (canvas.height < height) canvas.height = height;
        }
      }
      if (!gl || typeof (gl as Partial<WebGL2RenderingContext>).enable !== 'function') {
        throw new Error('raster session: WebGL2 is unavailable — supply `gl` or a WebGL2-capable `createCanvas`');
      }
      if (isLost(gl)) {
        throw new Error('raster session: the WebGL2 context is lost — dispose this session and open another');
      }
      // A context clamps a drawing buffer it cannot allocate, and reading past
      // the real one returns transparent pixels rather than failing.
      const fits = (): boolean => gl!.drawingBufferWidth >= width && gl!.drawingBufferHeight >= height;
      if (canvas && !fits() && (canvas.width !== width || canvas.height !== height)) {
        // An earlier render's longer side can be what does not fit.
        canvas.width = width;
        canvas.height = height;
      }
      const { drawingBufferWidth: bufferW, drawingBufferHeight: bufferH } = gl;
      if (!fits()) {
        throw new Error(
          `raster session: a ${width} × ${height} render does not fit the context's `
          + `${bufferW} × ${bufferH} drawing buffer — lower \`scale\` or render the source rect in tiles`,
        );
      }
      return gl;
    },
    drop() {
      // A browser caps live contexts per page and evicts the oldest, which is
      // a canvas on screen; a dropped reference frees nothing until collected.
      if (canvas) gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas = null;
      gl = undefined;
    },
  };
}

/** Whether `gl` has lost its context, so nothing drawn with it lands. */
export function isLost(gl: WebGL2RenderingContext): boolean {
  return typeof gl.isContextLost === 'function' && gl.isContextLost() === true;
}
