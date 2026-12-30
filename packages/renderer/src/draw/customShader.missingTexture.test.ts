import { afterEach, expect, it, vi } from 'vitest';
import type { DrawCommand } from '../DrawCommand';
import { registerProgram } from '../shaders/registerProgram';
import { createGLRecorder } from '../testing/glRecorder';
import { registerTexture, unregisterTexture } from '../textures/registerTexture';
import { WeaselRenderer } from '../WeaselRenderer';

afterEach(() => vi.restoreAllMocks());

it('still draws a shader command whose texture was unregistered, and warns', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { gl, calls, reset } = createGLRecorder({ activeUniforms: [{ name: 'u_map', type: 0x8b5e, size: 1 }] });
  const r = new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 });
  const program = registerProgram('missing-map', { glsl: {
    frag: 'uniform sampler2D u_map;\nvoid main() { outColor = texture(u_map, v_uv); }',
  } });
  const texture = registerTexture({ width: 4, height: 4 } as ImageBitmap);
  const shader: DrawCommand = { kind: 'shader', program, uniforms: { u_map: texture }, bounds: { x: 0, y: 0, width: 4, height: 4 } };
  const draws = () => {
    reset();
    r.render([shader]);
    return calls.filter((c) => c.name.startsWith('draw')).length;
  };
  const drawn = draws();
  expect(drawn).toBeGreaterThan(0);
  expect(warn).not.toHaveBeenCalled();
  unregisterTexture(texture);
  expect(draws()).toBe(drawn);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining(texture.id));
  r.dispose();
});
