/**
 * The path effects, each as the parts it paints from its sources: a tween's
 * steps between two shapes, a shape bent along a spine, copies of a shape
 * along a path, text laid along a path, and one shape roughened, zigzagged,
 * or puckered and bloated.
 */
import {
  boundsOfPath, type Path, bendAlongPath, puckerBloatPath, roughenPath, zigzagPath, type BendAlongPathOptions,
  multiply, rotate, stationsAlongPath, transformPath, translate, type Rect,
  type PuckerBloatPathOptions, type RepeatAlongPathOptions, type RoughenPathOptions, type ZigzagPathOptions,
} from '@weasel-js/geom';
import { getOwn, isFiniteNumber, isPlainObject } from '@weasel-js/registry';
import type { DerivedPart } from '../derived/derivedParts';
import { tweenParts, type TweenEffect } from './tween';
import type { EffectSource, PathEffectOptions } from './source';
import { textAlongParts, wholeItem, type TextAlongEffect } from './textAlong';

export type { TweenEffect, PathEffectOptions, TextAlongEffect };

/** A shape bent along a spine. Its sources are `[shape, spine]`. */
export interface BendAlongEffect extends Omit<BendAlongPathOptions, 'frame'>, PathEffectOptions {
  kind: 'bendAlong';
}

/** Copies of a shape along a path. Its sources are `[shape, path]`. */
export interface RepeatAlongEffect extends Omit<RepeatAlongPathOptions, 'flattenTolerance' | 'frame'>, PathEffectOptions {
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
export interface PuckerBloatEffect extends Omit<PuckerBloatPathOptions, 'center'>, PathEffectOptions {
  kind: 'puckerBloat';
}

/** A path effect, as a node's `data.pathEffect` holds it. */
export type PathEffect =
  | TweenEffect | BendAlongEffect | RepeatAlongEffect | TextAlongEffect | RoughenEffect | ZigzagEffect | PuckerBloatEffect;

type OptionCheck = (value: unknown) => boolean;
type OptionChecks<T> = { [Key in keyof T]-?: OptionCheck };
type KindRules = {
  [Kind in PathEffect['kind']]: {
    laysItems?: true;
    sources: readonly [min: number, max: number];
    options: OptionChecks<Omit<Extract<PathEffect, { kind: Kind }>, 'kind' | keyof PathEffectOptions>>;
  };
};

const optional = (check: OptionCheck): OptionCheck => (value) => value === undefined || check(value);
const number = optional(isFiniteNumber);
const numberWithFallback = optional((value) => typeof value === 'number');
const boolean = optional((value) => typeof value === 'boolean');
const oneOf = (...choices: string[]): OptionCheck => optional((value) => typeof value === 'string' && choices.includes(value));
const align = oneOf('start', 'center', 'end');
const COMMON_OPTIONS: OptionChecks<PathEffectOptions> = {
  hideSources: boolean,
  foundHidden: optional((value) => Array.isArray(value) && value.every((v) => typeof v === 'string' || isFiniteNumber(v))),
};

const KINDS: KindRules = {
  textAlong: {
    laysItems: true, sources: [2, 2],
    options: {
      align, start: number, shift: numberWithFallback, anchor: oneOf('baseline', 'center'),
      overflow: oneOf('clip', 'fit'), side: oneOf('auto', 'path', 'flipped'),
    },
  },
  tween: {
    sources: [2, 3],
    options: {
      steps: isFiniteNumber, autoAlign: boolean, startOffset: number, reverse: boolean,
      spaceBy: oneOf('count', 'distance'), distance: number, rotate: boolean, orient: boolean,
    },
  },
  bendAlong: { sources: [2, 2], options: { fit: oneOf('stretch', 'natural'), baseline: number, flip: boolean, tolerance: number } },
  repeatAlong: { sources: [2, 2], options: { count: numberWithFallback, spacing: optional((value) => value === Infinity || isFiniteNumber(value)), align, offset: number, orient: boolean } },
  roughen: { sources: [1, 1], options: { size: isFiniteNumber, detail: numberWithFallback, seed: number } },
  zigzag: { sources: [1, 1], options: { size: isFiniteNumber, ridges: numberWithFallback, smooth: boolean } },
  puckerBloat: { sources: [1, 1], options: { amount: isFiniteNumber } },
};

/** Whether an effect of `kind` lays its first source out as items, as `textAlong` lays text's glyphs, rather than
 *  deriving from that source's whole path. */
export const effectLaysItems = (kind: PathEffect['kind']): boolean => getOwn(KINDS, kind)?.laysItems === true;

/** Every path effect kind this build knows, in menu order. */
export const PATH_EFFECT_KINDS = Object.keys(KINDS) as readonly PathEffect['kind'][];

/** Whether `kind` is a path effect kind this build knows. */
export const isPathEffectKind = (kind: string): kind is PathEffect['kind'] => Object.hasOwn(KINDS, kind);

/** Effect kinds a save may hold under an earlier name, by their current names. */
export const RENAMED_KINDS: Readonly<Record<string, PathEffect['kind']>> = { blend: 'tween' };

/** Whether `count` falls outside the source range of a known kind. */
export function sourceCountFault(kind: PathEffect['kind'], count: number): string | null {
  const rules = getOwn(KINDS, kind);
  if (!rules) return null;
  const [min, max] = rules.sources;
  if (Number.isInteger(count) && count >= min && count <= max) return null;
  return `${kind} requires ${min === max ? min : `${min} to ${max}`} source(s), got ${count}`;
}

/** What is wrong with a saved effect and its source count, or `null` when core can read it. */
export function pathEffectFault(value: unknown, sourceCount: number): string | null {
  if (!isPlainObject(value) || typeof value.kind !== 'string') return 'has no kind';
  const kind = getOwn(RENAMED_KINDS, value.kind) ?? value.kind;
  if (!isPathEffectKind(kind)) return 'has an unknown kind';
  const rules = getOwn(KINDS, kind)!;
  if (sourceCountFault(kind, sourceCount)) return 'has the wrong number of sources';
  for (const [key, check] of [...Object.entries(COMMON_OPTIONS), ...Object.entries(rules.options)]) {
    if (!check(getOwn(value, key))) return `has a missing or invalid ${key}`;
  }
  return null;
}

/** The parts `effect` paints from `sources`, in its sources' order, or
 *  `null` when a source it needs is missing — a tween's spine among them,
 *  where it names one — or its kind is not one this build knows. An effect
 *  that takes its paint from its first source runs over each painted part of
 *  one that has them, every part in the frame of the whole, so they deform as
 *  one shape and each keeps its paint. */
export function effectParts(effect: PathEffect, sources: readonly (EffectSource | null)[]): DerivedPart[] | null {
  const [a, b] = sources;
  if (!a) return null;
  if (effect.kind === 'textAlong') {
    if (b?.world == null) return null;
    const items = a.items?.() ?? (a.world === null ? null : [wholeItem({ ...a, world: a.world })]);
    return items === null ? null : textAlongParts(effect, items, b.world);
  }
  if (a.world === null) return null;
  const pieces: readonly DerivedPart[] = a.parts ?? [{ path: a.world, fill: a.fill, stroke: a.stroke }];
  const frame = a.parts === undefined ? undefined : boundsOfPath(a.world);
  const each = (fn: (path: Path) => Path | Path[] | null): DerivedPart[] =>
    pieces.flatMap((part) => {
      const out = fn(part.path);
      return out === null ? [] : (Array.isArray(out) ? out : [out]).map((path) => ({ ...part, path }));
    });
  switch (effect.kind) {
    case 'roughen':
      return each((path) => roughenPath(path, effect));
    case 'zigzag':
      return each((path) => zigzagPath(path, effect));
    case 'puckerBloat': {
      const center = frame && { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
      return each((path) => puckerBloatPath(path, center ? { ...effect, center } : effect));
    }
  }
  if (!b || b.world === null) return null;
  const path = b.world;
  switch (effect.kind) {
    case 'tween': {
      const spine = sources[2]?.world;
      if (sources.length >= 3 && spine == null) return null;
      return tweenParts(effect, { ...a, world: a.world }, { ...b, world: path }, spine ?? undefined);
    }
    case 'bendAlong': {
      const parts = each((part) => bendAlongPath(part, path, frame ? { ...effect, frame } : effect));
      return parts.length === 0 ? null : parts;
    }
    case 'repeatAlong':
      return repeatParts(pieces, path, frame ?? boundsOfPath(a.world), effect);
  }
  // A kind this build does not know, as a document saved before a rename holds.
  return null;
}

function repeatParts(parts: readonly DerivedPart[], path: Path, frame: Rect, effect: RepeatAlongEffect): DerivedPart[] {
  if (parts.length === 0) return [];
  const origin = translate(-(frame.x + frame.width / 2), -(frame.y + frame.height / 2));
  return stationsAlongPath(path, effect, frame.width).flatMap(({ point, angle }) => {
    const place = translate(point.x, point.y);
    const transform = effect.orient === false ? multiply(place, origin) : multiply(place, multiply(rotate(angle), origin));
    return parts.map((part) => ({ ...part, path: transformPath(part.path, transform) }));
  });
}
