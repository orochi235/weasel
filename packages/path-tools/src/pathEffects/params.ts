/**
 * Path-effect settings read from action params: each field taken only when it
 * is the right type, so a slider's number or a toggle's boolean passes and a
 * stray value is ignored rather than written into a document, and each count
 * held within its form's bounds.
 */
import type {
  BendAlongEffect, TweenEffect, PathEffect, PuckerBloatEffect, RepeatAlongEffect, RoughenEffect, TextAlongEffect, ZigzagEffect,
} from '@weasel-js/core';
import { effectSettingDefaults, PATH_EFFECT_PARAMS } from './effectForms';
import { getOwn, isFiniteNumber } from '@weasel-js/registry';

type Params = Record<string, unknown> | undefined;

const num = (v: unknown): number | undefined => (isFiniteNumber(v) ? v : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | undefined =>
  (typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : undefined);

/** `v` as a whole count within the bounds `kind`'s form gives `field`, so a stray huge value cannot multiply the
 *  shapes or points every derivation builds. */
function countOf(kind: PathEffect['kind'], field: string, v: unknown): number | undefined {
  const n = num(v);
  if (n === undefined) return undefined;
  const leaf = getOwn(PATH_EFFECT_PARAMS[kind].children, field) as { min?: number; max?: number } | undefined;
  return Math.min(Math.max(Math.round(n), leaf?.min ?? 0), leaf?.max ?? Number.POSITIVE_INFINITY);
}

/** A repeat's spacing: a finite number, at least 0, or `Infinity`, which `RepeatAlongPathOptions.spacing` documents
 *  as one copy on an open spine and none round a closed one. */
const spacingOf = (v: unknown): number | undefined =>
  (v === Number.POSITIVE_INFINITY ? v : num(v) === undefined ? undefined : Math.max(num(v)!, 0));

/** `fields` without the entries left `undefined`. */
function defined<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** The settings of a `kind` effect that `params` names. */
export function effectSettings(kind: PathEffect['kind'], params: Params): Partial<PathEffect> {
  const p = params ?? {};
  switch (kind) {
    case 'tween':
      return defined<Partial<TweenEffect>>({
        steps: countOf(kind, 'steps', p.steps),
        autoAlign: bool(p.autoAlign),
        startOffset: num(p.startOffset) === undefined ? undefined : Math.round(num(p.startOffset)!),
        reverse: bool(p.reverse),
        rotate: bool(p.rotate),
        spaceBy: oneOf(p.spaceBy, ['count', 'distance'] as const),
        distance: num(p.distance) === undefined ? undefined : Math.max(num(p.distance)!, 0.01),
        orient: bool(p.orient),
      });
    case 'bendAlong':
      return defined<Partial<BendAlongEffect>>({
        fit: oneOf(p.fit, ['stretch', 'natural'] as const),
        baseline: num(p.baseline),
        flip: bool(p.flip),
        tolerance: num(p.tolerance) === undefined ? undefined : Math.max(num(p.tolerance)!, 0.01),
      });
    case 'repeatAlong':
      return defined<Partial<RepeatAlongEffect>>({
        count: countOf(kind, 'count', p.count),
        spacing: spacingOf(p.spacing),
        align: oneOf(p.align, ['start', 'center', 'end'] as const),
        offset: num(p.offset),
        orient: bool(p.orient),
      });
    case 'textAlong':
      return defined<Partial<TextAlongEffect>>({
        align: oneOf(p.align, ['start', 'center', 'end'] as const),
        start: num(p.start) === undefined ? undefined : Math.min(Math.max(num(p.start)!, 0), 1),
        shift: num(p.shift),
        anchor: oneOf(p.anchor, ['baseline', 'center'] as const),
        overflow: oneOf(p.overflow, ['clip', 'fit'] as const),
        side: oneOf(p.side, ['auto', 'path', 'flipped'] as const),
      });
    case 'roughen':
      return defined<Partial<RoughenEffect>>({
        size: num(p.size) === undefined ? undefined : Math.max(num(p.size)!, 0),
        detail: countOf(kind, 'detail', p.detail),
        seed: num(p.seed) === undefined ? undefined : Math.round(num(p.seed)!),
      });
    case 'zigzag':
      return defined<Partial<ZigzagEffect>>({
        size: num(p.size),
        ridges: countOf(kind, 'ridges', p.ridges),
        smooth: bool(p.smooth),
      });
    case 'puckerBloat':
      return defined<Partial<PuckerBloatEffect>>({ amount: num(p.amount) });
  }
}

/** The default of `kind`'s required setting `field`, from its form. */
const required = (kind: PathEffect['kind'], field: string): number => getOwn(effectSettingDefaults(kind), field) as number;

/**
 * `effect` with the settings `params` names laid over it. A tween's
 * `reverse: 'auto'` clears its direction, handing it back to `autoAlign`; a tween spacing by distance with none set
 * takes the form's, which the core would otherwise read as spacing by count.
 */
export function withEffectSettings(effect: PathEffect, params: Params): PathEffect {
  const next = { ...effect, ...effectSettings(effect.kind, params) } as PathEffect;
  if (next.kind === 'tween' && params?.reverse === 'auto') delete next.reverse;
  if (next.kind === 'tween' && next.spaceBy === 'distance' && next.distance === undefined) next.distance = required('tween', 'distance');
  return next;
}

/** What a new effect of `kind` starts from, before its params: the settings it cannot leave unset, at their
 *  forms' defaults. */
export const EFFECT_DEFAULTS: { [K in PathEffect['kind']]: Extract<PathEffect, { kind: K }> } = {
  tween: { kind: 'tween', steps: required('tween', 'steps') },
  bendAlong: { kind: 'bendAlong' },
  // Stated, since an unset count is as many as fit under a spacing: the form's Count would not be what it paints.
  repeatAlong: { kind: 'repeatAlong', count: required('repeatAlong', 'count') },
  textAlong: { kind: 'textAlong', hideSources: true },
  roughen: { kind: 'roughen', size: required('roughen', 'size'), hideSources: true },
  zigzag: { kind: 'zigzag', size: required('zigzag', 'size'), hideSources: true },
  puckerBloat: { kind: 'puckerBloat', amount: required('puckerBloat', 'amount'), hideSources: true },
};

/**
 * A new effect of `kind` with the settings `params` names, `hideSources`
 * among them. Only here: an edit flipping it would leave the sources' hidden
 * flags as they were.
 */
export function newEffect(kind: PathEffect['kind'], params: Params): PathEffect {
  const effect = withEffectSettings(EFFECT_DEFAULTS[kind], params);
  const hideSources = bool(params?.hideSources);
  if (hideSources === undefined) return effect;
  const { hideSources: _, ...rest } = effect;
  return (hideSources ? { ...rest, hideSources } : rest) as PathEffect;
}
