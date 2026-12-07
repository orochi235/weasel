/**
 * The renderer's half of a paint kind: what it takes to draw one.
 *
 * Solids, patterns and the three gradients are branches inside the
 * renderer and never come through here. A kind beyond those registers its
 * bind slot, its frame conversions and its shaders, and the renderer consults
 * this registry for any kind it does not recognize.
 */

import type { ColorSpace, Paint, PaintUnits, GradStop } from '@weasel-js/paint';
import { createReflectable, ExtensionConflictError, getOwn, type PushOptions, type Reflection } from '@weasel-js/registry';
import type { GlMat3, Rect } from '@weasel-js/geom';
import type { GpuTexture } from './gpu/types';
import {
  programSourceRegistry, sameProgramSource, type ProgramSource, type ShaderUniform,
} from './shaders/registerProgram';
import { assemblePaintWgsl } from './gpu/webgpu/wgsl/paintPrelude';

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
  /** A `registerProgram` id, typically one the kind's `programs` declares. */
  readonly program: string;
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
   * Bake a stop ramp into the frame's ramp atlas and return the atlas and the
   * `v` the ramp's own row sits at — every ramp in a frame shares one
   * texture, so a paint must sample at the returned `v` and not at a constant.
   *
   * `space` is the blend the stops are baked through, defaulting to `'rgb'`.
   * It is part of the atlas key, so the same stops under two spaces take two
   * rows rather than colliding.
   */
  ramp(stops: GradStop[], space?: ColorSpace): { readonly texture: PaintTexture; readonly v: number };
  /**
   * A `width × height` texture of premultiplied RGBA8 texels, its first row
   * sampled at `v = 0`, bilinear and clamped. It lives until `deleteTexture`,
   * which a kind caching one calls from `resources.onRelease`.
   */
  createTexture(width: number, height: number, pixels: Uint8Array | Uint8ClampedArray): PaintTexture;
  deleteTexture(texture: PaintTexture): void;
}

/**
 * What the renderer needs of one paint kind. Every slot is optional, but
 * `toLocalUnits` and `toBoundsUnits` come as a pair or not at all: a kind that
 * converts one direction and not the other paints correctly once and then
 * drifts on the next resize.
 */
export interface PaintDrawKind {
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
   * lie.
   */
  bind?(ctx: PaintBindContext, fill: Paint): PaintBinding | null;
  /** Bounds frame → the frame the node is painted in. */
  toLocalUnits?(fill: Paint, box: Rect): Paint;
  /** The inverse. Required whenever `toLocalUnits` is supplied. */
  toBoundsUnits?(fill: Paint, box: Rect): Paint;
  /**
   * Shader programs `bind` names, keyed by program id; registering the kind
   * registers them. One already holding other source, from a kind of another
   * id or from `registerProgram`, throws `ExtensionConflictError`. Declaring them here rather than
   * calling `registerProgram` at import keeps a kind loaded by
   * {@link registerPaintDrawKindLoader} free of the shader registry.
   *
   * GLSL supplies both stages; its vertex stage reads `a_position` and the
   * `u_proj`, `u_model`, `u_origin` and `u_worldInv` the renderer and `bind`
   * set. WGSL supplies `fn fragment(in: PaintVaryings) -> vec4f` and, where
   * set, `vert`'s `fn vertex(v: PaintVertex) -> PaintVaryings`; the kit's
   * paint prelude declares both types, the `kit` uniforms and the entry
   * points (`gpu/webgpu/wgsl/paintPrelude.ts`). WGSL declaring entry points of
   * its own is compiled as it is.
   */
  programs?: Readonly<Record<string, ProgramSource>>;
  /** The fragment reads its screen position (WGSL's `PaintVaryings.screen`, GLSL's `gl_FragCoord`), so its output
   *  cannot move with a pan, whatever its `units`: a retained group painting with it is drawn again instead. */
  screenAnchored?: boolean;
}

const KINDS = createReflectable<PaintDrawKind>({ name: 'draw kinds' });

/** Every registered draw kind, with the overrides each displaced. */
export const paintDrawKindRegistry: Reflection<PaintDrawKind> = KINDS.reflection;

/** The release of each program a registered kind holds, by kind and then program id. */
const PROGRAMS_HELD = new Map<PaintDrawKind, Map<string, () => void>>();

/** Register the programs `entry` declares in place of whatever another kind's registration of those ids holds:
 *  the kind owns them. Throws `ExtensionConflictError` for one a kind of another id declares with other source,
 *  or one registered outside any kind (`registerProgram`) with other source. */
function holdPrograms(entry: PaintDrawKind): void {
  const declaredPrograms = Object.entries(entry.programs ?? {});
  // Every source is checked before any is registered, so a throw leaves no program behind.
  for (const [id, declared] of declaredPrograms) {
    if (!declared.glsl && !declared.wgsl) {
      throw new Error(`weasel registerPaintKind: kind "${entry.id}" declares program "${id}" with no source.`);
    }
  }
  for (const [id, declared] of declaredPrograms) {
    for (const held of PROGRAMS_HELD.keys()) {
      const theirs = held.id === entry.id || !held.programs ? undefined : getOwn(held.programs, id);
      if (theirs && !sameProgramSource(theirs, declared)) throw new ExtensionConflictError('shader program', id);
    }
    const have = programSourceRegistry.get(id);
    if (have && !sameProgramSource(have, paintProgramSource(declared)) && !heldByKind(id, have)) {
      throw new ExtensionConflictError('shader program', id);
    }
  }
  const releases = PROGRAMS_HELD.get(entry) ?? new Map<string, () => void>();
  for (const [id, declared] of declaredPrograms) {
    const release = programSourceRegistry.register(id, paintProgramSource(declared), { replace: true });
    releases.get(id)?.();
    releases.set(id, release);
  }
  if (releases.size > 0) PROGRAMS_HELD.set(entry, releases);
}

/** Whether some registered kind declares `source` under `id`. */
function heldByKind(id: string, source: ProgramSource): boolean {
  for (const held of PROGRAMS_HELD.keys()) {
    const theirs = held.programs ? getOwn(held.programs, id) : undefined;
    if (theirs && sameProgramSource(paintProgramSource(theirs), source)) return true;
  }
  return false;
}

function releasePrograms(entry: PaintDrawKind): void {
  for (const release of PROGRAMS_HELD.get(entry)?.values() ?? []) release();
  PROGRAMS_HELD.delete(entry);
}

/** Register a kind's draw half. Returns a disposer that removes it, and the
 *  shader programs it declared. Re-registering an existing id is an
 *  override; disposing it uncovers whatever it displaced, programs included.
 *  `fallback` marks an engine default, which a later registration replaces
 *  without the development clash warning. */
export function registerPaintDrawKind(entry: PaintDrawKind, options?: Pick<PushOptions, 'fallback'>): () => void {
  if ((entry.toLocalUnits === undefined) !== (entry.toBoundsUnits === undefined)) {
    const missing = entry.toLocalUnits === undefined ? 'toLocalUnits' : 'toBoundsUnits';
    throw new Error(
      `weasel registerPaintKind: kind "${entry.id}" is missing ${missing}. A ` +
      'kind that converts one frame direction and not the other drifts on the next ' +
      'resize; supply both or neither.',
    );
  }
  holdPrograms(entry);
  const drop = KINDS.push(entry.id, entry, options);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const wasLive = KINDS.get(entry.id) === entry;
    drop();
    const live = KINDS.get(entry.id);
    if (live === entry) return;
    releasePrograms(entry);
    if (wasLive && live) holdPrograms(live);
  };
}

/** A kind's program as the registry holds it: its WGSL inside the paint prelude. */
function paintProgramSource(src: ProgramSource): ProgramSource {
  return src.wgsl ? { ...src, wgsl: { frag: assemblePaintWgsl(src.wgsl) } } : src;
}

/** The draw half for `kind`, or `undefined`. A lookup of a kind whose loader
 *  says it has not landed starts that load; see {@link registerPaintDrawKindLoader}. */
export function getPaintDrawKind(kind: string | undefined): PaintDrawKind | undefined {
  const id = kind ?? 'solid';
  const loader = LOADERS.get(id);
  if (loader && !loader.has(id)) void startLoad(id).catch(() => {});
  return KINDS.get(id);
}

/** Resolves with the draw half of a kind that is loaded on first use. */
export type PaintDrawKindLoader = () => Promise<PaintDrawKind>;

/** Options for {@link registerPaintDrawKindLoader}. */
export interface PaintDrawKindLoaderOptions extends Pick<PushOptions, 'fallback'> {
  /**
   * Registers what the loader resolved to and returns its disposer, which
   * runs when the loader is disposed. Defaults to
   * {@link registerPaintDrawKind} with this loader's `fallback`; a package
   * keeping a registry of its own over the draw half registers both here.
   */
  register?(entry: PaintDrawKind): () => void;
  /**
   * Whether the kind has landed, so needs no load. Defaults to whether its
   * draw half is registered; a `register` filling a registry of its own
   * answers for that one, so a draw half registered elsewhere still loads it.
   */
  has?(id: string): boolean;
}

/** One `registerPaintDrawKindLoader` call: its own object, so the same function declared twice is two loaders. */
interface Loader {
  load(): Promise<PaintDrawKind>;
  register(entry: PaintDrawKind): () => void;
  has(id: string): boolean;
  /** Its load, kept after it settles: a failed load is not retried on every frame that meets the kind. */
  started?: Promise<void>;
  /** Removes the kind this loader registered. */
  drop?: () => void;
  disposed: boolean;
}

/** Each id's loaders, newest live, as the kinds themselves stack. */
const LOADERS = createReflectable<Loader>();

/**
 * Declare a paint kind that is loaded the first time something looks it up,
 * so its code stays out of the bundle until a paint of it appears — typically
 * `() => import('./myKind').then((m) => m.myKindEntry)`.
 *
 * Until it lands the kind is unregistered and the renderer draws nothing for
 * its paints. Call {@link warmPaintKinds} to load ahead of the first frame
 * instead.
 *
 * A kind that is already registered never calls its loader. Declaring a
 * second loader for an id overrides the first, whether or not the first has
 * started, failed or landed: the kind the first registered is removed, the
 * next lookup calls the new one, and a load the old one finishes afterward
 * registers nothing. The returned disposer removes this loader, uncovering
 * whatever it displaced, which loads again on its next lookup, and the kind
 * it registered.
 */
export function registerPaintDrawKindLoader(
  id: string, load: PaintDrawKindLoader, options: PaintDrawKindLoaderOptions = {},
): () => void {
  const register = options.register ?? ((entry: PaintDrawKind) => registerPaintDrawKind(entry, { fallback: options.fallback }));
  const has = options.has ?? ((kind: string) => KINDS.has(kind));
  const loader: Loader = { load, register, has, disposed: false };
  const was = LOADERS.get(id);
  const dropLoader = LOADERS.push(id, loader, { fallback: options.fallback });
  if (was && LOADERS.get(id) === loader && was.drop) {
    was.drop();
    was.drop = undefined;
    was.started = undefined;
  }
  return () => {
    if (loader.disposed) return;
    loader.disposed = true;
    dropLoader();
    loader.drop?.();
    loader.drop = undefined;
  };
}

function startLoad(id: string): Promise<void> {
  const loader = LOADERS.get(id)!;
  if (loader.started) return loader.started;
  let pending: Promise<PaintDrawKind>;
  try {
    pending = loader.load();
  } catch (err) {
    pending = Promise.reject(err);
  }
  const done = pending.then(
    (entry) => (LOADERS.get(id) === loader ? land(id, loader, entry) : handOn(id, loader)),
    (err: unknown) => (LOADERS.get(id) === loader ? failed(id, err) : handOn(id, loader)),
  );
  loader.started = done;
  return done;
}

function failed(id: string, err: unknown): never {
  console.error(`weasel: paint kind "${id}" failed to load:`, err);
  throw err;
}

function land(id: string, loader: Loader, entry: PaintDrawKind): void {
  if (entry.id !== id) failed(id, new Error(`weasel: the loader for paint kind "${id}" resolved to "${entry.id}".`));
  // Another registration holds the id: forget this load, so the kind loads again once that one is disposed.
  if (loader.has(id)) { loader.started = undefined; return; }
  try {
    loader.drop = loader.register(entry);
  } catch (err) {
    failed(id, err);
  }
}

/** A load that settled after its loader was displaced or disposed, whatever its outcome: the live loader answers
 *  instead, and this one loads again should it be uncovered. */
function handOn(id: string, loader: Loader): Promise<void> | void {
  loader.started = undefined;
  const live = LOADERS.get(id);
  if (live) return live.has(id) ? undefined : startLoad(id);
  if (!KINDS.has(id)) throw new Error(`weasel: paint kind "${id}" lost its loader while loading.`);
}

/** Is `id` registered, or declared with a loader? */
export function isPaintKindKnown(id: string): boolean {
  return KINDS.has(id) || LOADERS.has(id);
}

/**
 * Load paint kinds ahead of their first use, so the first frame that meets
 * one draws it rather than a blank. With no list, loads every kind that has a
 * loader.
 *
 * Resolves once every kind is registered; a kind already registered counts
 * as loaded. Rejects when a load fails, or for a kind that is neither
 * registered nor loadable.
 */
export function warmPaintKinds(kinds?: readonly string[]): Promise<void> {
  const ids = kinds ?? LOADERS.entries().map((e) => e.key);
  const loads: Promise<void>[] = [];
  for (const id of ids) {
    const loader = LOADERS.get(id);
    if (loader ? loader.has(id) : KINDS.has(id)) continue;
    if (!loader) {
      return Promise.reject(new Error(
        `weasel warmPaintKinds: "${id}" is neither registered nor loadable.`,
      ));
    }
    loads.push(startLoad(id));
  }
  return Promise.all(loads).then(() => undefined);
}

/** @internal Test helper — do not call from product code. */
export function _resetPaintDrawKindsForTests(): void {
  KINDS.clear();
  for (const releases of PROGRAMS_HELD.values()) for (const release of releases.values()) release();
  PROGRAMS_HELD.clear();
  LOADERS.clear();
}
