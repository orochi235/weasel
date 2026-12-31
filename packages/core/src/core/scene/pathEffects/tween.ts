/**
 * A tween's steps: where each sits between its two sources — evenly by
 * count, or a fixed distance apart — and, with a spine, laid along it.
 */
import {
  boundsOfPath, measurePath, multiply, prepareTween, rotate, rotatePathAbout, transformPath, translate, wrapAngle,
  lerp,
  type TweenPathsOptions, type Path, type PathMeasure,
} from '@weasel-js/geom';
import { lerpFill, lerpStroke } from '@weasel-js/paint';
import { isDev } from '@weasel-js/registry';
import type { DerivedPart } from '../derived/derivedParts';
import type { EffectSource, PathEffectOptions } from './source';

/** Steps between two shapes. Its sources are `[from, to]`, or
 *  `[from, to, spine]` to lay the steps along a third path. A source painted
 *  in several parts, such as another tween, is tweened as its joined outline
 *  in its node's own paint: two such sources have no pairing of their parts. */
export interface TweenEffect extends TweenPathsOptions, PathEffectOptions {
  kind: 'tween';
  /** How many shapes stand between the two sources, spacing by count. */
  steps: number;
  /**
   * How the steps are spaced. `'count'` puts `steps` of them evenly between
   * the sources; `'distance'` puts one every `distance` along the run from
   * the first source, as many as fit short of the second, so the last gap is
   * whatever is left. Default `'count'`.
   */
  spaceBy?: 'count' | 'distance';
  /** Distance from one shape's middle to the next, spacing by distance —
   *  along the spine where there is one. Spacing by count when unset. */
  distance?: number;
  /**
   * Interpolate each source's rotation as a turn about its middle, rather
   * than moving every point in a straight line — so a shape turned 90° at
   * one end turns through 45° halfway instead of shrinking there. Default
   * `true`; it applies where both sources are turned boxes.
   */
  rotate?: boolean;
  /** With a spine, turn each step by how far the spine's heading where it
   *  sits differs from the straight run between the sources. Default
   *  `false`, which only moves them. */
  orient?: boolean;
}

const EPS = 1e-9;
/** The most steps one tween stands between its sources. */
export const MAX_TWEEN_STEPS = 4096;

function capped(n: number): number {
  if (!(n <= MAX_TWEEN_STEPS)) {
    if (isDev()) console.warn(`[weasel] tween: ${n} steps asked for; drawing ${MAX_TWEEN_STEPS}`);
    return MAX_TWEEN_STEPS;
  }
  return n;
}

/** The fractions of the way from the first source to the second that the
 *  steps sit at, over a run `length` long. */
export function tweenStations(effect: TweenEffect, length: number): number[] {
  const out: number[] = [];
  const d = effect.distance;
  if (effect.spaceBy === 'distance' && d !== undefined && d > 0) {
    if (!(length > 0)) return out;
    const end = length - EPS * Math.max(length, 1);
    const n = capped(Math.max(Math.ceil(end / d) - 1, 0));
    for (let i = 1; i <= n; i++) out.push((i * d) / length);
    return out;
  }
  const steps = capped(Math.max(Math.floor(effect.steps), 0) || 0);
  for (let i = 1; i <= steps; i++) out.push(i / (steps + 1));
  return out;
}

/** The middle a source's steps are interpolated about: its turn's center
 *  where it is a turned box, else its outline's bounds' middle. */
type OutlinedSource = EffectSource & { world: Path };

function middleOf(source: OutlinedSource): { x: number; y: number } {
  if (source.framed) return { x: source.framed.cx, y: source.framed.cy };
  const b = boundsOfPath(source.world);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** The parts of `effect` between `a` and `b`, along `spine` when given.
 *  `null` when the spine has no length to measure. */
export function tweenParts(effect: TweenEffect, a: OutlinedSource, b: OutlinedSource, spine?: Path): DerivedPart[] | null {
  const from = middleOf(a);
  const to = middleOf(b);
  const along: PathMeasure | null = spine === undefined ? null : measurePath(spine);
  if (spine !== undefined && !(along !== null && along.length > 0)) return null;
  const stations = tweenStations(effect, along ? along.length : Math.hypot(to.x - from.x, to.y - from.y));
  if (stations.length === 0) return [];

  const turned = (effect.rotate ?? true) && a.framed !== undefined && b.framed !== undefined
    ? { a: a.framed, b: b.framed }
    : null;
  const tween = turned
    ? prepareTween(turned.a.path, turned.b.path, effect)
    : prepareTween(a.world, b.world, effect);
  // The shorter way round, so a turn of 350° reads as -10°.
  const turn = turned ? wrapAngle(turned.b.rotation - turned.a.rotation, 'sign') : 0;
  const chord = Math.atan2(to.y - from.y, to.x - from.x);
  return stations.map((t) => {
    let path: Path = tween.at(t);
    if (turned) {
      const cx = lerp(turned.a.cx, turned.b.cx, t);
      const cy = lerp(turned.a.cy, turned.b.cy, t);
      const rotation = turned.a.rotation + turn * t;
      if (rotation !== 0) path = rotatePathAbout(path, cx, cy, rotation);
    }
    if (along) {
      const { point, tangent } = along.at(t * along.length);
      const angle = effect.orient ? Math.atan2(tangent.y, tangent.x) - chord : 0;
      const middle = { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
      path = transformPath(path, multiply(translate(point.x, point.y), multiply(rotate(angle), translate(-middle.x, -middle.y))));
    }
    return { path, fill: lerpFill(a.fill, b.fill, t) ?? null, stroke: lerpStroke(a.stroke, b.stroke, t) ?? null };
  });
}
