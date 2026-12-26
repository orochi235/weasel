/** What a program's link reports of its uniforms. */
import { glUniformTypes } from './glUniformTypes';

/** Each active uniform of a linked program, in the order the link reports them. */
export function activeUniforms(gl: WebGL2RenderingContext, program: WebGLProgram, count: number): WebGLActiveInfo[] {
  return Array.from({ length: count }, (_, i) => gl.getActiveUniform(program, i)).filter((info) => info !== null);
}

/** Why a program sampling `infos` cannot draw, or `null` where it can: every texture is a normalized 2D one, which
 *  GL lets only a `sampler2D` read. */
export function unsupportedSampler(gl: WebGL2RenderingContext, infos: readonly WebGLActiveInfo[]): string | null {
  const types = glUniformTypes(gl);
  for (const { name, type } of infos) {
    const declared = types.get(type);
    if (type === gl.SAMPLER_2D || !declared?.includes('sampler')) continue;
    return `uniform ${name.replace(/\[0\]$/, '')} is a ${declared}; textures here are normalized 2D color, so a program samples them only through sampler2D`;
  }
  return null;
}
