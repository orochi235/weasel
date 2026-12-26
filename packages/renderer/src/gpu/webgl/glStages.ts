/** Compiling a GLSL program's stages, and learning why one failed. */
import { ShaderCompileError } from '../../shaders/ShaderProgram';

/** Start compiling a stage; `null` where the context makes no shader. */
export function compileStage(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Why `program` did not link, waiting for the answer: the stage that failed to compile, else the link itself; `null`
 *  where it linked. */
export function linkFailure(
  gl: WebGL2RenderingContext, program: WebGLProgram, vs: WebGLShader, fs: WebGLShader,
): ShaderCompileError | null {
  for (const [shader, stage] of [[vs, 'vertex'], [fs, 'fragment']] as const) {
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return new ShaderCompileError(stage, gl.getShaderInfoLog(shader) ?? '');
  }
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? null : new ShaderCompileError('link', gl.getProgramInfoLog(program) ?? '');
}
