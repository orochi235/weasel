// The kinds weasel adds to the plain ones, and the types it gives the fields a schema carries.

import type { IconSpec } from '@weasel-js/icons';
import { isPaint, tryParseColor, type ColorRamp, type Paint } from '@weasel-js/paint';
import { PREF_CORE_KINDS, registerPrefKind, type PrefCoreKind, type PrefCoreLeaf, type PrefLeaf, type PrefValueBase } from '@weasel-js/prefs-kernel';
import type { Display, InfinityText } from '@weasel-js/quantity';
import { isUnitSystem, quantityHeld, quantityHeldInBase, type PrefQuantity } from './quantity';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostTypes {
    icon: IconSpec;
    ramp: ColorRamp;
    display: Display;
    infinity: InfinityText;
  }
  interface PrefHostKinds {
    color: PrefColor;
    'font-family': PrefFontFamily;
    'font-weight': PrefFontWeight;
    paint: PrefPaint;
    quantity: PrefQuantity;
  }
}

/** A single color: any CSS color string the kit parses, kept as written. For a
 *  value that may also be a gradient or a pattern, use {@link PrefPaint}
 *  instead. */
export interface PrefColor extends PrefValueBase<'color', string> {
  /** Offer an opacity control. The color control writes `#rrggbbaa` with it,
   *  and `#rrggbb` without. */
  alpha?: boolean;
}

/**
 * A whole `Paint`, not a color inside one, or `null` for no paint. Use it wherever the value is
 * the tagged paint union — a solid color, a pattern, a gradient — rather
 * than one CSS color string.
 *
 * Addressing `…fill.color` instead reads `undefined` off a gradient (so the
 * control shows its default and claims the text is black) and writes a
 * hybrid `{ fill: 'gradient', stops, color }` that the renderer's structural
 * `'color' in paint` checks then paint flat solid. The union has to be
 * edited as a union.
 */
export interface PrefPaint extends PrefValueBase<'paint', Paint | null> {
  /** Offer an opacity control. Without it a paint keeps the opacity it has. */
  alpha?: boolean;
}

/** A font family by name, for a renderer that draws a font picker. Not one of {@link PREF_KINDS}. */
export type PrefFontFamily = PrefValueBase<'font-family', string | undefined>;

/** A font weight, as a number or a CSS keyword, for a renderer that offers the weights its family has. Not one of
 *  {@link PREF_KINDS}. */
export type PrefFontWeight = PrefValueBase<'font-weight', number | string | undefined>;

/** The value types a built-in pref leaf can hold. */
export type PrefKind = PrefCoreKind | 'color' | 'paint' | 'quantity';

/** One built-in pref leaf. `PrefLeaf` widens this to include
 *  app-defined kinds. */
export type BuiltinPref = PrefCoreLeaf | PrefColor | PrefPaint | PrefQuantity;

/** The built-in kinds, as a table: the plain ones and the ones weasel adds. */
export const PREF_KINDS: Record<PrefKind, true> = { ...PREF_CORE_KINDS, color: true, paint: true, quantity: true };

/**
 * Narrows a leaf to the built-in union, so a renderer's switch discriminates
 * on {@link PrefKind} alone. An app-defined kind answers false, one it registered
 * with `registerPrefKind` too, and belongs to the renderer's
 * custom-renderer path.
 */
export function isBuiltinPref(leaf: PrefLeaf): leaf is BuiltinPref {
  return Object.hasOwn(PREF_KINDS, leaf.kind);
}

registerPrefKind('color', {
  check: (stored) => (typeof stored === 'string' && tryParseColor(stored) !== null ? stored : undefined),
  compares: 'string',
});
registerPrefKind('paint', {
  check: (stored) => (stored === null || isPaint(stored) ? stored : undefined),
  nullable: true,
  opaque: true,
});
registerPrefKind('quantity', {
  check: (stored, leaf) => quantityHeld(leaf, stored),
  needs: { units: isUnitSystem },
  opaque: true,
  compares: 'number',
  // A condition compares the base unit, so 1 cm is above 5 mm.
  scalar: (held, leaf) => quantityHeldInBase(leaf, held),
  several: true,
});
