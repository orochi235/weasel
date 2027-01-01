import { getOwn } from '@weasel-js/registry';
import { restrictedUniformRun, uniformLookedUp, writeAuthorizedSlots } from '../samplerIndex';
import type { GpuUniformArray, GpuUniformData, GpuUniformType } from '../types';
import { writeWrapper, type UniformWrapper } from './uniformWrappers';
import { setUniformData } from './uniformUpload';
import { UNIFORM_COMPONENTS } from '../uniformTypes';

interface GlArray extends GpuUniformArray {
  readonly location: WebGLUniformLocation;
}

export class UniformLocations {
  wrappers = new Map<string, UniformWrapper>();
  readonly arrays = new Map<string, GlArray>();
  private readonly lookups = new Set<string>();
  private readonly locations = new Map<string, WebGLUniformLocation | null>();

  constructor(private readonly reflect: boolean) {}

  authorized(name: string): boolean {
    return this.reflect || uniformLookedUp(name, (part) => this.lookups.has(part));
  }

  lookup(gl: WebGL2RenderingContext, program: WebGLProgram, name: string): void {
    this.lookups.add(name);
    this.find(gl, program, name);
  }

  lookupArray(gl: WebGL2RenderingContext, program: WebGLProgram, name: string, array: GpuUniformArray): void {
    this.lookups.add(name);
    const location = this.find(gl, program, `${name}[0]`);
    if (location !== undefined) this.arrays.set(name, { ...array, location });
  }

  record(name: string, location: WebGLUniformLocation): void {
    this.locations.set(name, location);
  }

  write(
    gl: WebGL2RenderingContext, program: WebGLProgram | null, name: string, location: WebGLUniformLocation,
    type: GpuUniformType, data: GpuUniformData, offset: number | undefined, length: number,
  ): void {
    const wrapper = this.wrappers.get(name);
    if (name.endsWith(']') && !this.reflect) {
      const width = (wrapper?.size ?? 1) * getOwn(UNIFORM_COMPONENTS, type)!;
      if (length > width) {
        const authorized = (slot: string) => this.authorized(slot);
        const run = restrictedUniformRun(name, authorized);
        if (run) {
          writeAuthorizedSlots(run, offset ?? 0, length, width, authorized, (slot, from, count) => {
            const loc = this.find(gl, program, slot);
            if (loc !== undefined) writeAt(gl, this.wrappers.get(slot), loc, type, data, from, count);
          });
          return;
        }
      }
    }
    writeAt(gl, wrapper, location, type, data, offset, length);
  }

  find(gl: WebGL2RenderingContext, program: WebGLProgram | null, name: string): WebGLUniformLocation | undefined {
    const wrapper = this.wrappers.get(name);
    if (wrapper) return wrapper.locations.get(0) ?? wrapper.locations.values().next().value;
    const known = this.arrays.get(name)?.location ?? this.locations.get(name);
    if (known !== undefined || !program) return known ?? undefined;
    const queried = gl.getUniformLocation(program, name);
    this.locations.set(name, queried);
    return queried ?? undefined;
  }
}


function writeAt(
  gl: WebGL2RenderingContext, wrapper: UniformWrapper | undefined, location: WebGLUniformLocation,
  type: GpuUniformType, data: GpuUniformData, offset: number | undefined, length: number,
): void {
  if (wrapper) writeWrapper(gl, wrapper, type, data, offset ?? 0, length);
  else setUniformData(gl, location, type, data, offset, length);
}
