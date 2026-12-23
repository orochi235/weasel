import type { ShaderProgram } from './ShaderProgram';

export const glKitUniforms = new WeakMap<ShaderProgram, ReadonlyMap<string, string>>();

/** WebGPU uses the kit names directly. WebGL looks up only uniforms it injected. */
export function kitUniform(program: ShaderProgram, name: string): string | undefined {
  const gl = glKitUniforms.get(program);
  return gl ? gl.get(name) : name;
}
