import { uniformLookedUp } from '../samplerIndex';
import type { GpuUniformArray } from '../types';
import type { UniformWrapper } from './uniformWrappers';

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
