/**
 * The atlas registry's state, per family: the faces landed, the fetches running, the lazy declarations, and the
 * failures, with the queries layout and warmup read. `registerFont` is the one writer.
 */

import { createReflectable, type Reflection } from '@weasel-js/registry';
import { textureCacheKey } from './textureCacheKey';
import { variantKey } from './variantKey';
import type { FontStyle } from './fontStyle';
import type { BmFont } from './FontAtlas';
import type { GlyphTextureSink } from './textureSink';
import { outlineFace, outlineStatus } from './outline/outlineRegistry';
import type { FaceMetrics } from './faceMetrics';

/** A registered face: its parsed metrics and the atlas image to sample. */
export interface FontEntry {
  font: BmFont;
  /** Holds its texels straight (`premultiplyAlpha: 'none'`), as the renderer uploads it. */
  bitmap: ImageBitmap;
}

/** One family's registered faces, keyed `${weight}|${style}`. */
export type FontFamilyFaces = ReadonlyMap<string, FontEntry>;

/** The faces landed, per family. */
export const registry = createReflectable<FontFamilyFaces>({ name: 'fonts' });

/** Every registered family and its faces, in registration order. `listAtlasFonts`
 *  is the same set shaped for a font picker. */
export const fontRegistry: Reflection<FontFamilyFaces> = registry.reflection;

/** Atlas registrations still fetching, per family. One token per call, so a
 *  reset that clears the map cannot be undone by a late `finally`. */
export const inFlight = new Map<string, Set<object>>();

/** One variant's fetch, per family and keyed like `registry`, so a lazy
 *  declaration and an eager call for the same face share it. Per family, since a
 *  family's name may hold the `|` the variant keys are joined with. */
export const loads = new Map<string, Map<string, Promise<void>>>();

/** A lazily registered variant nothing has asked for yet. */
export interface Declared {
  metricsUrl: string;
  atlasUrl: string;
  promise: Promise<void>;
  settle: (load: Promise<void>) => void;
}

/** Lazy registrations not yet started, per family, keyed like `registry`. */
export const declared = new Map<string, Map<string, Declared>>();

/** What each variant's last load failed with, per family and keyed like
 *  `registry`, until `registerFont` is called for that variant again. */
export const failures = new Map<string, Map<string, unknown>>();

/** Every family `registerFont` was called for, eager or lazy, in call order —
 *  what "the first registered family" means to the substitute policy. */
export const registeredFamilies = new Set<string>();

/** Exact lookup — does NOT walk the fallback chain. Use `resolveFontVariant` for that. */
export function getAtlasFont(
  family: string,
  weight: number = 400,
  style: FontStyle = 'normal',
): FontEntry | null {
  return registry.get(family)?.get(variantKey(weight, style)) ?? null;
}

/**
 * The decoration and script metrics of an exact `(family, weight, style)` —
 * the atlas's when one is registered, else a loaded outline face's. Like
 * {@link getAtlasFont}, it walks no fallback chain and enrolls no canvas font.
 * An idle outline face starts loading, as it would for layout.
 * A run already resolved for layout reads `faceMetricsOf(result)` instead.
 */
export function faceMetricsFor(
  family: string,
  weight: number = 400,
  style: FontStyle = 'normal',
): FaceMetrics | undefined {
  return getAtlasFont(family, weight, style)?.font.faceMetrics
    ?? outlineFace(family, weight, style)?.faceMetrics;
}

/** Every family `registerFont` was called for, in call order. */
export function registeredFamilyNames(): string[] {
  return [...registeredFamilies];
}

/** Was `registerFont` ever called for `family`? */
export function isRegisteredFamily(family: string): boolean {
  return registeredFamilies.has(family);
}

/** The keys of every variant of `family` registered: landed, fetching, or declared lazily. */
export function variantKeysOf(family: string): Set<string> {
  return new Set([
    ...(registry.get(family)?.keys() ?? []), ...(loads.get(family)?.keys() ?? []), ...(declared.get(family)?.keys() ?? []),
  ]);
}

/** The error a variant of `family` last failed to load with, if one has not been registered again since. */
export function familyFailure(family: string): unknown {
  return failures.get(family)?.values().next().value;
}

/** Every atlas fetch running for `family`, each followed by any that replaces it. */
export function familyLoads(family: string): Promise<void>[] {
  return [...(loads.get(family) ?? [])].map(([key, load]) => followed(family, key, load));
}

/** The atlas fetch running for one variant, keyed like the registry, followed by any that replaces it. */
export function variantLoad(family: string, key: string): Promise<void> | undefined {
  const load = loads.get(family)?.get(key);
  return load && followed(family, key, load);
}

/** `load`, then the load that took its variant's place while it ran, if one did: a fetch `replace` superseded lands
 *  nothing, so waiting on it alone would report a face ready that is still loading. */
function followed(family: string, key: string, load: Promise<void>): Promise<void> {
  const next = (): Promise<void> | undefined => {
    const now = loads.get(family)?.get(key);
    return now !== undefined && now !== load ? followed(family, key, now) : undefined;
  };
  return load.then(() => next(), (err: unknown) => next() ?? Promise.reject(err));
}

/** Is an atlas for this family on its way — declared lazily or fetching? */
export function atlasPending(family: string): boolean {
  return inFlight.has(family) || declared.has(family);
}

export function settleInFlight(family: string, token: object): void {
  const tokens = inFlight.get(family);
  if (!tokens?.delete(token)) return;
  if (tokens.size === 0) inFlight.delete(family);
}
/**
 * Could a registration that has not landed yet still serve this request?
 * True while any `registerFont` for the family is fetching — the within-family
 * chain may resolve to whichever variant it brings — or while an outline face
 * registered for this exact variant has not finished loading. Tells a face
 * that is missing from one that is merely late.
 */
export function isFontPending(family: string, weight = 400, style: FontStyle = 'normal'): boolean {
  if (atlasPending(family)) return true;
  const outline = outlineStatus(family, weight, style);
  return outline === 'idle' || outline === 'loading';
}

/**
 * Ensure the atlas for `(family, weight, style)` is uploaded to
 * `textureCache`. Cache key is `${family}|${weight}|${style}` so each
 * variant occupies its own texture slot.
 */
export function ensureFontTexture(
  family: string,
  weight: number,
  style: FontStyle,
  textureCache: GlyphTextureSink,
): boolean {
  const entry = getAtlasFont(family, weight, style);
  if (!entry) return false;
  textureCache.upload(textureCacheKey(family, weight, style), entry.bitmap);
  return true;
}

/** The first family an app registered that has, or will have, an atlas. */
export function firstRegisteredFamily(): string | null {
  for (const family of registeredFamilies) {
    if (registry.has(family) || atlasPending(family)) return family;
  }
  return null;
}

