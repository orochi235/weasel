/**
 * The group's alpha and color matrix, applied to what a custom program paints.
 *
 * A consumer's fragment shader knows nothing of the group it draws in, so the kit wraps it, as the id output does
 * (`idOutput.ts`): its `main` is renamed and called from one that maps the color it wrote. Each uniform's zero is
 * the identity, so a draw that never sets them (an effect pass, a paint kind's) paints as the source says.
 */
import type { ShaderProgram } from './ShaderProgram';
import { freeName, renamedMain, wrappableFrag } from './idOutput';

/** One minus the group's alpha. */
const FADE = 'weasel_fade';
/** The group's color matrix less the identity, column-major, as GLSL's `mat4` takes it. */
const DELTA = 'weasel_colorDelta';
/** The color matrix's fifth column. */
const BIAS = 'weasel_colorBias';

/** The uniforms {@link withKitColor} adds, for a program to look up. */
export const KIT_COLOR_UNIFORMS = [FADE, DELTA, BIAS] as const;

/**
 * `source` with the group's color matrix and alpha applied to its output: on straight alpha and only where it
 * painted, as an isolated group's composite does, then faded. `source` as it was where it is not a shape
 * `wrappableFrag` takes.
 */
export function withKitColor(source: string): string {
  const shape = wrappableFrag(source);
  if (!shape || shape.frag.includes(FADE)) return source;
  const { color: c } = shape;
  const { frag, main } = renamedMain(shape.frag, 'weasel_kitMain');
  const m = freeName(frag, 'weasel_m');
  return `${frag}
uniform highp float ${FADE};
uniform highp mat4 ${DELTA};
uniform highp vec4 ${BIAS};
void main() {
  ${main}();
  if (${c}.a > 0.0 && (${DELTA} != mat4(0.0) || ${BIAS} != vec4(0.0))) {
    vec4 ${m} = clamp((mat4(1.0) + ${DELTA}) * vec4(${c}.rgb / ${c}.a, ${c}.a) + ${BIAS}, 0.0, 1.0);
    ${c} = vec4(${m}.rgb * ${m}.a, ${m}.a);
  }
  ${c} *= 1.0 - ${FADE};
}
`;
}

const DELTA_SCRATCH = new Float32Array(16);

/** Give `program` the group alpha and row-major 4×5 color matrix its output is mapped by, where it was wrapped. */
export function setKitColor(program: ShaderProgram, alpha: number, cm: Float32Array): void {
  if (program.has(FADE)) program.set1f(FADE, 1 - alpha);
  if (program.has(DELTA)) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) DELTA_SCRATCH[col * 4 + row] = cm[row * 5 + col] - (row === col ? 1 : 0);
    }
    program.set(DELTA, 'mat4', DELTA_SCRATCH);
  }
  if (program.has(BIAS)) program.set4f(BIAS, cm[4], cm[9], cm[14], cm[19]);
}
