/**
 * Registering an atlas face, keyed by (family, weight, style), and fetching it
 * eagerly or on first use. The state it writes and the lookups on it are in
 * `atlasState`.
 */

import { _clearHeldFontUrls, claimFontUrls, landFontUrls, releaseFontUrls } from './heldFontUrls';
import { normalizeVariant, type FontStyle, type FontVariant } from './fontStyle';
import { _staleFacesForTests, notifyGlyphReady } from './glyphReady';
import { fetchAtlasFace } from './fetchAtlasFace';
import { _clearFallbackWarnings } from './fallback';
import { variantKey } from './variantKey';
import {
  declared, failures, loads, registeredFamilies, registry, type Declared,
} from './atlasState';

const followReplacement = new WeakMap<Promise<void>, (load: Promise<void>) => void>();

export type { FontEntry, FontFamilyFaces } from './atlasState';
export {
  atlasPending, ensureFontTexture, faceMetricsFor, familyFailure, familyLoads, firstRegisteredFamily, fontRegistry,
  getAtlasFont, isFontPending, isRegisteredFamily, registeredFamilyNames, variantKeysOf, variantLoad,
} from './atlasState';
export { textureCacheKey } from './textureCacheKey';
export type {
  AtlasResolveResult, CanvasResolveResult, FaceIdentity, MissedResolveResult, OutlineResolveResult, ResolveResult,
  ResolveResultBase,
} from './resolveResult';

/** Test helper. Do not call from product code. */
export function _resetFontRegistryForTests(): void {
  // As a replacement does, free the decoded images nothing will draw from again.
  for (const { value } of registry.entries()) for (const face of value.values()) face.bitmap.close();
  registry.clear();
  loads.clear();
  declared.clear();
  failures.clear();
  registeredFamilies.clear();
  _clearFallbackWarnings();
  _clearHeldFontUrls();
  _staleFacesForTests();
}

/** Options for {@link registerFont}. */
export interface RegisterFontOptions {
  /**
   * Fetch nothing until text first resolves this face. Layout treats the face
   * as pending from registration on, so a run set in it lays out as nothing —
   * never in a fallback face's metrics — and relays out when the atlas lands.
   * The returned promise settles with that load, so it never settles for a
   * face no text uses. A variant already landed or fetching is in use, so
   * `replace` there fetches the new URLs now, lazy or not.
   */
  lazy?: boolean;
  /** Take the place of other URLs this variant was registered with, which otherwise rejects. */
  replace?: boolean;
}

/**
 * Register a baked MSDF atlas and its metrics as one variant of `family`.
 * Resolves once the face is usable. Re-registering a variant with the URLs it
 * holds joins whatever load it has; other URLs reject unless `replace` is set,
 * which fetches them. An in-flight registration settles with its replacement.
 *
 * Eager by default: both files are fetched now. With `{ lazy: true }` they are
 * fetched the first time text asks for the family.
 */
export function registerFont(
  family: string,
  variant: FontVariant,
  metricsUrl: string,
  atlasUrl: string,
  opts: RegisterFontOptions = {},
): Promise<void> {
  const { weight, style } = normalizeVariant(variant);
  const key = variantKey(weight, style);
  registeredFamilies.add(family);
  let replacing: boolean;
  try {
    replacing = claimFontUrls(family, key, metricsUrl, atlasUrl, opts.replace);
  } catch (err) {
    return Promise.reject(err);
  }
  failures.get(family)?.delete(key);
  if (replacing) return replaceVariant(family, key, metricsUrl, atlasUrl, opts.lazy === true);
  const running = loads.get(family)?.get(key);
  if (running) return running;
  if (registry.get(family)?.has(key)) return Promise.resolve();
  if (!opts.lazy) {
    const load = loadVariant(family, key, metricsUrl, atlasUrl);
    // A pending face lays out as nothing, where text in this family may have been measured in a stand-in.
    notifyGlyphReady();
    return load;
  }
  return declared.get(family)?.get(key)?.promise ?? declareVariant(family, key, metricsUrl, atlasUrl);
}

/** Hold a variant's URLs until text first asks for it. */
function declareVariant(family: string, key: string, metricsUrl: string, atlasUrl: string): Promise<void> {
  let settle!: (load: Promise<void>) => void;
  const promise = new Promise<void>((resolve, reject) => {
    settle = (load) => { load.then(resolve, reject); };
  });
  // Its failure reaches warmFonts and layout's warning either way, so a caller who let the promise go is not
  // told again by an unhandled rejection, as an eager registration's caller is not.
  promise.catch(() => {});
  const variants = declared.get(family) ?? new Map<string, Declared>();
  declared.set(family, variants.set(key, { metricsUrl, atlasUrl, promise, settle }));
  // A layout that already missed on this family caches that miss until the
  // generation moves; this is what makes it ask again, and so start the load.
  notifyGlyphReady();
  return promise;
}

/** Point a variant at new URLs: a lazy declaration takes them, and loads now unless `lazy`; anything else fetches
 *  them now. */
function replaceVariant(family: string, key: string, metricsUrl: string, atlasUrl: string, lazy: boolean): Promise<void> {
  const declaration = declared.get(family)?.get(key);
  if (declaration) Object.assign(declaration, { metricsUrl, atlasUrl });
  if (declaration && lazy) return declaration.promise;
  return loadVariant(family, key, metricsUrl, atlasUrl, true);
}

/** Start (or join) the fetch for one variant, consuming any lazy declaration. */
function loadVariant(
  family: string, key: string, metricsUrl: string, atlasUrl: string, replace = false,
): Promise<void> {
  const variants = loads.get(family) ?? new Map<string, Promise<void>>();
  const running = variants.get(key);
  if (running && !replace) return running;

  let resolve!: (replacement?: Promise<void>) => void;
  let reject!: (err: unknown) => void;
  const load = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  load.catch(() => {});
  followReplacement.set(load, resolve);
  loads.set(family, variants.set(key, load));
  if (running) followReplacement.get(running)!(load);

  const isCurrent = (): boolean => loads.get(family)?.get(key) === load;
  const done = (err?: unknown): void => {
    // A superseded fetch's URLs may be the ones its successor holds again (A, then B, then A).
    if (!isCurrent()) return;
    if (err === undefined) {
      resolve();
    } else {
      // In the same step as the load, so a registration made now joins this load or starts one of its own.
      releaseFontUrls(family, key, metricsUrl, atlasUrl);
      // A failed replacement leaves the atlas already drawing usable.
      if (!registry.get(family)?.has(key)) {
        failures.set(family, (failures.get(family) ?? new Map<string, unknown>()).set(key, err));
      }
      reject(err);
    }
    variants.delete(key);
    if (variants.size === 0) loads.delete(family);
    notifyGlyphReady();
  };

  const pendingLazy = declared.get(family)?.get(key);
  if (pendingLazy) {
    const variants = declared.get(family)!;
    variants.delete(key);
    if (variants.size === 0) declared.delete(family);
    pendingLazy.settle(load);
  }
  fetchVariant(family, key, metricsUrl, atlasUrl, isCurrent).then(() => done(), done).catch(() => {});
  return load;
}

/** Fetch one variant's face and land it, if its load is still the variant's current one when it arrives. */
async function fetchVariant(
  family: string, key: string, metricsUrl: string, atlasUrl: string, isCurrent: () => boolean,
): Promise<void> {
  const [weight, style] = key.split('|') as [string, FontStyle];
  try {
    const face = await fetchAtlasFace(metricsUrl, atlasUrl);
    // Copy the family as it is now, not as it was before the await: another
    // variant of it may have landed meanwhile, and a stale copy would drop it.
    // A bitmap nothing draws from is closed, so its decoded image is freed now
    // rather than at some later collection: the one replaced, or a superseded fetch's.
    if (isCurrent() && landFontUrls(family, key, metricsUrl, atlasUrl)) {
      const before = registry.get(family)?.get(key);
      registry.set(family, new Map(registry.get(family)).set(key, face));
      if (before && before.bitmap !== face.bitmap) before.bitmap.close();
    } else if (registry.get(family)?.get(key)?.bitmap !== face.bitmap) {
      face.bitmap.close();
    }
  } catch (err) {
    // Layout held back its no-metrics warning while this was in flight; the
    // relayout the signal after it triggers is where that warning finally gets to fire.
    throw new Error(
      `weasel registerFont("${family}" ${weight}/${style}): ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/** Start the lazy load of one variant of `family`, keyed like the registry, if it is still only declared. */
export function wakeVariant(family: string, key: string): void {
  const lazy = declared.get(family)?.get(key);
  if (lazy) loadVariant(family, key, lazy.metricsUrl, lazy.atlasUrl);
}

/** Start the load of every variant of `family` still declared lazily. */
export function wakeFamily(family: string): void {
  for (const [key, { metricsUrl, atlasUrl }] of [...(declared.get(family) ?? [])]) {
    loadVariant(family, key, metricsUrl, atlasUrl);
  }
}
