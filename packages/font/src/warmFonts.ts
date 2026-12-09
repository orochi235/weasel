import { variantKey } from './variantKey';
import { chainPick, fakesOverOutlines, farPick } from './familyFace';
import { normalizeVariant, type FontStyle } from './fontStyle';
import { isExplicitCanvasFont, tryDynamicFace } from './dynamic/dynamicAtlas';
import { getFontFallbackPolicy, getDefaultFontFamily } from './fallback';
import { hasFontOutlines, loadFontOutlines } from './outline/outlineRegistry';
import {
  atlasPending, familyFailure, familyLoads, firstRegisteredFamily, fontRegistry, isRegisteredFamily, registeredFamilyNames,
  variantKeysOf, variantLoad, wakeFamily, wakeVariant,
} from './registerFont';

/** One face text is set in, the way a render asks for it — what
 *  {@link warmFonts} takes to load that face and nothing else. Weight
 *  defaults to 400 and style to `'normal'`. */
export interface FontRequest {
  family: string;
  weight?: number;
  style?: FontStyle;
}

/**
 * Load registered atlases ahead of their first use, so a synchronous render —
 * `renderSceneToPixels`, an export, a print — draws text set in a lazily
 * registered face rather than nothing. With no list, loads every family
 * `registerFont` was called for.
 *
 * A family name loads every variant registered for it. A {@link FontRequest}
 * loads what resolving that one variant would draw with: the variant of the
 * family the within-family chain lands on, the family the `'substitute'`
 * policy would draw instead when the requested one has no atlas face, and the
 * outline face registered for the variant that draws, which a shaper reads
 * even where an atlas or canvas face draws the glyphs.
 *
 * Resolves once they have all landed; a registered variant counts as loaded.
 * Rejects when a load fails, for a family name one of whose variants already
 * failed to load and was not registered again, or for one `registerFont` never saw —
 * a {@link FontRequest} for such a family is not an error, since the canvas
 * and outline tiers serve families no atlas was registered for.
 */
export function warmFonts(fonts?: readonly (string | FontRequest)[]): Promise<void> {
  const pending: Promise<unknown>[] = [];
  for (const font of fonts ?? registeredFamilyNames()) {
    if (typeof font !== 'string') {
      const { weight, style } = normalizeVariant(font);
      pending.push(...variantLoads(font.family, weight, style));
      continue;
    }
    if (!isRegisteredFamily(font)) {
      return abandon(pending, new Error(`weasel warmFonts: "${font}" was never registered.`));
    }
    wakeFamily(font);
    const failed = familyFailure(font);
    if (failed !== undefined) return abandon(pending, failed);
    pending.push(...familyLoads(font));
  }
  return Promise.all(pending).then(() => undefined);
}

/** Reject with `err`, leaving the loads already started to settle unwatched: their failures reach layout's warnings,
 *  and the caller hears this rejection rather than an unhandled one of theirs. */
function abandon(pending: readonly Promise<unknown>[], err: unknown): Promise<void> {
  for (const load of pending) load.catch(() => {});
  return Promise.reject(err);
}

/** The loads `(family, weight, style)` resolves through, started — the same
 *  tiers, in the same order, as `resolveFontVariantInternal`. */
function variantLoads(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  if (fontRegistry.get(family)?.has(variantKey(weight, style))) return shapingLoad(family, weight, style);
  const near = chainPick(variantKeysOf(family), weight, style);
  if (near && !fakesOverOutlines(near, family, weight, style)) {
    return [...shapingLoad(family, near.weight, near.style), ...pickedLoad(family, near.key)];
  }
  const outline = hasFontOutlines(family, weight, style) ? loadFontOutlines(family, { weight, style }) : undefined;
  // The canvas tier serves only where there is a canvas to rasterize into.
  if (isExplicitCanvasFont(family) && tryDynamicFace(family, weight, style)) return outline ? [outline] : [];
  // A failed outline face hands the variant on to the tiers past it.
  if (outline) return [outline.then((status) => (status === 'ready' ? [] : Promise.all(farLoads(family, weight, style))))];
  return farLoads(family, weight, style);
}

/** The load of the outline face registered for the variant an atlas face draws, which a shaper reads its text
 *  through: `shapingFace` in `@weasel-js/text`. */
function shapingLoad(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  return hasFontOutlines(family, weight, style) ? [loadFontOutlines(family, { weight, style })] : [];
}

/** The loads past the outline tier: the family's own nearest atlas face, then the substitute family's. */
function farLoads(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  const far = farPick(variantKeysOf(family), weight, style);
  if (far) return pickedLoad(family, far.key);
  if (atlasPending(family)) return familyLoads(family);
  if (getFontFallbackPolicy() !== 'substitute') return [];
  const fallback = getDefaultFontFamily() ?? firstRegisteredFamily();
  return fallback !== null && fallback !== family ? variantLoads(fallback, weight, style) : [];
}

/** The load of the variant the chain picked, started if it was only declared. */
function pickedLoad(family: string, key: string): Promise<void>[] {
  wakeVariant(family, key);
  const load = variantLoad(family, key);
  return load ? [load] : [];
}
