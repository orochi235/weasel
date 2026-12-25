import { BASES, type BadgeBase } from './bases';
import { EFFECTS, type BadgeEffect, type BadgeEffectSpec } from './effects';
import { type BadgeShapeParams, SHAPES } from './shapes';
import type { BadgeInsets, BadgeShape } from './types';
import { withDefaults } from './shapes/params';
import { requireRegistryEntry } from './registryEntry';

/** Every built-in `shape`, in the order a picker lists them. */
export const BADGE_SHAPES: readonly BadgeShape[] = Object.keys(SHAPES) as BadgeShape[];

/** Every outline a composed badge's `base` can name. */
export const BADGE_BASES: readonly BadgeBase[] = Object.keys(BASES) as BadgeBase[];

/** Every treatment a composed badge's `effects` can name. */
export const BADGE_EFFECTS: readonly BadgeEffect[] = Object.keys(EFFECTS) as BadgeEffect[];

/**
 * A copy of `value` no caller can reach the registry through: arrays and plain objects copied all the way down, and
 * anything else, a function such as an edge cap included, as it is.
 */
function detached<T>(value: T): T {
  if (Array.isArray(value)) return value.map(detached) as T;
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, detached(item)])) as T;
  }
  return value;
}

/** The params `shape` draws with where a badge's `shapeParams` sets none; empty for a shape that takes none. */
export function badgeShapeDefaults(shape: BadgeShape): Readonly<Record<string, unknown>> {
  return detached({ ...requireRegistryEntry(SHAPES, shape, 'shape').defaults });
}

/** The params `base` draws with where a composed badge's `baseParams` sets none; empty for a base that takes none. */
export function badgeBaseDefaults(base: BadgeBase): Readonly<Record<string, unknown>> {
  return detached({ ...requireRegistryEntry(BASES, base, 'base').defaults });
}

/** The params `effect` draws with where its spec's `params` sets none; empty for an effect that takes none. */
export function badgeEffectDefaults(effect: BadgeEffect): Readonly<Record<string, unknown>> {
  return detached({ ...requireRegistryEntry(EFFECTS, effect, 'effect').defaults });
}

/**
 * How a shape is drawn: `css` is the box's own border and radius, `svg` an outline the shape draws itself, and
 * `composed` a base and effects the shape names, as a badge given `base` and `effects` is drawn.
 */
export type BadgeShapeRendering = 'css' | 'svg' | 'composed';

/** How `shape` is drawn. Throws a `RangeError` for a name no shape has, as every lookup here does. */
export function badgeShapeRendering(shape: BadgeShape): BadgeShapeRendering {
  const entry = requireRegistryEntry(SHAPES, shape, 'shape');
  if (entry.renderMode === 'css') return 'css';
  return entry.compose ? 'composed' : 'svg';
}

/** What a composed shape is drawn from: a `base`, its `baseParams`, the `effects` over it, and the `insets` it pads by. */
export interface BadgeShapeComposition {
  base: BadgeBase;
  baseParams: Record<string, unknown>;
  effects: BadgeEffectSpec[];
  /** The shape's own insets, which a badge given `base` takes as its `insets` prop in place of the base's. */
  insets: BadgeInsets;
}

/**
 * The base, base params, effects, and insets `shape` composes itself from at `params` (its defaults where unset), so
 * a badge given them as `base`, `baseParams`, `effects`, and `insets` draws the shape's outline and effects around a
 * box the same size; `undefined` for a shape that is not `composed` (see {@link badgeShapeRendering}). Throws a
 * `RangeError` for a name no shape has.
 */
export function badgeShapeComposition<S extends BadgeShape>(
  shape: S, params?: BadgeShapeParams[S],
): BadgeShapeComposition | undefined {
  const entry = requireRegistryEntry(SHAPES, shape, 'shape');
  if (entry.renderMode === 'css' || !entry.compose) return undefined;
  const spec = entry.compose(params ?? {});
  const at = withDefaults<Record<string, unknown>>(entry.defaults ?? {}, params as Record<string, unknown> | undefined);
  const insets = typeof entry.insets === 'function' ? entry.insets(at) : entry.insets;
  return {
    base: spec.base as BadgeBase,
    baseParams: detached({ ...spec.baseParams }),
    effects: (spec.effects ?? []).map((effect) => ({ ...effect, params: detached({ ...effect.params }) }) as BadgeEffectSpec),
    insets: { ...insets },
  };
}

/**
 * Where an effect acts on a composed badge: `offset` moves the outline itself (spikes, puffs), and the rest
 * decorate it, painted under the body (`background`), over it (`foreground`), or cut out of it (`mask`).
 */
export type BadgeEffectZone = 'offset' | 'foreground' | 'background' | 'mask';

/** Where `effect` acts on a composed badge. */
export function badgeEffectZone(effect: BadgeEffect): BadgeEffectZone {
  const entry = requireRegistryEntry(EFFECTS, effect, 'effect');
  return entry.offsetAt ? 'offset' : (entry.zone ?? 'foreground');
}
