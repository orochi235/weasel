import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import type { GpuDrawState } from '../types';
import { fragmentOutputNames } from './fragmentOutputs';
import type { GlTexture } from './glResources';
import { WebGLDevice } from './WebGLDevice';

const HEAD = '#version 300 es\nprecision highp float;\n';
const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const NONE = `${HEAD}void main() {}\n`;
const COLOR = `${HEAD}layout(location = 0) out vec4 o;\nvoid main() { o = vec4(1.0); }\n`;
const BOTH = `${HEAD}layout(location = 0) out vec4 o;\nlayout(location = 1) out vec4 id;\nvoid main() { o = id = vec4(1.0); }\n`;

describe('fragmentOutputNames', () => {
  it('reads every global output, and nothing a function takes', () => {
    expect(fragmentOutputNames(`${HEAD}#define TARGET out highp vec4\nTARGET a, b[2];\nout vec4[2] c;\n`
      + 'void f(out vec4 p) { p = vec4(0.0); }\nvoid main() { f(a); }\n')).toEqual(['a', 'b', 'c']);
    expect(fragmentOutputNames(NONE)).toEqual([]);
  });

  it.each(['// license\n', '/* license */\n'])('reads outputs after a leading comment', (comment) => {
    expect(fragmentOutputNames(comment + COLOR)).toEqual(['o']);
  });

  it('answers null for a shader it cannot read', () => {
    expect(fragmentOutputNames('precision highp float;\nvoid main() { gl_FragColor = vec4(1.0); }\n')).toBeNull();
    expect(fragmentOutputNames('#version 100\nvoid main() {}')).toBeNull();
    expect(fragmentOutputNames(`${HEAD}#if\n#endif\n`)).toBeNull();
  });
});

describe('a WebGL draw over a mipmapped id target', () => {
  /** A draw of `frag` asking for the color and the ids, its outputs located as the link of `frag` does. */
  function drawn(frag: string, locations: Readonly<Record<string, number>> | null) {
    const rec = createGLRecorder();
    const gl = rec.gl;
    if (locations) Object.assign(gl, { getFragDataLocation: (_: WebGLProgram, name: string) => locations[name] ?? -1 });
    const gpu = new WebGLDevice(gl);
    gpu.beginFrame();
    const target = gpu.createTarget({ width: 8, height: 8, ids: true, stencil: true });
    const [color, ids] = [target.color as GlTexture, target.ids as GlTexture];
    gpu.generateMipmaps(color);
    gpu.generateMipmaps(ids);
    const state: GpuDrawState = {
      program: gpu.createProgram({ glsl: { vert: VERT, frag } }, { ids: false }), blend: null, colorWrite: true, ids: true,
      stencil: { compare: 'always', ref: 1, readMask: 0xFF, writeMask: 0xFF, pass: 'replace' },
    };
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
        attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    gpu.beginPass({ target, viewport: { x: 0, y: 0, width: 8, height: 8 } });
    rec.reset();
    const issued = gpu.draw(state, geometry, 3);
    const args = (name: string) => rec.calls.filter((c) => c.name === name).map((c) => c.args[0]);
    return { gl, issued, mips: [color.mipmapped, ids.mipmapped], drawBuffers: args('drawBuffers'), colorMask: args('colorMask') };
  }

  it('still draws a program with no output, for its stencil, writing neither attachment', () => {
    const { issued, mips, colorMask } = drawn(NONE, {});
    expect(issued).toBe(true);
    expect(mips).toEqual([true, true]);
    expect(colorMask).toEqual([false]);
  });

  it('writes the color alone of a program with no id output', () => {
    const { gl, mips, drawBuffers } = drawn(COLOR, { o: 0 });
    expect(mips).toEqual([false, true]);
    expect(drawBuffers).toEqual([[gl.COLOR_ATTACHMENT0, gl.NONE]]);
  });

  it.each([
    ['outputs both', BOTH, { o: 0, id: 1 }],
    ['outputs both through an array', `${HEAD}out vec4 o[2];\nvoid main() { o[0] = o[1] = vec4(1.0); }\n`, { o: 0, 'o[1]': 1 }],
    ['cannot be asked', COLOR, null],
  ])('writes both of a program that %s', (_, frag, locations) => {
    expect(drawn(frag, locations).mips).toEqual([false, false]);
  });
});
