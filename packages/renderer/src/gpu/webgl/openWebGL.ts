import type { WeaselRendererOptions } from '../../rendererTypes';
import { RENDERER_CONTEXT_ATTRIBUTES } from './contextAttributes';
import { webglDevice, type WebGLDevice } from './WebGLDevice';

/** The device over the context `opts` names or opens, and what its loss and
 *  restore events fire on. */
export function openWebGL(opts: Pick<WeaselRendererOptions, 'gl' | 'canvas'>): {
  device: WebGLDevice; lossTarget: Partial<EventTarget> | null; lost?: Promise<unknown>;
} {
  if (!opts.gl && !opts.canvas) {
    throw new Error('WeaselRenderer requires either gl or canvas');
  }
  if (opts.gl && opts.canvas && opts.canvas !== opts.gl.canvas && isCanvas(opts.gl.canvas)) {
    throw new Error('WeaselRenderer: `canvas` is not the canvas of the `gl` it was given with; pass `gl` alone, or its own canvas.');
  }
  const gl = opts.gl ?? opts.canvas!.getContext('webgl2', RENDERER_CONTEXT_ATTRIBUTES);
  if (!gl) throw new Error('WeaselRenderer: WebGL2 not available');
  checkPremultiplied(gl);
  const device = webglDevice(gl);
  device.retain();
  return { device, lossTarget: (gl.canvas as Partial<EventTarget> | undefined) ?? null };
}

/** Throw for a canvas the browser reads as straight alpha: the renderer writes premultiplied color, so the page would
 *  show every translucent pixel multiplied twice. An opaque canvas has no alpha to misread, and a stub that cannot
 *  answer passes. */
function checkPremultiplied(gl: WebGL2RenderingContext): void {
  const attrs = typeof gl.getContextAttributes === 'function' ? gl.getContextAttributes() : null;
  if (attrs?.premultipliedAlpha !== false || attrs.alpha === false) return;
  throw new Error('WeaselRenderer: the WebGL2 context was made with { premultipliedAlpha: false }, and the renderer '
    + 'writes premultiplied color. Create it with { premultipliedAlpha: true }, the default.');
}

/** A real canvas, rather than a test double's stand-in for one. */
function isCanvas(target: unknown): boolean {
  const tag = Object.prototype.toString.call(target);
  return tag === '[object HTMLCanvasElement]' || tag === '[object OffscreenCanvas]';
}
