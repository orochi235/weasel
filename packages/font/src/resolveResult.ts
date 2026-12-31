import type { DynamicFace } from './dynamic/dynamicAtlas';
import type { FontStyle } from './fontStyle';
import type { OutlineFace } from './outline/parsing/OutlineFace';
import type { FontEntry } from './registerFont';

/** One face of a family: its weight and style. */
export interface FaceIdentity {
  readonly family: string;
  readonly weight: number;
  readonly style: FontStyle;
}

/** What every {@link ResolveResult} says, whichever tier serves it. */
export interface ResolveResultBase {
  /**
   * The (family, weight, style) of the face that serves the text. May differ
   * from the requested values when the resolver walked the fallback chain —
   * including `family`, when the cross-family policy substituted a default.
   *
   * With an `entry`, this is the atlas identity: pass all three to
   * `getAtlasFont` / `textureCacheKey` and the lookup hits. Keying a draw on
   * the *requested* family resolves to no atlas at all and paints nothing.
   * On the canvas and outline tiers it names the face `dynamicFace` or
   * `outlineFace` draws, which has no atlas. On a miss it mirrors the
   * requested values.
   *
   * The synthetic flags describe the gap between requested and resolved for
   * shader-side compensation.
   */
  readonly resolved: FaceIdentity;
  readonly synthetic: { readonly bold: boolean; readonly italic: boolean };
  /**
   * Set when no face of the requested family could serve the variant and the
   * fallback policy drew it in another one, so a UI can say "Inter — not
   * loaded, showing Roboto". The family may still be registered: its atlas may
   * have failed to load, or its only face be an outline of another weight.
   */
  readonly substituted?: { readonly requested: string; readonly resolved: string };
  /**
   * Set on a miss that is only late: the face still loading that serves the
   * text once it lands. It may be another variant of the family, or a face of
   * the one the fallback policy substitutes, where `resolved` still names what
   * was asked for.
   */
  readonly awaiting?: FaceIdentity;
}

/** A {@link ResolveResult} drawn from a baked MSDF atlas. */
export interface AtlasResolveResult extends ResolveResultBase {
  readonly source: 'atlas';
  readonly entry: FontEntry;
  readonly awaiting?: undefined;
  readonly dynamicFace?: undefined;
  readonly outlineFace?: undefined;
}

/** A {@link ResolveResult} drawn from the runtime canvas-SDF atlas. */
export interface CanvasResolveResult extends ResolveResultBase {
  readonly source: 'canvas';
  readonly entry: null;
  readonly awaiting?: undefined;
  /** The dynamic face whose BmFont-shaped `font` layoutRuns consumes in place of `entry.font`. */
  readonly dynamicFace: DynamicFace;
  readonly outlineFace?: undefined;
}

/** A {@link ResolveResult} drawn from a parsed font face. */
export interface OutlineResolveResult extends ResolveResultBase {
  readonly source: 'outline';
  readonly entry: null;
  readonly awaiting?: undefined;
  readonly dynamicFace?: undefined;
  /** The parsed face supplying advances, kerning and the baseline. There is no atlas behind this tier, so it is
   *  the only metrics source the run has. */
  readonly outlineFace: OutlineFace;
}

/** A {@link ResolveResult} no face serves. It reports the default tier. */
export interface MissedResolveResult extends ResolveResultBase {
  readonly source: 'atlas';
  readonly entry: null;
  readonly dynamicFace?: undefined;
  readonly outlineFace?: undefined;
  readonly substituted?: undefined;
}

/** What `resolveFontVariant` found: the face to draw with, the one it
 *  actually landed on after walking the fallback chain, and what has to be
 *  synthesized to cover the difference. `source` names the tier, and a result
 *  carries that tier's face and no other. */
export type ResolveResult = AtlasResolveResult | CanvasResolveResult | OutlineResolveResult | MissedResolveResult;
