/** Writes to an opaque target's color, and a resolve into one, land their RGB and leave its alpha reading 1. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebGLDevice } from './WebGLDevice';
import type { GpuTarget } from '../types';

const SIDE = 4;
const FULL = { x: 0, y: 0, width: SIDE, height: SIDE };
const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const FRAG = '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }\n';

let gl: WebGL2RenderingContext;
let gpu: WebGLDevice;
beforeEach(() => {
  gl = document.createElement('canvas').getContext('webgl2', { stencil: true })!;
  gpu = new WebGLDevice(gl);
  gpu.beginFrame();
});
afterEach(() => { gl.getExtension('WEBGL_lose_context')?.loseContext(); });

function texel(target: GpuTarget): number[] {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, (target as unknown as { fbo: WebGLFramebuffer }).fbo);
  const px = new Uint8Array(4);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  return Array.from(px);
}

/** The target's alpha, as blending reads it: white drawn times the destination's alpha. */
function destinationAlpha(target: GpuTarget): number {
  const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } });
  const geometry = gpu.createGeometry({
    vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array([-1, -1, 3, -1, -1, 3]), 'static'), stride: 8,
      attributes: [{ location: 0, components: 2, offset: 0 }] }],
    indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
  });
  gpu.beginPass({ target, viewport: FULL });
  gpu.draw({ program, blend: { source: 'destination-alpha', destination: 'zero' }, colorWrite: true, stencil: null, ids: false }, geometry, 3);
  gpu.endPass();
  return texel(target)[0];
}

const bytes = (n: number) => Uint8Array.from({ length: n * 4 }, (_, i) => [10, 20, 30, 40][i % 4]);

describe('an opaque target written to', () => {
  it.each([
    ['whole', [10, 20, 30, 255], (t: GpuTarget) => gpu.writeTexture(t.color!, { width: SIDE, height: SIDE, data: bytes(SIDE * SIDE) })],
    ['with no data', [0, 0, 0, 255], (t: GpuTarget) => gpu.writeTexture(t.color!, { width: SIDE, height: SIDE, data: null })],
    ['in part', [10, 20, 30, 255], (t: GpuTarget) => gpu.writeSubTexture(t.color!, 0, 0, 3, 2, bytes(6))],
  ] as const)('%s keeps its alpha at 1', (_, expected, write) => {
    const target = gpu.createTarget({ width: SIDE, height: SIDE, opaque: true });
    write(target);
    expect(texel(target)).toEqual(expected);
    expect(destinationAlpha(target)).toBe(255);
    expect(gl.getError()).toBe(gl.NO_ERROR);
  });

  it('takes a multisampled target of its own size', () => {
    const source = gpu.createTarget({ width: SIDE, height: SIDE, samples: 4 });
    const target = gpu.createTarget({ width: SIDE, height: SIDE, opaque: true });
    gpu.beginPass({ target: source, viewport: FULL });
    gl.clearColor(1, 0, 1, 0.5);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gpu.endPass();
    gpu.resolve(source, target, SIDE, SIDE, 0, 0);
    expect(texel(target)).toEqual([255, 0, 255, 255]);
    expect(gl.getError()).toBe(gl.NO_ERROR);
  });
});
