import { normalizeVariant, type FontVariant } from './fontStyle';
import { variantKey } from './variantKey';

/** The two URLs an atlas variant is registered with. */
interface FontUrls {
  readonly metricsUrl: string;
  readonly atlasUrl: string;
}

/** The URLs each registered atlas variant was given, per family, keyed like the registry. A family leaves when its
 *  last variant does. */
const held = new Map<string, Map<string, FontUrls>>();
/** The URLs each variant's registered atlas came from, which a failed replacement falls back to. */
const landed = new Map<string, Map<string, FontUrls>>();

const sameUrls = (a: FontUrls | undefined, metricsUrl: string, atlasUrl: string): boolean =>
  a !== undefined && a.metricsUrl === metricsUrl && a.atlasUrl === atlasUrl;

function put(map: Map<string, Map<string, FontUrls>>, family: string, key: string, urls: FontUrls): void {
  const variants = map.get(family);
  if (variants) variants.set(key, urls);
  else map.set(family, new Map([[key, urls]]));
}

/**
 * Hold `metricsUrl` and `atlasUrl` for one variant. Answers whether they take
 * the place of other URLs it held, which takes `replace`; without it, a
 * variant holding other URLs throws.
 */
export function claimFontUrls(
  family: string, key: string, metricsUrl: string, atlasUrl: string, replace = false,
): boolean {
  const first = held.get(family)?.get(key);
  if (sameUrls(first, metricsUrl, atlasUrl)) return false;
  if (first !== undefined && !replace) {
    throw new Error(
      `weasel registerFont("${family}" ${key.replace('|', '/')}): this variant is already registered with ` +
      `${first.metricsUrl} and ${first.atlasUrl}, not ${metricsUrl} and ${atlasUrl}. Register the other atlas under a ` +
      'family or variant of its own, or pass { replace: true } to swap it in.',
    );
  }
  put(held, family, key, { metricsUrl, atlasUrl });
  return first !== undefined;
}

/**
 * The metrics and atlas URLs a variant of `family` is registered with, or
 * undefined where it is not: what a call registering other URLs for it would
 * conflict with.
 */
export function atlasUrlsOf(
  family: string, variant: FontVariant = {},
): { metricsUrl: string; atlasUrl: string } | undefined {
  const { weight, style } = normalizeVariant(variant);
  const urls = held.get(family)?.get(variantKey(weight, style));
  return urls && { metricsUrl: urls.metricsUrl, atlasUrl: urls.atlasUrl };
}

/**
 * Whether a variant still holds these URLs, recording that its atlas now comes
 * from them when it does: a fetch of ones since replaced lands nowhere.
 */
export function landFontUrls(family: string, key: string, metricsUrl: string, atlasUrl: string): boolean {
  if (!sameUrls(held.get(family)?.get(key), metricsUrl, atlasUrl)) return false;
  put(landed, family, key, { metricsUrl, atlasUrl });
  return true;
}

/**
 * Let go of a variant's URLs if it still holds these, as when their fetch
 * failed and a later call may try others. A variant whose earlier atlas is
 * still registered holds that atlas's URLs again.
 */
export function releaseFontUrls(family: string, key: string, metricsUrl: string, atlasUrl: string): void {
  const variants = held.get(family);
  if (!variants || !sameUrls(variants.get(key), metricsUrl, atlasUrl)) return;
  const before = landed.get(family)?.get(key);
  if (before !== undefined) {
    variants.set(key, before);
    return;
  }
  variants.delete(key);
  if (variants.size === 0) held.delete(family);
}

/** @internal How many families hold URLs, for tests. */
export function _heldFontUrlFamilyCount(): number {
  return held.size;
}

export function _clearHeldFontUrls(): void {
  held.clear();
  landed.clear();
}
