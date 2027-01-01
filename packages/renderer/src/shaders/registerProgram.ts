/**
 * Public API for registering custom shader programs. Module-level state is
 * source strings only; each WeaselRenderer compiles them into its own
 * programRegistry, which keeps registration GL-context-agnostic.
 */

import { createExtensionRegistry, type ExtensionRegisterOptions, type ExtensionRegistry } from '@weasel-js/registry';
import { type TextureHandle } from '../textures/registerTexture';

export type { TextureHandle };

/** Opaque handle to a compiled custom shader program. */
export interface ShaderProgramHandle {
  readonly id: string;
}

/**
 * A value for one uniform in `ShaderDrawCommand.uniforms`.
 *
 * | TS type                 | GL call                              |
 * |-------------------------|--------------------------------------|
 * | number                  | uniform1f, uniform1iv (int), or uniform1uiv (uint) |
 * | [n, n]                  | uniform2fv, uniform2iv (ivec2), or uniform2uiv (uvec2) |
 * | [n, n, n]               | uniform3fv, uniform3iv (ivec3), or uniform3uiv (uvec3) |
 * | [n, n, n, n]            | uniform4fv, uniform4iv (ivec4), or uniform4uiv (uvec4) |
 * | Float32Array length 9   | uniformMatrix3fv (column-major)      |
 * | Float64Array            | as the Float32Array of its values    |
 * | Float32Array length 16  | uniformMatrix4fv (column-major)      |
 * | Int32Array length 1–4   | uniform1iv … uniform4iv              |
 * | Uint32Array length 1–4  | uniform1uiv … uniform4uiv            |
 * | TextureHandle           | bind to next tex unit + uniform1i    |
 *
 * Typed arrays carry their own type. An incompatible typed value throws in
 * development and is skipped in production.
 *
 * **Array uniforms.** Keyed by an array's bare name (`u_ripples` for
 * `uniform vec3 u_ripples[8]`), a flat `number[]`, `Float32Array`,
 * `Int32Array` or `Uint32Array` fills the array from slot 0 in one
 * `uniform*v` call chosen by the declared element type (`vec3` →
 * `uniform3fv`, `ivec2` → `uniform2iv`, `mat4` → `uniformMatrix4fv`, …).
 * A typed array must have a compatible element kind. A plain number array takes the declared kind.
 * Its length must be a whole number of elements (partial elements throw in development).
 * A shorter value fills the remaining slots with zeros. Extra elements are dropped with
 * a development warning at the linked active length on WebGL or the declared length on WebGPU. Per-slot
 * keys (`u_ripples[2]`) keep working and take the table above.
 */
export type ShaderUniform =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number]
  | readonly number[]
  | Float32Array
  | Float64Array
  | Int32Array
  | Uint32Array
  | TextureHandle;

/** A shading language a program's source can be written in: GLSL ES 3.0 for WebGL 2, WGSL for WebGPU. */
export type ShaderLanguage = 'glsl' | 'wgsl';

/** One language's stages of a program. No `vert` means the kit's default vertex shader.
 *  A whole WGSL module in `frag` declares its own vertex entry point and takes no `vert`. */
export interface ShaderSource {
  readonly vert?: string;
  readonly frag: string;
}

/**
 * A registered program's source, in one shading language or both. A backend
 * draws from its own language's and declines a program without one.
 *
 * A WGSL `frag` supplies `fn fragment(in: Varyings) -> vec4f`, and `vert`,
 * where set, `fn vertex(v: KitVertex) -> Varyings`; the kit's prelude
 * declares both types and the entry points (`gpu/webgpu/wgsl/customPrelude.ts`).
 * A `frag` containing a whole module with both `@vertex` and `@fragment`
 * entry points is compiled as is and takes no `vert`: passing one with it is an
 * error, and the program does not compile. Other sources must provide
 * `fn fragment`.
 */
export type ProgramSource =
  | { readonly glsl: ShaderSource; readonly wgsl?: ShaderSource }
  | { readonly glsl?: ShaderSource; readonly wgsl: ShaderSource };

/** The authored WGSL behind a generated paint program. */
export const authoredPaintWgsl = new WeakMap<ShaderSource, ShaderSource>();

/** A frozen copy of `source`, which a later write to the caller's objects cannot reach. */
export function snapshotSource({ glsl, wgsl }: ProgramSource): ProgramSource {
  return Object.freeze(glsl
    ? { glsl: Object.freeze({ ...glsl }), ...(wgsl && { wgsl: Object.freeze({ ...wgsl }) }) }
    : { wgsl: Object.freeze({ ...wgsl! }) });
}

/** Whether `a` and `b` hold the same source in every language. */
export function sameProgramSource(a: ProgramSource, b: ProgramSource): boolean {
  const same = (x?: ShaderSource, y?: ShaderSource) => x === y
    || (x !== undefined && y !== undefined && x.frag === y.frag && x.vert === y.vert);
  return same(a.glsl, b.glsl) && same(a.wgsl, b.wgsl);
}

/** Program sources by id. Registration follows `ExtensionRegistry`'s rules, with two sources the
 *  same when {@link sameProgramSource} says so. */
export type ProgramSourceRegistry = ExtensionRegistry<ProgramSource>;

const registry = createExtensionRegistry<ProgramSource>({ kind: 'shader program', same: sameProgramSource });
const registerSource = registry.register;
registry.register = (id, source, options) => registerSource(id, snapshotSource(source), options);

/** The source of every program registered on its own, keyed by program id; a paint kind's are in its own `programs`.
 *  `register` on it returns the release
 *  `registerProgram` does not. */
export const programSourceRegistry: ProgramSourceRegistry = registry;

/** @internal Test helper — do not call from product code. */
export function _resetProgramRegistryForTests(): void {
  registry.clear();
}

/** The source `registerProgram` registered under `id`, or `null` when nothing is. A paint kind's programs are its own:
 *  read them from `paintDrawKindRegistry.get(kind)?.programs`. */
export function getProgramSource(id: string): ProgramSource | null {
  return registry.get(id) ?? null;
}


/**
 * Register a custom shader program by id.
 *
 * `source` holds a GLSL program, a WGSL one, or both: each renderer compiles
 * its own backend's language and draws nothing for a program lacking it,
 * logging that once. Leave out `vert` to use the kit's default vertex shader
 * (recommended):
 *
 * ```ts
 * registerProgram('stripes', { glsl: { frag: STRIPES_GLSL } });
 * ```
 *
 * The kit's GLSL vertex shader exposes `v_uv`, `v_screen`, `v_world`
 * and `v_worldLocal` varyings plus `u_bounds`, `u_view`, `u_screenToLocal`, and
 * `u_worldOrigin` uniforms. Declare the kit uniforms your fragment shader reads
 * with the vertex shader's type and precision: `uniform highp vec4 u_bounds;`, or
 * without the qualifier under `precision highp float;`. A program declaring one
 * at any other precision does not link. The renderer supplies their values.
 * Far from the origin `v_world` is as coarse as any float32 that
 * size; `v_worldLocal` is the same point measured from `u_worldOrigin`, a
 * world point near the bounds, and stays exact, so a shader drawing detail
 * there reads it. For a periodic pattern, set the command’s `worldPeriod` and read
 * `u_worldPhase + v_worldLocal` (`kit.worldPhase + in.worldLocal` in WGSL).
 *
 * **`gl_FragCoord`** counts from the corner of whatever buffer the draw lands
 * in, which is not always the canvas's: a renderer confined to a tile of a
 * shared canvas, a group's effects and a retained layer's surface each move
 * it. A fragment shader reading it declares `uniform vec2 u_fragOrigin;` and
 * reads `gl_FragCoord.xy - u_fragOrigin`, the device pixel from the bottom
 * left of the renderer's own drawing buffer. A retained layer holding a
 * program that reads device-pixel components of `gl_FragCoord` without directly subtracting `u_fragOrigin` from each read is drawn
 * straight through rather than retained.
 *
 * **IMPORTANT — Premultiplied alpha:**
 * Your fragment shader MUST output premultiplied alpha:
 *   `outColor = vec4(rgb * a, a);`  ← correct
 *   `outColor = vec4(rgb, a);`      ← WRONG — over-brightens translucent regions
 *
 * The renderer blends premultiplied (`ONE, ONE_MINUS_SRC_ALPHA`) to match.
 * Opaque fragments (a=1) are unaffected; only fragments with a < 1 differ.
 *
 * **Re-registration** follows the same rules in development and production:
 * - The same source under an id already holding it is no change.
 * - A different source throws `ExtensionConflictError` unless `options.replace`
 *   is set, as a module re-registering its program on hot reload sets it. Every
 *   renderer that compiled the old source recompiles on its next frame and
 *   deletes the program it replaces; a `<Canvas shaders>` naming the id repaints
 *   to show it. If the new source fails to compile, the renderer logs the error
 *   once and keeps drawing the old one. WebGPU keeps the old program until
 *   the GPU accepts the new one in every state the old one is drawn in.
 *   Use `WeaselRenderer.registerProgramAsync()` to start compilation and wait
 *   for the result while rendering is paused.
 * - The registration lasts for the module's lifetime. To remove it later,
 *   register through `programSourceRegistry.register`, which returns the release.
 *
 * Nothing compiles here, and nothing checks the source against a backend. A
 * renderer compiles the source the first time it draws with it and reports a
 * failure to the console, drawing nothing for that command, as it does for a
 * program with no source in its backend's language. Only
 * `WeaselRenderer.registerProgram()`, compiling ahead of the draw, throws: at
 * once for a missing registration or a missing source for its backend, and
 * `ShaderCompileError` for a GLSL failure. WGSL compilation failures are logged
 * asynchronously; `registerProgramAsync` rejects with them.
 */
export function registerProgram(id: string, source: ProgramSource, options?: ExtensionRegisterOptions): ShaderProgramHandle {
  if (!source.glsl && !source.wgsl) {
    throw new Error(`weasel registerProgram: program "${id}" has no source; pass \`glsl\`, \`wgsl\` or both.`);
  }
  registry.register(id, source, options);
  return { id };
}
