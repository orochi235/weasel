import { pickFamilyAtlas, type ChainPick } from './familyFace';
import { normalizeVariant, type FontStyle } from './fontStyle';
import { isExplicitCanvasFont, tryDynamicFace } from './dynamic/dynamicAtlas';
import { getFontFallbackPolicy, getDefaultFontFamily } from './fallback';
import { loadFontOutlines, outlineStatus } from './outline/registering/outlineRegistry';
import {
  familyFailure, familyLoads, firstRegisteredFamily, isRegisteredFamily, registeredFamilyNames,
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
 * A face registered, replaced, or released meanwhile is taken into account, so
 * what each font draws with then has landed.
 * Rejects when a load fails, for a family name one of whose variants already
 * failed to load and was not registered again, or for one `registerFont` never saw —
 * a {@link FontRequest} for such a family is not an error, since the canvas
 * and outline tiers serve families no atlas was registered for.
 */
export async function warmFonts(fonts: readonly (string | FontRequest)[] = registeredFamilyNames()): Promise<void> {
  do {
    await Promise.all(fonts.map(settleFont));
    // Another font's wait may have outlasted this one's, and changed what it draws with.
  } while (fonts.some((font) => startLoads(font).length > 0));
}

/** Wait out the loads `font` needs, asking again after each round: a failed outline, or a face registered or released
 *  meanwhile, changes which those are. */
async function settleFont(font: string | FontRequest): Promise<void> {
  for (let loads = startLoads(font); loads.length > 0; loads = startLoads(font)) await Promise.all(loads);
}

/** The loads `font` still waits for, started. */
function startLoads(font: string | FontRequest): Promise<unknown>[] {
  if (typeof font !== 'string') {
    const { weight, style } = normalizeVariant(font);
    return variantLoads(font.family, weight, style);
  }
  if (!isRegisteredFamily(font)) throw new Error(`weasel warmFonts: "${font}" was never registered.`);
  wakeFamily(font);
  const failed = familyFailure(font);
  if (failed !== undefined) throw failed;
  return familyLoads(font);
}

/** The unsettled loads `(family, weight, style)` resolves through, started — the same
 *  tiers, in the same order, as `resolveFontVariantInternal`. */
function variantLoads(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  const picked = pickFamilyAtlas(variantKeysOf(family), family, weight, style);
  if (picked?.tier === 'near') return pickedLoads(family, picked.face);

  const outline = outlineLoads(family, weight, style);
  if (outline.length > 0) return outline;
  // The canvas tier serves only where there is a canvas to rasterize into.
  if (isExplicitCanvasFont(family) && tryDynamicFace(family, weight, style)) return [];
  if (outlineStatus(family, weight, style) === 'ready') return [];
  if (picked) return pickedLoads(family, picked.face);
  return substituteLoads(family, weight, style);
}

/** The load of the outline face registered for exactly this variant, until it is ready or has failed. */
function outlineLoads(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  const status = outlineStatus(family, weight, style);
  return status === 'idle' || status === 'loading' ? [loadFontOutlines(family, { weight, style })] : [];
}

function substituteLoads(family: string, weight: number, style: FontStyle): Promise<unknown>[] {
  if (getFontFallbackPolicy() !== 'substitute') return [];
  const fallback = getDefaultFontFamily() ?? firstRegisteredFamily();
  return fallback !== null && fallback !== family ? variantLoads(fallback, weight, style) : [];
}

/** The loads of the variant the chain picked, and of the outline face registered for it, which a shaper reads its
 *  text through: `shapingFace` in `@weasel-js/text`. */
function pickedLoads(family: string, face: ChainPick): Promise<unknown>[] {
  wakeVariant(family, face.key);
  const load = variantLoad(family, face.key);
  const shaping = outlineLoads(family, face.weight, face.style);
  return load ? [...shaping, load] : shaping;
}
