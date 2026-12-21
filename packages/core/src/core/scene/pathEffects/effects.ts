/**
 * The path effects, each as the parts it paints from its sources: a tween's
 * steps between two shapes, a shape bent along a spine, copies of a shape
 * along a path, text laid along a path, and one shape roughened, zigzagged,
 * or puckered and bloated.
 */
import {
  bendAlongPath, puckerBloatPath, repeatAlongPath, roughenPath, zigzagPath, type BendAlongPathOptions,
  type PuckerBloatPathOptions, type RepeatAlongPathOptions, type RoughenPathOptions, type ZigzagPathOptions,
} from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import type { DerivedPart } from '../derivedParts';
import { tweenParts, type TweenEffect } from './tween';
import type { EffectSource, PathEffectOptions } from './source';
import { textAlongParts, wholeItem, type TextAlongEffect } from './textAlong';

export type { TweenEffect, PathEffectOptions, TextAlongEffect };

/** A shape bent along a spine. Its sources are `[shape, spine]`. */
export interface BendAlongEffect extends BendAlongPathOptions, PathEffectOptions {
  kind: 'bendAlong';
}

/** Copies of a shape along a path. Its sources are `[shape, path]`. */
export interface RepeatAlongEffect extends Omit<RepeatAlongPathOptions, 'flattenTolerance'>, PathEffectOptions {
  kind: 'repeatAlong';
}

/** A shape with every point of its outline moved at random. Its source is `[shape]`. */
export interface RoughenEffect extends RoughenPathOptions, PathEffectOptions {
  kind: 'roughen';
}

/** A shape with its outline pushed alternately to either side. Its source is `[shape]`. */
export interface ZigzagEffect extends ZigzagPathOptions, PathEffectOptions {
  kind: 'zigzag';
}

/** A shape with its anchors pulled toward its middle and its handles pushed
 *  away, or the reverse. Its source is `[shape]`. */
export interface PuckerBloatEffect extends PuckerBloatPathOptions, PathEffectOptions {
  kind: 'puckerBloat';
}

/** A path effect, as a node's `data.pathEffect` holds it. */
export type PathEffect =
  | TweenEffect | BendAlongEffect | RepeatAlongEffect | TextAlongEffect | RoughenEffect | ZigzagEffect | PuckerBloatEffect;

// Keyed by every kind, so a kind added to `PathEffect` fails to compile until it is listed here. The value is
// whether the kind lays its first source out as items (`EffectSource.items`) rather than reading its whole path.
const KINDS: Readonly<Record<PathEffect['kind'], boolean>> = {
  textAlong: true, tween: false, bendAlong: false, repeatAlong: false, roughen: false, zigzag: false, puckerBloat: false,
};

/** Whether an effect of `kind` lays its first source out as items, as `textAlong` lays text's glyphs, rather than
 *  deriving from that source's whole path. */
export const effectLaysItems = (kind: PathEffect['kind']): boolean => getOwn(KINDS, kind) === true;

/** Every path effect kind this build knows, in menu order. */
export const PATH_EFFECT_KINDS = Object.keys(KINDS) as readonly PathEffect['kind'][];

/** Whether `kind` is a path effect kind this build knows. */
export const isPathEffectKind = (kind: string): kind is PathEffect['kind'] => Object.hasOwn(KINDS, kind);

/** The parts `effect` paints from `sources`, in its sources' order, or
 *  `null` when a source it needs is missing — a tween's spine among them,
 *  where it names one — or its kind is not one this build knows. */
export function effectParts(effect: PathEffect, sources: readonly (EffectSource | null)[]): DerivedPart[] | null {
  const [a, b] = sources;
  if (!a) return null;
  switch (effect.kind) {
    case 'roughen':
      return [{ path: roughenPath(a.world, effect), fill: a.fill, stroke: a.stroke }];
    case 'zigzag':
      return [{ path: zigzagPath(a.world, effect), fill: a.fill, stroke: a.stroke }];
    case 'puckerBloat':
      return [{ path: puckerBloatPath(a.world, effect), fill: a.fill, stroke: a.stroke }];
  }
  if (!b) return null;
  switch (effect.kind) {
    case 'tween': {
      if (sources.length < 3) return tweenParts(effect, a, b);
      const spine = sources[2];
      return spine ? tweenParts(effect, a, b, spine.world) : null;
    }
    case 'bendAlong': {
      const path = bendAlongPath(a.world, b.world, effect);
      return path === null ? null : [{ path, fill: a.fill, stroke: a.stroke }];
    }
    case 'repeatAlong':
      return repeatAlongPath(a.world, b.world, effect).map((path) => ({ path, fill: a.fill, stroke: a.stroke }));
    case 'textAlong':
      return textAlongParts(effect, a.items?.() ?? [wholeItem(a)], b.world);
  }
  // A kind this build does not know, as a document saved before a rename holds.
  return null;
}
