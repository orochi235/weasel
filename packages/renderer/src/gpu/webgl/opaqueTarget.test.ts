/** An opaque target's color is RGB8 storage behind an `rgba8` format: every write goes in as RGB8 takes it. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

function setup() {
  const rec = createGLRecorder();
  const gpu = new WebGLDevice(rec.gl);
  gpu.beginFrame();
  const target = gpu.createTarget({ width: 2, height: 2, opaque: true });
  const made = rec.calls.filter((c) => c.name === 'texImage2D');
  rec.reset();
  return { gl: rec.gl, gpu, color: target.color!, made, calls: (name: string) => rec.calls.filter((c) => c.name === name) };
}

const RGBA = Uint8Array.from([1, 2, 3, 40, 5, 6, 7, 80, 9, 10, 11, 120, 13, 14, 15, 160]);
const RGB = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15];

describe('writes to an opaque WebGL target', () => {
  it('allocates RGB8 once', () => {
    const { gl, made } = setup();
    expect(made.map((c) => [c.args[2], c.args[6]])).toEqual([[gl.RGB8, gl.RGB]]);
  });

  it('keeps RGB8 storage through a whole write, a null one and an image', () => {
    const { gl, gpu, color, calls } = setup();
    gpu.writeTexture(color, { width: 2, height: 2, data: RGBA });
    gpu.writeTexture(color, { width: 2, height: 2, data: null });
    const source = { width: 2, height: 2 } as unknown as ImageData;
    gpu.writeTexture(color, { source, premultiply: true });
    const [bytes, none, image] = calls('texImage2D').map((c) => c.args);
    expect([bytes[2], bytes[6], Array.from(bytes[8] as Uint8Array)]).toEqual([gl.RGB8, gl.RGB, RGB]);
    expect([none[2], none[6], none[8]]).toEqual([gl.RGB8, gl.RGB, null]);
    expect([image[2], image[3]]).toEqual([gl.RGB8, gl.RGB]);
  });

  it('patches it with RGB texels', () => {
    const { gl, gpu, color, calls } = setup();
    gpu.writeSubTexture(color, 0, 0, 2, 2, RGBA);
    const [patch] = calls('texSubImage2D').map((c) => c.args);
    expect([patch[6], Array.from(patch[8] as Uint8Array)]).toEqual([gl.RGB, RGB]);
  });
});
