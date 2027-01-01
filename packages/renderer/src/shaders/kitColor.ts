/**
 * The group's alpha and color matrix, applied to what a custom program paints.
 *
 * A consumer's fragment shader knows nothing of the group it draws in, so the kit wraps it, as the id output does
 * (`idOutput.ts`): its `main` is renamed and called from one that maps the color it wrote. The alpha uniform's second component marks the mapping as set. Unset mappings leave the shader's color alone.
 */
import { glslNames } from './glslSource';
import { kitColorUniform } from './kitUniforms';
import type { ShaderProgram } from './ShaderProgram';
import { freeName, wrappableFrag } from './idOutput';

/** Group alpha and a flag indicating whether the mapping is set. */
const ALPHA = 'weasel_colorAlpha';
/** The group's column-major color matrix. */
const MATRIX = 'weasel_colorMatrix';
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
  const alpha = freeName(names, ALPHA);
  const matrix = freeName(names, MATRIX);
  const bias = freeName(names, BIAS);
  const unit = freeName(names, 'weasel_unit');
  return {
    uniforms: new Map([[ALPHA, alpha], [MATRIX, matrix], [BIAS, bias]]),
    frag: append(`uniform highp vec2 ${alpha};
uniform highp mat4 ${matrix};
uniform highp vec4 ${bias};
highp float ${unit}(highp float x) { return x < 0.0 ? 0.0 : (x > 1.0 ? 1.0 : x); }
void main() {
  ${main}();
  if (${alpha}.y == 0.0) return;
  if (${c}.a > 0.0 && (${matrix} != mat4(1.0) || ${bias} != vec4(0.0))) {
    highp vec4 ${m} = ${matrix} * vec4(${c}.rgb / ${c}.a, ${c}.a) + ${bias};
    ${m} = vec4(${unit}(${m}.r), ${unit}(${m}.g), ${unit}(${m}.b), ${unit}(${m}.a));
    ${c} = vec4(${m}.rgb * ${m}.a, ${m}.a);
  }
  ${c} *= ${alpha}.x;
}
`),
  };
}

const MATRIX_SCRATCH = new Float32Array(16);

/** Give `program` the group alpha and row-major 4×5 color matrix its output is mapped by, where it was wrapped. */
export function setKitColor(program: ShaderProgram, alpha: number, cm: Float32Array): void {
  const groupAlpha = kitColorUniform(program, ALPHA);
  const matrix = kitColorUniform(program, MATRIX);
  const bias = kitColorUniform(program, BIAS);
  if (groupAlpha !== null && program.has(groupAlpha)) program.set2f(groupAlpha, alpha, 1);
  if (matrix !== null && program.has(matrix)) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) MATRIX_SCRATCH[col * 4 + row] = cm[row * 5 + col];
    }
    program.set(matrix, 'mat4', MATRIX_SCRATCH);
  }
  if (bias !== null && program.has(bias)) program.set4f(bias, cm[4], cm[9], cm[14], cm[19]);
}
