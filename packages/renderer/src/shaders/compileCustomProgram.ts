import type { GpuDevice } from '../gpu/types';
import type { ShaderProgram } from './ShaderProgram';
import { CUSTOM_ATTRIBUTES, CUSTOM_VERT_SRC } from './customPrelude';
import { programName, type ProgramKey } from './kindPrograms';
import { programSourceOf, subscribeProgramSources } from './programSources';
import { sameProgramSource, type ProgramSource } from './registerProgram';
import { wgslModuleOf } from '../gpu/webgpu/wgsl/customPrelude';
import { wgslUniformNames } from '../gpu/webgpu/wgslNames';


/** Compile a registered program's source on `gpu`, with every uniform
 *  location and array base it may be written through. */
export function compileCustomProgram(gpu: GpuDevice, key: ProgramKey, src: ProgramSource): ShaderProgram {
  if (gpu.language === 'wgsl') {
    if (!src.wgsl) throw new MissingSourceError(key, 'wgsl');
    const module = wgslModuleOf(src.wgsl);
    const program = gpu.createProgram({ wgsl: module });
    program.lookupUniforms(wgslUniformNames(module));
    return program;
  }
  if (!src.glsl) throw new MissingSourceError(key, 'glsl');
  const { frag } = src.glsl;
  const vertSrc = src.glsl.vert ?? CUSTOM_VERT_SRC;
  const program = gpu.createProgram({ glsl: { vert: vertSrc, frag } }, { kitColor: true, reflectUniforms: true });
  program.lookupAttributes(CUSTOM_ATTRIBUTES);
  // Waited for here, so a source that fails is declined at registration and not at its first draw.
  program.settle();
  return program;
}

/** Thrown for a program registered without the language its renderer's
 *  backend compiles, which that renderer cannot draw. */
export class MissingSourceError extends Error {
  constructor(key: ProgramKey, language: 'glsl' | 'wgsl') {
    super(language === 'glsl'
      ? `weasel: program ${programName(key)} has no GLSL source, so the WebGL renderer cannot draw it; `
        + 'register it with `glsl` as well as `wgsl`.'
      : `weasel: program ${programName(key)} has no WGSL source, so the WebGPU renderer cannot draw it; `
        + 'register it with `wgsl` as well as `glsl`.');
  }
}

export async function settleRegisteredSource(key: ProgramKey, src: ProgramSource, settled: () => Promise<void>): Promise<void> {
  const current = (): boolean => {
    const registered = programSourceOf(key);
    return registered !== null && sameProgramSource(src, registered);
  };
  if (!current()) return;
  let unsubscribe: (() => void) | undefined;
  const canceled = new Promise<void>((resolve) => {
    const check = () => { if (!current()) resolve(); };
    unsubscribe = subscribeProgramSources(check);
    check();
  });
  try {
    await Promise.race([canceled, settled()]);
  } catch (error) {
    if (current()) throw error;
  } finally {
    unsubscribe?.();
  }
}
