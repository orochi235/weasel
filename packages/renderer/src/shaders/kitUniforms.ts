import type { ShaderProgram } from './ShaderProgram';

/** The uniforms each WebGL program's rewrite injected, by the kit's name for each; empty where it was not wrapped.
 *  A WebGPU program has no entry. */
export const glKitUniforms = new WeakMap<ShaderProgram, ReadonlyMap<string, string>>();

/** The name `program` takes the id uniform `name` under: the one WebGL injected it as, which may be numbered clear of
 *  the shader's own names, else `name` itself, as WebGPU uses it and as a WebGL shader the kit could not wrap may
 *  declare it to write its own ids. */
export function kitUniform(program: ShaderProgram, name: string): string {
  return glKitUniforms.get(program)?.get(name) ?? name;
}

/** The name `program` declares the kit color uniform `name` under, or `null` where it has none. WebGL's is only the
 *  one its rewrite injected, so a WebGL program the kit could not wrap has none, and a uniform of its own spelled the
 *  same is the shader's to set. WebGPU's is `name`, a `Kit` member. */
export function kitColorUniform(program: ShaderProgram, name: string): string | null {
  const injected = glKitUniforms.get(program);
  return injected ? injected.get(name) ?? null : name;
}
