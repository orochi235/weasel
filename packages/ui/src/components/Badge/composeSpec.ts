import type { BadgeInsets, ShapeModule } from './types';
import { BASES, type BadgeBase, type BadgeBaseParams } from './bases';
import type { BaseModule } from './bases/types';
import type { BadgeEffectSpec } from './effects';
import { registryEntry } from './registryEntry';
import { withDefaults } from './shapes/params';
import type { InsetSource } from './useInsets';

/** What a badge is composed from, or a null `base` for one its shape draws itself. */
export interface ComposeSpec {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the registry's own type: a base's params are known only by its runtime key.
  base: BaseModule<any> | null;
  baseParams: unknown;
  effects: BadgeEffectSpec[] | undefined;
  /** Whether `base` is the `base` prop's, rather than one the shape composes itself from. */
  fromProp: boolean;
}

/**
 * The base and effects a badge draws. A registered `base` prop draws with its own `baseParams` and the `effects` prop
 * alone. Otherwise, as for a `base` the registry does not hold, the shape's own composition is drawn, and the props
 * add to it rather than being dropped: the `effects` prop's effects layer over the shape's, and `baseParams` sets
 * keys over the shape's own base params, a key given as `undefined` keeping the shape's value. A shape that composes
 * nothing has no base for either to apply to.
 */
export function resolveCompose(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as the SHAPES registry types it.
  shape: ShapeModule<any>,
  shapeParams: unknown,
  own: { base?: BadgeBase; baseParams?: BadgeBaseParams[BadgeBase]; effects?: BadgeEffectSpec[] },
): ComposeSpec {
  const ownBase = registryEntry(BASES, own.base);
  const spec = !ownBase && shape.compose ? shape.compose(shapeParams) : null;
  const base = ownBase ?? registryEntry(BASES, spec?.base as BadgeBase | undefined) ?? null;
  type Params = Record<string, unknown> | undefined;
  const given = ownBase ? own.baseParams as Params
    : spec ? withDefaults<Record<string, unknown>>((spec.baseParams ?? {}) as Record<string, unknown>, own.baseParams as Params)
    : undefined;
  const shapeEffects = spec?.effects as BadgeEffectSpec[] | undefined;
  return {
    base,
    baseParams: base ? withDefaults<Record<string, unknown>>(base.defaults ?? {}, given) : null,
    effects: ownBase || !shapeEffects ? own.effects : [...shapeEffects, ...(own.effects ?? [])],
    fromProp: ownBase !== undefined,
  };
}

/**
 * What pads a badge: a shape's own insets, fitted against its base's outline when it composes
 * itself from one, or a `base` prop's base's, where the badge's `insets` prop stands in for the base's declared ones.
 */
export function insetSource(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as the SHAPES registry types it.
  shape: ShapeModule<any>,
  shapeParams: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as `ComposeSpec.base`.
  base: BaseModule<any> | null,
  baseFromProp: boolean,
  insets?: BadgeInsets,
): InsetSource<unknown> {
  if (!base) return shape;
  if (baseFromProp) return insets ? { insets, fitsContent: base.fitsContent, build: base.build } : base;
  const own = typeof shape.insets === 'function' ? shape.insets(shapeParams) : shape.insets;
  return { insets: own, fitsContent: base.fitsContent, build: base.build };
}
