/** The types a paint kind's draw half is written against: `paintKinds.ts` registers them. */

import type { ColorRamp, Paint, PaintUnits } from '@weasel-js/paint';
import type { GlMat3, Rect } from '@weasel-js/geom';
import type { GpuTexture } from './gpu/types';
import type { ShaderSource, ShaderUniform } from './shaders/registerProgram';

/** A texture a paint kind made through {@link PaintBindContext.createTexture},
 *  or the ramp atlas {@link PaintBindContext.ramp} hands back. Opaque: only
 *  the renderer reads it. */
export type PaintTexture = GpuTexture;

/** A uniform value a paint kind hands back: anything a shader command's
 *  `uniforms` take, or a {@link PaintTexture}. */
export type PaintUniform = ShaderUniform | PaintTexture;

/** What a paint kind's `bind` hands back: the program to draw with and the
 *  uniforms to draw it under, by name. The renderer binds them on whichever
 *  backend it runs, and sends `u_proj`, `u_model` and `u_origin` itself. */
export interface PaintBinding {
  /** A program the kind declares: a key of its `programs`, else an id its
   *  `registeredPrograms` lists. The renderer declines a binding naming any
   *  other, and development warns once. */
  readonly program: string;
  /** Omitted custom uniforms read as zero, and omitted samplers are unset. */
  readonly uniforms?: Readonly<Record<string, PaintUniform>>;
}

/**
 * The lifetime a paint kind's GPU state belongs to: one renderer on one live
 * context. The object itself is the key — a kind caches textures in a
 * `WeakMap` on it, so two renderers sharing a context never trade them — and
 * `onRelease` is where it frees them.
 */
export interface PaintResources {
  /** Run `release` once, when this lifetime ends: the renderer is disposed, or
   *  its context was lost and restored. Free every texture made under it
   *  there. */
  onRelease(release: () => void): void;
}

/**
 * The renderer surface a paint kind binds against, narrowed to what a paint
 * needs. The full `DrawContext` is not consumer surface.
 */
export interface PaintBindContext {
  /** The group alpha this draw inherits — multiply it into the paint's own. */
  readonly alpha: number;
  /**
   * `u_worldInv` for a paint declaring `units` — the inverse of the transform
   * from the paint's space to the frame the geometry arrives in. Paired with
   * the vertex shader's `v_world` varying this is *the* paint-space
   * convention; it is not gradient-specific.
   *
   * `about`, a point in that space, is where `v_world` measures from: the
   * paint's own anchor, such as a bake's corner. Subtracted in doubles, it is
   * what keeps a paint exact far from the origin, where a float32 paint-space
   * point is coarser than a pixel.
   *
   * `null` when that space has no inverse — a transform or view that flattens
   * an axis. Nothing the paint draws there means anything, so `bind` should
   * return `null` and draw nothing.
   */
  spaceInverse(units: PaintUnits | undefined, about?: { readonly x: number; readonly y: number }): GlMat3 | null;
  /**
   * The transform from the space `units` names to device pixels of the target
   * this draw lands in — screen pixels times the pixel ratio on screen, output
   * pixels in a headless render. It is what a paint baking a texture measures
   * its resolution against. `null` where `spaceInverse` is.
   */
  spaceToDevice(units: PaintUnits | undefined): GlMat3 | null;
  /** The largest texture side this context accepts, `MAX_TEXTURE_SIZE`. */
  readonly maxTextureSize: number;
  /** The lifetime GPU state made for this draw belongs to. Stable across the
   *  frames of one renderer, so it is the key for a kind's texture cache. */
  readonly resources: PaintResources;
  /**
   * Write a ramp to the frame's ramp atlas and return the atlas and the
   * ramp's own row in it. A shader reads it
   * through `rampColor(atlas, row, t)` of `RAMP_COLOR_GLSL`, or
   * `rampColor(atlas, atlas_sampler, row, t)` of `RAMP_COLOR_WGSL`, which answer
   * premultiplied color. `row` says how the ramp is laid out as well as where, so
   * hand it over as it is, in a uniform or a flat varying.
   *
   * A gradient paint is a ramp as it is. Two ramps that blend differently, by
   * `interpolate`, `hue`, or a stop's `ease`, take a row each. Throws naming a
   * color it cannot read, such as a `var()`.
   */
  ramp(ramp: ColorRamp): { readonly texture: PaintTexture; readonly row: number };
  /**
   * A `width × height` texture of premultiplied RGBA8 texels, its first row
   * sampled at `v = 0`, bilinear and clamped. It lives until `deleteTexture`,
   * which a kind caching one calls from `resources.onRelease`.
   */
  createTexture(width: number, height: number, pixels: Uint8Array | Uint8ClampedArray): PaintTexture;
  deleteTexture(texture: PaintTexture): void;
}

/**
 * What the renderer needs of one paint kind: {@link PaintDrawSlots}, every one
 * but `id` optional, and {@link PaintUnitConversions}, both or neither.
 */
export type PaintDrawKind = PaintDrawSlots & PaintUnitConversions;

/**
 * A paint kind's conversions between the bounds frame and the frame its node
 * is painted in, as a pair or not at all: a kind that converts one direction
 * and not the other paints correctly once and then drifts on the next resize.
 */
export type PaintUnitConversions =
  | {
    /** Bounds frame → the frame the node is painted in. Not called for a fill whose `units` is already `'local'`. */
    toLocalUnits(fill: Paint, box: Rect): Paint;
    /** The inverse. Not called for a fill whose `units` is already `'bounds'`. */
    toBoundsUnits(fill: Paint, box: Rect): Paint;
  }
  | { toLocalUnits?: undefined; toBoundsUnits?: undefined };

/** Paint shader source. GLSL supplies its own vertex stage; WGSL can use the kit's paint vertex stage. */
export type PaintProgramSource =
  | { glsl: Required<ShaderSource>; wgsl?: ShaderSource }
  | { glsl?: Required<ShaderSource>; wgsl: ShaderSource };

/** The slots of a {@link PaintDrawKind} that stand alone. */
export interface PaintDrawSlots {
  id: string;
  /**
   * Render slot: the program and uniforms that paint `fill`; `null` declines
   * the paint. Shader output must be premultiplied:
   * `outColor = vec4(rgb * a, a)`.
   *
   * A program declaring `u_colorMatrix` (mat4) and `u_colorBias` (vec4) is
   * handed the group's color matrix in them, to apply to its straight color as
   * `clamp(u_colorMatrix * c + u_colorBias, 0.0, 1.0)`; one that declares
   * neither draws unmapped, and development warns once per program.
   *
   * The geometry is not always the node's own. Text below the outline tier
   * paints by drawing a quad over its glyphs' screen box into an offscreen
   * buffer and masking that with glyph coverage, so a paint must come from
   * `v_world` through `spaceInverse`, not from where `a_position` happens to
   * lie. For device-pixel coordinates relative to the renderer, subtract
   * `u_fragOrigin` (vec2) from GLSL's `gl_FragCoord.xy`, or `kit.fragOrigin`
   * from WGSL's `PaintVaryings.position.xy`.
   */
  bind?(ctx: PaintBindContext, fill: Paint): PaintBinding | null;
  /**
   * Shader programs `bind` names, keyed by program id. They belong to this
   * registration, as they stood when it was made: another kind, an override
   * of this one, and `registerProgram` may each hold other source under the
   * same id, and `bind` names the one declared here first. Nothing outside
   * the kind reaches them: not `getProgramSource`, nor a `shader` command.
   *
   * GLSL supplies both stages; its vertex stage reads `a_position` and the
   * `u_proj`, `u_model`, `u_origin` and `u_worldInv` the renderer and `bind`
   * set. WGSL supplies `fn fragment(in: PaintVaryings) -> vec4f` and, where
   * set, `vert`'s `fn vertex(v: PaintVertex) -> PaintVaryings`; the kit's
   * paint prelude declares both types, the `kit` uniforms and the entry
   * points (`gpu/webgpu/wgsl/paintPrelude.ts`). A WGSL `frag` containing a whole module
   * with both `@vertex` and `@fragment` entry points is compiled as is and
   * takes no `vert`: passing one with it is an error. Other sources must
   * provide `fn fragment`.
   *
   * A vertex stage in either language places each vertex where the kit's does,
   * `u_proj * u_model * (a_position - u_origin)`, and may only add varyings:
   * culling, stencils, retained surfaces, and picking all read the path.
   * Geometry that moves belongs in the path, or in a `shader` command with a
   * vertex stage of its own, which is never culled.
   */
  programs?: Readonly<Record<string, PaintProgramSource>>;
  /**
   * The ids of programs registered on their own, through `registerProgram`,
   * that `bind` may name besides those in `programs`. The renderer reads
   * their source to decide, before `bind` runs, whether the paint reads its
   * fragment position raw (which keeps it out of a retained surface and an
   * offset scratch buffer), so a binding naming a program in neither place
   * draws nothing. A listed id with no source registered reads as raw.
   */
  registeredPrograms?: readonly string[];
  /** The fragment reads its screen position (WGSL's `PaintVaryings.screen`, or fragment coordinates corrected as described by `bind`), so its output
   *  cannot move with a pan, whatever its `units`: a retained group painting with it is drawn again instead. */
  screenAnchored?: boolean;
}
