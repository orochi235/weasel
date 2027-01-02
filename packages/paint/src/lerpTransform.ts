/** Interpolating the `transform` of a radial or conic gradient. */
import { composePatternTransform, decomposePatternTransform, type PatternTransform } from './patternTransform';
import { lerp } from './scalar';
import { lerpAngle } from './shortArc';

const IDENTITY: PatternTransform = [1, 0, 0, 1];

/** `m` as the stretch that makes the same ellipse of a circle: symmetric and never mirrored, with the turn that `m`
 *  gives the circle first, which does not show, left out. */
function stretchOf([a, b, c, d]: PatternTransform): PatternTransform {
  // A mirror of the circle first shows no more than a turn of it does.
  const side = a * d - b * c < 0 ? -1 : 1;
  const e = c * side, f = d * side;
  const turn = Math.atan2(b - e, a + f);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const skew = b * cos - f * sin;
  return [a * cos - e * sin, skew, skew, b * sin + f * cos];
}

/** A radial gradient's transform `t` of the way from `a` to `b`: each ellipse's stretch, which passes through no
 *  flattened one between two that are not, however the two are turned or mirrored. */
export function lerpEllipse(a: PatternTransform | undefined, b: PatternTransform | undefined, t: number): PatternTransform | undefined {
  if (a === undefined && b === undefined) return undefined;
  const p = stretchOf(a ?? IDENTITY), q = stretchOf(b ?? IDENTITY);
  return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), lerp(p[3], q[3], t)];
}

/** A conic gradient's transform `t` of the way from `a` to `b`, by its parts, turning the short way round. Between a
 *  mirrored one and one that is not, it is flat at one `t`. */
export function lerpTurned(a: PatternTransform | undefined, b: PatternTransform | undefined, t: number): PatternTransform | undefined {
  if (a === undefined && b === undefined) return undefined;
  const p = decomposePatternTransform(a), q = decomposePatternTransform(b);
  return composePatternTransform({
    rotation: lerpAngle(p.rotation, q.rotation, t),
    scaleX: lerp(p.scaleX, q.scaleX, t),
    scaleY: lerp(p.scaleY, q.scaleY, t),
    skewX: lerp(p.skewX, q.skewX, t),
  });
}
