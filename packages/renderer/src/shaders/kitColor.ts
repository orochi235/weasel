/**
 * The group's alpha and color matrix, applied to what a custom program paints.
 *
 * A consumer's fragment shader knows nothing of the group it draws in, so the kit wraps it, as the id output does
 * (`idOutput.ts`): its `main` is renamed and called from one that maps the color it wrote. Each uniform's zero is
 * the identity, so a draw that never sets them (an effect pass, a paint kind's) paints as the source says.
 */
import { glslNames } from './glslSource';
import { kitColorUniform } from './kitUniforms';
import type { ShaderProgram } from './ShaderProgram';
import { freeName, wrappableFrag } from './idOutput';

/** One minus the group's alpha. */
const FADE = 'weasel_fade';
/** The group's color matrix less the identity, column-major, as GLSL's `mat4` takes it. */
const DELTA = 'weasel_colorDelta';
/** The color matrix's fifth column. */
const BIAS = 'weasel_colorBias';

/**
 * `source` with the group's color matrix and alpha applied to its output: on straight alpha and only where it
 * painted, as an isolated group's composite does, then faded.
 */
export function withKitColor(vert: string, source: string): { frag: string; uniforms: ReadonlyMap<string, string> } | null {
  const shape = wrappableFrag(source, 'weasel_kitMain');
  if (!shape) return null;
  const { frag, main, color: c, append } = shape;
  const names = glslNames(vert + '\n\n' + frag);
  const m = freeName(names, 'weasel_m');
  const fade = freeName(names, FADE);
  const delta = freeName(names, DELTA);
  const bias = freeName(names, BIAS);
  return {
    uniforms: new Map([[FADE, fade], [DELTA, delta], [BIAS, bias]]),
    frag: append(`uniform highp float ${fade};
uniform highp mat4 ${delta};
uniform highp vec4 ${bias};
void main() {
  ${main}();
  if (${c}.a > 0.0 && (${delta} != mat4(0.0) || ${bias} != vec4(0.0))) {
    highp vec4 ${m} = clamp((mat4(1.0) + ${delta}) * vec4(${c}.rgb / ${c}.a, ${c}.a) + ${bias}, 0.0, 1.0);
    ${c} = vec4(${m}.rgb * ${m}.a, ${m}.a);
  }
  ${c} *= 1.0 - ${fade};
}
`),
  };
}

const DELTA_SCRATCH = new Float32Array(16);

/** Give `program` the group alpha and row-major 4×5 color matrix its output is mapped by, where it was wrapped. */
export function setKitColor(program: ShaderProgram, alpha: number, cm: Float32Array): void {
  const fade = kitColorUniform(program, FADE);
  const delta = kitColorUniform(program, DELTA);
  const bias = kitColorUniform(program, BIAS);
  if (fade !== null && program.has(fade)) program.set1f(fade, 1 - alpha);
  if (delta !== null && program.has(delta)) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) DELTA_SCRATCH[col * 4 + row] = cm[row * 5 + col] - (row === col ? 1 : 0);
    }
    program.set(delta, 'mat4', DELTA_SCRATCH);
  }
  if (bias !== null && program.has(bias)) program.set4f(bias, cm[4], cm[9], cm[14], cm[19]);
}
