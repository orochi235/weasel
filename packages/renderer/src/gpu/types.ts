/**
 * The GPU layer the renderer's draw code is written against, once, for every
 * backend: draw-time state rather than a state machine, explicit passes, and
 * resources as opaque handles. `gpu/webgl/` implements it over WebGL2.
 *
 * Rects (viewport, scissor, read and resolve rects) count target pixels from
 * the bottom-left corner, as GL does; a backend whose targets run top-down
 * flips them against the target's height.
 */
import type { BlendFactors } from '../effects/compositeOp';
import type { Rect } from '@weasel-js/geom';

/** A rect of a target, in its pixels from its bottom-left corner. */
export type GpuRect = Readonly<Rect>;

/** How a texture is filtered: the nearest texel, or a blend of the nearest four. */
export type GpuFilter = 'nearest' | 'linear';
/** What a texture coordinate outside 0–1 samples: the edge texel, or the texture tiled. */
export type GpuWrap = 'clamp' | 'repeat';

/** How a texture is sampled. `min` filters within a level, and `mipmap` blends between the nearest two on
 *  minification (GL's `NEAREST_MIPMAP_LINEAR` or `LINEAR_MIPMAP_LINEAR`). `mipmap` may be set at any time: level 0
 *  alone is sampled until `generateMipmaps` runs, and again once a write drops the levels it made. */
export interface GpuSampling {
  readonly min: GpuFilter;
  readonly mag: GpuFilter;
  readonly mipmap?: boolean;
  /** Maximum anisotropic sample ratio for a linearly filtered mipmapped texture. */
  readonly anisotropy?: number;
  readonly wrapS: GpuWrap;
  readonly wrapT: GpuWrap;
}

/** A texture's texel format: four 8-bit normalized channels, or one. */
export type GpuTextureFormat = 'rgba8' | 'r8';

/** A texture source the browser decodes. */
export type GpuImageSource = ImageBitmap | ImageData | HTMLCanvasElement | HTMLImageElement;

/** A texture. Opaque: only the backend that made it reads it. */
export interface GpuTexture {
  readonly kind: 'texture';
}

/** A vertex or index buffer. */
export interface GpuBuffer<K extends 'vertex' | 'index' = 'vertex' | 'index'> {
  readonly kind: K;
}

/** One float attribute of a vertex buffer, at the location the program links it to. */
export interface GpuVertexAttribute {
  readonly location: number;
  readonly components: 1 | 2 | 3 | 4;
  /** Bytes from the start of the vertex. */
  readonly offset: number;
}

/** One vertex buffer of a geometry, and the attributes read from each vertex in it. */
export interface GpuVertexBufferLayout {
  readonly buffer: GpuBuffer<'vertex'>;
  /** Bytes per vertex; 0 for its attributes packed end to end, up to the
   *  furthest byte any of them reads. */
  readonly stride: number;
  readonly attributes: readonly GpuVertexAttribute[];
  /** Whether the buffer advances per vertex or per instance. Default `'vertex'`. */
  readonly step?: 'vertex' | 'instance';
}

/** The integer type an index buffer holds. `uint16` addresses vertices 0 to 65534: WebGL2 reads 65535 as a primitive
 *  restart, so a mesh needing that vertex uses `uint32`, and a `Uint16Array` holding 65535 is refused, with a
 *  `RangeError`, wherever an index buffer is given one. Indices sent through any other view are not checked. */
export type GpuIndexFormat = 'uint16' | 'uint32';

/** Vertex buffers and an index buffer, bound together for a draw. */
export interface GpuGeometryDesc {
  readonly vertexBuffers: readonly GpuVertexBufferLayout[];
  readonly indexBuffer: GpuBuffer<'index'>;
  readonly indexFormat: GpuIndexFormat;
}

/** Geometry `createGeometry` made from a {@link GpuGeometryDesc}. Opaque: only the backend
 *  that made it reads it. */
export interface GpuGeometry {
  readonly kind: 'geometry';
  readonly indexFormat: GpuIndexFormat;
}

/** What a render target holds beside its color. */
export interface GpuTargetDesc {
  readonly width: number;
  readonly height: number;
  /** Requested samples per pixel. A request of 0 or 1 is single-sampled. The backend
   *  may allocate a different count; read the target's samples for the actual count.
   *  A multisampled target's color can only be resolved. */
  readonly samples?: number;
  /** A stencil attachment: clips and even-odd fills need one. */
  readonly stencil?: boolean;
  /** A second color attachment the pick ids are drawn to; single-sampled
   *  targets only, and `createTarget` throws for a multisampled one. */
  readonly ids?: boolean;
  /** How the color texture samples, for a single-sampled target. */
  readonly filter?: GpuFilter;
  /** Color with no alpha channel, whose alpha blending and sampling read as 1 whatever is drawn, as an opaque
   *  canvas's does: an id frame over one draws into such a target. Single-sampled WebGL targets only; WebGPU,
   *  whose canvas always has alpha, throws. */
  readonly opaque?: boolean;
}

/** An offscreen render target. `null` in a pass names the canvas. */
export interface GpuTarget {
  readonly kind: 'target';
  readonly width: number;
  readonly height: number;
  readonly samples: number;
  /** The color, for a single-sampled target. */
  readonly color: GpuTexture | null;
  /** The id attachment, for a target made with `ids`. */
  readonly ids: GpuTexture | null;
  /** GPU memory it holds now, every attachment and any copy a resolve made. */
  readonly bytes: number;
}

/** A pass: where it draws, and what it starts from. */
export interface GpuPassDesc {
  readonly target: GpuTarget | null;
  /** Where clip space lands, in whole pixels: truncated and copied as `scissor` is, on every backend. A draw whose
   *  viewport, scissor and target share no pixel is not issued. */
  readonly viewport: GpuRect;
  /** Fragments outside are dropped, and a clear clears only inside. Applied in whole pixels: `x`, `y`, `width` and
   *  `height` are each truncated toward zero, in this bottom-left space, before anything else reads them, as GL
   *  does on every backend. The device keeps its own copy, so moving the rect afterwards changes nothing. */
  readonly scissor?: GpuRect | null;
  /** Cleared on entry, inside the scissor: the color to transparent black, the stencil to 0. `color` also clears
   *  the id attachment, on a target that has one, to zero (no id); to keep the ids, load the pass and draw over the
   *  color with `ids: false`. Absent, the pass loads what the target holds. */
  readonly clear?: { readonly color?: boolean; readonly stencil?: boolean };
}

/** When a fragment passes the stencil test: always, or where the stencil equals `ref` under
 *  `readMask`. */
export type GpuStencilCompare = 'always' | 'equal';
/** What a passing fragment writes to the stencil, under `writeMask`: nothing, `ref`, the
 *  bitwise inverse of what is there, or 0. */
export type GpuStencilOp = 'keep' | 'replace' | 'invert' | 'zero';

/** The stencil a draw tests and writes. Fail and depth-fail always keep. */
export interface GpuStencilState {
  readonly compare: GpuStencilCompare;
  readonly ref: number;
  readonly readMask: number;
  readonly writeMask: number;
  readonly pass: GpuStencilOp;
}

/** Everything a draw is drawn under besides its uniforms, textures and geometry. */
export interface GpuDrawState {
  readonly program: GpuProgram;
  /** `null` writes the source over the destination unblended. */
  readonly blend: BlendFactors | null;
  /** Whether color attachment 0 is written. */
  readonly colorWrite: boolean;
  /** `null` neither tests nor writes the stencil. */
  readonly stencil: GpuStencilState | null;
  /** Whether the id attachment is written, on a target that has one. */
  readonly ids: boolean;
}

/** A uniform's element type, as GLSL names it. WebGL accepts `bool` and `bvecN` writes to GLSL boolean uniforms.
 *  WGSL has no boolean uniform declarations and rejects these writes. Use `uint` or `uvecN` for shared flags. */
export type GpuUniformType =
  | 'float' | 'vec2' | 'vec3' | 'vec4'
  | 'int' | 'ivec2' | 'ivec3' | 'ivec4'
  | 'uint' | 'uvec2' | 'uvec3' | 'uvec4'
  | 'bool' | 'bvec2' | 'bvec3' | 'bvec4'
  | 'mat2' | 'mat3' | 'mat4' | 'mat2x2' | 'mat3x3' | 'mat4x4'
  | 'mat2x3' | 'mat2x4' | 'mat3x2' | 'mat3x4' | 'mat4x2' | 'mat4x3';

/** An array uniform: its element type and length (active on WebGL for reflected programs, declared on WebGPU). */
export interface GpuUniformArray {
  readonly type: string;
  /** Number of elements of `type` in the flat input. */
  readonly size: number;
}

/** The values `GpuProgram.set` uploads: a typed array, or plain numbers. */
export type GpuUniformData = Float32Array | Int32Array | Uint32Array | readonly number[];

/**
 * A linked program and the values it holds. Uniforms and textures are set by
 * name and kept by the program until set again, as GL keeps them; a name the
 * program does not declare is ignored.
 */
export interface GpuProgram {
  /** The backend has rejected the program and will decline its draws. */
  readonly refused?: boolean;
  readonly kind: 'program';
  /** True in GLSL when the pick output was injected or the linker reports `u_weaselId`, and in WGSL when
   *  reflection finds `u_weaselId`. A WGSL module supplies its own pick output. */
  readonly writesIds: boolean;
  /** Authorize writes by name unless uniform reflection already covers them. A base name or its `[0]` spelling
   *  authorizes the whole uniform. A nonzero index authorizes only that element and its members. Sampler writes
   *  use the effective slot, whether supplied in the name or as the index argument. */
  lookupUniforms(names: readonly string[]): void;
  lookupUniformArrays(decls: ReadonlyMap<string, { type: string; size: number }>): void;
  lookupAttributes(names: readonly string[]): void;
  /** Whether `name` is a uniform the program declares and was looked up. */
  has(name: string): boolean;
  array(name: string): GpuUniformArray | undefined;
  /** The location the program links attribute `name` to. */
  attribute(name: string): number | undefined;
  set1f(name: string, x: number): void;
  set2f(name: string, x: number, y: number): void;
  set4f(name: string, x: number, y: number, z: number, w: number): void;
  set1i(name: string, x: number): void;
  /** `data` as `type`, all of it or `count` of its numbers from `offset`
   *  (numbers, not elements of `type`), written from the uniform's start. The range must fit in
   *  `data` and contain whole elements, or the write throws `RangeError`. `type` must be the uniform's declared
   *  element type (`uniformType`; `mat3` and `mat3x3` alike, an array or a single-member struct by its element, and a
   *  `bool` or `bvecN` also taking the int, uint or float type of its width), or the write throws `TypeError` and
   *  changes nothing, on both backends; where the backend cannot report the declaration, it is not checked. A
   *  matrix is column-major. Elements outside the lookup are left unchanged. For flags shared with WGSL, declare unsigned integer storage in WGSL and write
   *  `uint` or `uvecN` to both backends. */
  set(name: string, type: GpuUniformType, data: GpuUniformData, offset?: number, count?: number): void;
  /** The element type the program declares for uniform `name`, as GLSL names it: an array's element for the array
   *  or one of its elements, a single-member struct's member. `undefined` for a name it does not declare, or where
   *  the backend cannot say (a WebGL stub reporting no uniforms). */
  uniformType?(name: string): string | undefined;
  /** The only setter for samplers. `index` names an element of a sampler array. */
  setTexture(name: string, texture: GpuTexture | null, index?: number): void;
  /** Whether compilation has completed and its result is known, asked without waiting. On WebGPU, the GPU has also
   *  answered for every pipeline made to draw it so far, so drawing it in a new state may make this false again. */
  ready(): boolean;
  /** Throw `ShaderCompileError` for a known compilation failure. WebGL waits for compilation first. WebGPU cannot
   *  wait: before `ready()` it returns as if the program compiled, and a failure found later is logged. Await
   *  `settled()` for a conclusive result on either backend. */
  settle(): void;
  /** Resolve once compilation has completed, rejecting with the `ShaderCompileError` `settle()` would throw. A
   *  program held in trial (`GpuDevice.holdInTrial`) also waits for the GPU's answer in every state its predecessor
   *  draws in, the predecessor's own unanswered ones included, so a refusal there rejects here; that wait needs no
   *  frame drawn. Ending the trial resolves the wait. Deleting the program while its trial is held still reports
   *  its failure. */
  settled(): Promise<void>;
}

/** A program's source in each language a backend can compile. WGSL is one
 *  whole module, entry points and all.
 *
 *  Every texture here is a normalized 2D one (`GpuTextureFormat`), so a GLSL program samples only through `sampler2D`:
 *  one using an integer, shadow, 3D, cube or array sampler fails with a `ShaderCompileError` of stage `'link'`. A
 *  sampler declared and never used does not count. */
export type GpuProgramSource =
  | { readonly glsl: { readonly vert: string; readonly frag: string }; readonly wgsl?: string }
  | { readonly glsl?: { readonly vert: string; readonly frag: string }; readonly wgsl: string };

/** What `createProgram` takes beside the source. */
export interface GpuProgramOptions {
  /** Inject the pick ID output into GLSL (default `true`). With `false`, GLSL can declare `u_weaselId`
   *  and write pick IDs itself. WGSL modules supply their own pick output. A draw can enable the attachment
   *  explicitly with `GpuDrawState.ids`. */
  readonly ids?: boolean;
  /** Map the color a GLSL fragment shader writes by the group's alpha and color matrix (`shaders/kitColor.ts`), for
   *  a custom program; a WGSL one maps it in its prelude. Default `false`. */
  readonly kitColor?: boolean;
  /** Discover writable GLSL uniforms after linking. */
  readonly reflectUniforms?: boolean;
  /** The locations the source's own `layout(location = N)` qualifiers give its attributes, by name.
   *  `attribute` answers these without waiting for a link still running in the background. */
  readonly attributes?: Readonly<Record<string, number>>;
}

/** What a device reports of itself and its canvas target. */
export interface GpuLimits {
  /** Largest buffer allocation in bytes, where the backend reports a limit. */
  readonly maxBufferSize?: number;
  /** `MAX_TEXTURE_SIZE`, as the backend reports it; `undefined` where it
   *  reports nothing usable. */
  readonly maxTextureSize: number | undefined;
  /** Anisotropic filtering ratio supported by the device, or 1 for isotropic sampling. */
  readonly maxAnisotropy?: number;
  /** Largest side of a render target with a stencil attachment. */
  readonly maxRenderTargetSize?: number;
  /** Samples a pixel of the canvas target; `undefined` where it reports none. */
  readonly samples: number | undefined;
  /** Whether the canvas target has a stencil buffer; `undefined` unknown. */
  readonly stencil: boolean | undefined;
  /**
   * Whether a pixel center lying on a horizontal edge is drawn by the shape above that edge, in the bottom-left
   * space rects here are in. WebGL's rasterizers give it to that side, as unset means; WebGPU's top-left rule gives it
   * to the shape below.
   */
  readonly horizontalTieUp?: boolean;
  /** Whether the canvas target has no alpha (a WebGL context made with `alpha: false`), so destination alpha reads
   *  1 there; absent or `undefined`, as for a stub that cannot answer, counts as not. */
  readonly opaqueCanvas?: boolean;
}

/** How often a buffer's contents are rewritten: once, or often (GL's `STATIC_DRAW` and
 *  `DYNAMIC_DRAW`). */
export type GpuBufferUsage = 'static' | 'dynamic';

/** A texture's pixels, whole: from a decoded image, or tightly packed bytes.
 *  `premultiply` says what the texture holds, premultiplied or straight texels,
 *  whichever the source holds; packed bytes are stored as they are.
 *  `bitmapAlpha` says what an `ImageBitmap` source holds, the `premultiplyAlpha` it
 *  was made with, when its maker knows. WebGL cannot learn it, so without it a
 *  bitmap goes through a 2D canvas, which keeps premultiplied 8-bit texels: a
 *  straight upload loses color where alpha is low. Told, WebGL uploads a bitmap
 *  that already holds what the texture should exactly as held. */
export type GpuTextureData =
  | {
    readonly source: GpuImageSource;
    readonly premultiply: boolean;
    readonly bitmapAlpha?: 'straight' | 'premultiplied';
  }
  | { readonly width: number; readonly height: number; readonly data: ArrayBufferView | null };

/** The backend. Everything it hands out is valid until the device's context
 *  is lost; the renderer rebuilds its resources on restore. */
export interface GpuDevice {
  /** The language the backend compiles programs from. */
  readonly language: 'glsl' | 'wgsl';
  /** Whether a program compiles in the background after `createProgram` returns, so starting one before it
   *  is needed takes its compile off the frame that first draws with it. */
  readonly compilesInBackground: boolean;
  readonly limits: GpuLimits;
  isContextLost(): boolean;
  /** Discard preserved canvas contents after writing its backing dimensions, even if the size is unchanged. */
  canvasResized(): void;
  /** The canvas target's size in pixels. */
  canvasSize(): { readonly width: number; readonly height: number };
  /** Put the device in its frame-start state, forgetting anything it believed
   *  about state some other user of the context may have changed. */
  beginFrame(): void;

  createProgram(source: GpuProgramSource, options?: GpuProgramOptions): GpuProgram;
  deleteProgram(program: GpuProgram): void;
  /** Hold `candidate` in trial to take over from `predecessor`: until the trial ends with `null`, its `ready()` waits
   *  for the GPU's answer in every state `predecessor` draws in, its `settle()` throws a refusal in any, which the
   *  program does not log, and its `settled()` resolves only once every such answer is in, rejecting with that
   *  refusal. Absent where `settle()` alone already answers whether a program draws. */
  holdInTrial?(candidate: GpuProgram, predecessor: GpuProgram | null): void;

  createBuffer<K extends GpuBuffer['kind']>(kind: K, init: number | ArrayBufferView, usage: GpuBufferUsage): GpuBuffer<K>;
  /** Respecify the whole buffer: `init` bytes of nothing, or this data. */
  resizeBuffer(buffer: GpuBuffer, init: number | ArrayBufferView, usage: GpuBufferUsage): void;
  /** Write `length` elements of `data` from `srcOffset` at `dstByteOffset`. The length defaults to the
   *  remainder of `data` after `srcOffset`. Both count elements of a typed array or bytes of a `DataView`.
   *  A range outside `data` throws `RangeError`. WebGPU throws on a write that does not start
   *  on a multiple of 4 bytes, or that ends off one before the buffer's end. */
  writeBuffer(buffer: GpuBuffer, dstByteOffset: number, data: ArrayBufferView, srcOffset?: number, length?: number): void;
  deleteBuffer(buffer: GpuBuffer): void;
  createGeometry(desc: GpuGeometryDesc): GpuGeometry;
  deleteGeometry(geometry: GpuGeometry): void;

  /** Throws a `RangeError` for insufficient packed data or a side past `limits.maxTextureSize`. */
  createTexture(format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData): GpuTexture;
  /** Replace the whole texture's pixels. Throws a `RangeError`, the texture keeping what it held, for insufficient
   *  packed data, a side past `limits.maxTextureSize`, or a resize of a target attachment. */
  writeTexture(texture: GpuTexture, data: GpuTextureData): void;
  /** Patch `width × height` texels at `x, y` from tightly packed bytes. Throws a `RangeError` for a patch past the
   *  texture or bytes too few for it. */
  writeSubTexture(texture: GpuTexture, x: number, y: number, width: number, height: number, data: ArrayBufferView): void;
  generateMipmaps(texture: GpuTexture): void;
  setSampling(texture: GpuTexture, sampling: Partial<GpuSampling>): void;
  deleteTexture(texture: GpuTexture): void;

  createTarget(desc: GpuTargetDesc): GpuTarget;
  deleteTarget(target: GpuTarget): void;

  /** Start drawing into a target. Passes do not nest: end one before the next. */
  beginPass(desc: GpuPassDesc): void;
  endPass(): void;
  /** Restore shared canvas framebuffer state after offscreen drawing. */
  restoreCanvasBinding?(desc: Pick<GpuPassDesc, 'viewport' | 'scissor'>): void;
  /** Replace the pass's viewport, applied as `GpuPassDesc.viewport` is. */
  setViewport(rect: GpuRect): void;
  /** Replace the pass's scissor, applied as `GpuPassDesc.scissor` is. */
  setScissor(rect: GpuRect | null): void;
  /** Zero the stencil bits `mask` holds, inside the scissor. */
  clearStencilBits(mask: number): void;
  /** Draw `count` indices of `geometry` from `firstIndex`, as triangles, `instances` times
   *  (once by default), the buffers whose `step` is `'instance'` advancing once an instance.
   *  Answers whether it issued the draw: false where the backend declined it (a refused
   *  program or pipeline, a skipped pass, nothing to draw). */
  draw(state: GpuDrawState, geometry: GpuGeometry, count: number, firstIndex?: number, instances?: number): boolean;

  /** Copy the bottom-left `width × height` of `source` into single-sampled `dest` at `x, y`.
   *  Truncates coordinates and dimensions toward zero before clipping to the targets.
   *  Supports either a multisampled resolve or a single-sampled color copy between distinct targets.
   *  A multisampled source's color is undefined until a pass clears it. Call outside a pass. */
  resolve(source: GpuTarget, dest: GpuTarget, width: number, height: number, x: number, y: number): void;
  /** The id attachment's RGBA8 texels inside `rect`, rows bottom-up; zeros, no id, for a target without one. */
  readIds(target: GpuTarget, rect: GpuRect): Promise<Uint8Array>;
  /** `readIds` answered at once, where the backend can. */
  readonly readIdsSync?: (target: GpuTarget, rect: GpuRect) => Uint8Array;
  /** The canvas's RGBA8 pixels inside `rect` as the last frame left them,
   *  premultiplied, rows bottom-up. */
  readCanvas(rect: GpuRect): Promise<Uint8Array>;
  /** `readCanvas` answered at once, where the backend can. */
  readonly readCanvasSync?: (rect: GpuRect) => Uint8Array;
  /** Free what the device holds of its own, once the last renderer drawing
   *  through it is done. A renderer calls it once, from its own `dispose`. */
  dispose?(): void;
}
