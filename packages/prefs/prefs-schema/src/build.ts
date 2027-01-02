// The builders for the kinds weasel adds, beside the plain ones.

import type { ColorRamp } from '@weasel-js/paint';
import { pref as plain, type PrefBuiltLeaf, type PrefEnumBase, type PrefPinnedRest, type PrefPlainRest } from '@weasel-js/prefs-kernel';
import { builtLeaf, labeled, type EnumFields, type PinnedEnum } from '@weasel-js/prefs-kernel/internal';
import type { Quantity, UnitSystem } from '@weasel-js/quantity';
import type { PrefColor } from './kinds';
import type { PrefQuantity } from './quantity';

function color<const R extends PrefPinnedRest<PrefColor>>(
  name: string, def: string, rest: R & PrefPinnedRest<PrefColor>,
): PrefBuiltLeaf<PrefColor, R>;
function color(name: string, def: string, rest?: PrefPlainRest<PrefColor>): PrefColor;
function color(name: string, def: string, rest?: object): PrefColor {
  return builtLeaf('color', name, def, rest);
}

type QuantityFields = Omit<PrefQuantity, 'units'>;

function quantity<const R extends PrefPinnedRest<QuantityFields>>(
  name: string, def: Quantity, units: UnitSystem, rest: R & PrefPinnedRest<QuantityFields>,
): PrefBuiltLeaf<PrefQuantity, R>;
function quantity(name: string, def: Quantity, units: UnitSystem, rest?: PrefPlainRest<QuantityFields>): PrefQuantity;
function quantity(name: string, def: Quantity, units: UnitSystem, rest?: object): PrefQuantity {
  return builtLeaf('quantity', name, def, rest, { units });
}

type Ramps = Record<string, readonly string[] | ColorRamp>;

function ramp<const R extends Ramps, const Options extends PrefPinnedRest<EnumFields<keyof R & string>>>(
  name: string, def: NoInfer<keyof R & string>, ramps: R, rest: Options & PrefPinnedRest<EnumFields<keyof R & string>>,
): PrefBuiltLeaf<PinnedEnum<keyof R & string>, Options>;
function ramp<const R extends Ramps>(
  name: string, def: NoInfer<keyof R & string>, ramps: R, rest?: PrefPlainRest<EnumFields<keyof R & string>>,
): PinnedEnum<keyof R & string>;
function ramp(name: string, def: string, ramps: Ramps, rest?: { control?: PrefEnumBase['control'] }): PrefEnumBase {
  const options = Object.entries(ramps).map(([value, held]) => ({
    value, label: labeled(value), ramp: 'stops' in held ? held : { stops: held, interpolate: 'oklch' as const },
  }));
  return builtLeaf('enum', name, def, { ...rest, control: rest?.control ?? 'select' }, { options });
}

/**
 * Builders for a preferences schema, each returning what the literal would
 * hold. `pref.group('View', { grid: pref.boolean('Grid', true) })` is
 * `{ name: 'View', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: true } } }`,
 * and its paths and value types are read from it the same way.
 */
export const pref: typeof plain & {
  color: typeof color;
  /** A number with its unit, kept in whichever of `units` it was given in: `pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM)`. */
  quantity: typeof quantity;
  /**
   * A choice among color ramps, each drawn as a swatch beside its name: an enum whose value is a key of `ramps`. A ramp
   * given as its colors alone blends in OKLCH. For labels of your own, give `pref.enum` options that carry a `ramp`.
   */
  ramp: typeof ramp;
} = { ...plain, color, quantity, ramp };
