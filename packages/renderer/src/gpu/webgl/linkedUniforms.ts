import { samplerSlot } from '../samplerIndex';
/** What a program's link reports of its uniforms. */
import type { UniformDeclaration } from '../uniformTypes';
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

/** Each active uniform's declaration, by the name the link reports, an array's by its base and its elements too. */
export class LinkedDeclarations {
  private readonly byName = new Map<string, UniformDeclaration & { readonly size: number }>();

  add({ name, size }: WebGLActiveInfo, type: string): void {
    // GL names every array, one of a single element too, by its first element.
    const array = name.endsWith('[0]');
    this.byName.set(name, { type, array, size });
    if (array) this.byName.set(name.slice(0, -3), { type, array, size });
  }

  /** What `name` is declared as; for an element (`u_a[2]`), its array's, where the array reaches that far. */
  get(name: string): UniformDeclaration | undefined {
    const exact = this.byName.get(name);
    if (exact) return exact;
    const { base, element } = samplerSlot(name);
    const declaration = this.byName.get(base);
    return element !== undefined && declaration?.array && element < declaration.size ? declaration : undefined;
  }
}
