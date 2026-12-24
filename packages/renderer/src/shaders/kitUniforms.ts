import type { ShaderProgram } from './ShaderProgram';

export const glKitUniforms = new WeakMap<ShaderProgram, ReadonlyMap<string, string>>();

/** The name `program` declares the kit uniform `name` under: the one WebGL injected it as, which may be numbered
 *  clear of the shader's own names, else `name` itself, as WebGPU and a GL shader declaring it by hand use it. */
export function kitUniform(program: ShaderProgram, name: string): string {
  return glKitUniforms.get(program)?.get(name) ?? name;
}
