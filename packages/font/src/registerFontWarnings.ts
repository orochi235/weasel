/**
 * The warnings the atlas registry gives, once each, when the fallback chain lands on no face or on another family's.
 */

import type { FontStyle } from './fontStyle';
import { claimFallbackWarning, fallbackWarningClaimed, getDefaultFontFamily } from './fallback';

// Resolution runs per frame, so an unguarded warn would flood the console.
// The claimed keys live in fallback.ts so both reset seams clear them.

/** A warning's once-only key. It takes the weight's bucket, not the weight, which an animation or a variable-weight
 *  slider moves every frame, each a new warning and a new key held for the page's life. */
const warnKey = (kind: string, family: string, weight: number, style: FontStyle): string =>
  `${kind}|${family}|${weight >= 600 ? 'bold' : 'regular'}|${style}`;

/** The warnings that say a face will draw nothing at all. */
const NOTHING_RENDERS = ['unusable-default', 'self-unusable-default', 'unregistered-default'];

/** Whether the registry has already said why text in this face draws nothing. */
export function nothingRendersWarned(family: string, weight: number, style: FontStyle): boolean {
  return NOTHING_RENDERS.some((kind) => fallbackWarningClaimed(warnKey(kind, family, weight, style)));
}

/** Claim a warning about this face that says `what`: once per thing said, so a new fallback or a new cause is
 *  warned of again, and the face marked as warned of whatever it says. */
function claimWarning(kind: string, family: string, weight: number, style: FontStyle, what: string): boolean {
  const face = warnKey(kind, family, weight, style);
  if (!claimFallbackWarning(`${face}|${what}`)) return false;
  claimFallbackWarning(face);
  return true;
}

/** What a gap's warning says, for its once-only key. */
const gapWhat = (fallback: string, gap: FamilyGap): string =>
  `${fallback}|${gap.kind === 'failed' ? `failed ${gap.what}` : gap.kind}`;

export function warnMissingFamilyOnce(
  family: string, weight: number, style: FontStyle, resolved: string, registered: boolean,
): void {
  if (!claimWarning('substituted', family, weight, style, `${resolved}|${registered}`)) return;
  const cause = registered
    ? `is registered, but none of its atlas faces loaded — ` +
      `rendering with "${resolved}" instead. Check the URLs given to ` +
      `registerFont("${family}", …)`
    : `is not registered — rendering with "${resolved}" instead. ` +
      `Call registerFont("${family}", …)`;
  console.warn(
    `weasel: font family "${family}" (${weight}/${style}) ${cause}. ` +
    `Advance widths will differ from the requested font. Use ` +
    `setFontFallbackPolicy('none') to make this a hard miss instead.`,
  );
}

/**
 * Why a fallback family serves nothing: no tier ever heard of it, a load of it
 * failed, or what was registered for it does not cover the variant.
 */
export type FamilyGap =
  | { kind: 'unregistered' }
  | { kind: 'failed'; what: 'atlas' | 'outline'; error?: unknown }
  | { kind: 'uncovered' };

/** The gap, said of `family` as the fallback for `weight`/`style`, and how to close it. */
function gapText(family: string, weight: number, style: FontStyle, gap: FamilyGap): { gap: string; fix: string } {
  const bake = `Bake that variant with registerFont("${family}", { weight: ${weight}, style: '${style}' }, …)`;
  if (gap.kind === 'uncovered') return { gap: `has no variant that can serve ${weight}/${style}`, fix: bake };
  if (gap.kind === 'unregistered') return { gap: 'is not registered either', fix: bake };
  const why = gap.error === undefined ? '' : ` (${gap.error instanceof Error ? gap.error.message : String(gap.error)})`;
  const call = gap.what === 'atlas' ? 'registerFont' : 'registerFontOutlines';
  return {
    gap: `is registered, but its ${gap.what} failed to load${why}`,
    fix: `Check the URLs or bytes given to ${call}("${family}", …)`,
  };
}

/**
 * The substitute policy engaged and still came up empty: nothing renders, and
 * the fix is almost always in the fallback family rather than the requested one.
 */
export function warnUnusableDefaultOnce(
  family: string, weight: number, style: FontStyle, fallback: string, gap: FamilyGap,
): void {
  if (!claimWarning('unusable-default', family, weight, style, gapWhat(fallback, gap))) return;
  const origin = getDefaultFontFamily() === fallback
    ? 'set via setDefaultFontFamily'
    : 'the first registered family, since setDefaultFontFamily was never called';
  const text = gapText(fallback, weight, style, gap);
  console.warn(
    `weasel: font family "${family}" (${weight}/${style}) is not available, and ` +
    `the fallback family "${fallback}" (${origin}) ${text.gap} — this text will not ` +
    `render at all. ${text.fix}, or point setDefaultFontFamily() at a family that covers it.`,
  );
}

/**
 * The requested family is known to some tier and is also the effective
 * default, so there is nowhere left to fall back to.
 */
export function warnSelfUnusableDefaultOnce(
  family: string, weight: number, style: FontStyle, gap: Exclude<FamilyGap, { kind: 'unregistered' }>,
): void {
  if (!claimWarning('self-unusable-default', family, weight, style, gapWhat(family, gap))) return;
  const origin = getDefaultFontFamily() === family
    ? 'set via setDefaultFontFamily'
    : 'the first registered family, since setDefaultFontFamily was never called';
  const text = gapText(family, weight, style, gap);
  console.warn(
    `weasel: font family "${family}" (${weight}/${style}) ${text.gap}, and "${family}" is also ` +
    `the fallback family (${origin}) — there is nothing left to fall back to, so this text will ` +
    `not render at all. ${text.fix}, or point setDefaultFontFamily() at a different family.`,
  );
}

/**
 * The requested family is the explicitly set default, and that default names
 * a family that was never registered at all.
 */
export function warnUnregisteredDefaultOnce(
  family: string, weight: number, style: FontStyle,
): void {
  if (!claimFallbackWarning(warnKey('unregistered-default', family, weight, style))) return;
  console.warn(
    `weasel: font family "${family}" (${weight}/${style}) was never registered, and ` +
    `it is also the fallback family — setDefaultFontFamily("${family}") names a ` +
    `family with no registered variants at all, so there is nothing left to fall ` +
    `back to and this text will not render at all. Call registerFont("${family}", ` +
    `{ weight: ${weight}, style: '${style}' }, …), or point setDefaultFontFamily() ` +
    `at a family you have registered.`,
  );
}

