/**
 * SVG transform attribute helpers: parses a `transform` list into a single 2x3
 * affine matrix, and exposes the mappers that collapse `transform=` onto leaf
 * geometry at parse time.
 */

import { type Rect, DEG_TO_RAD, SINGULAR_RATIO, transformPoint, invert, multiply, trimNumber } from '@weasel-js/geom';
import type { Matrix } from '../types';
import { IDENTITY_MATRIX } from '../types';
import { getOwn } from '@weasel-js/registry';

/** Compose two 2x3 affines: `multiply(a, b)` applies `b` first, then `a`. The
 *  kernel's own composition — `Matrix` is `Affine`, so nothing converts. */
export { multiply };

/** geom's `transformPoint` in the `{x, y}` spelling the rest of this package works in. */
export function applyMatrix(m: Matrix, x: number, y: number): { x: number; y: number } {
  const [px, py] = transformPoint(m, x, y);
  return { x: px, y: py };
}

/** True if `m` is the identity within a small epsilon. */
export function isIdentity(m: Matrix, eps = 1e-9): boolean {
  return (
    Math.abs(m[0] - 1) < eps &&
    Math.abs(m[1]) < eps &&
    Math.abs(m[2]) < eps &&
    Math.abs(m[3] - 1) < eps &&
    Math.abs(m[4]) < eps &&
    Math.abs(m[5]) < eps
  );
}

/** One argument and the comma-wsp before it. SVG's number grammar lets two numbers abut where the
 *  second cannot continue the first, as minifiers write them: `1-2` is 1, -2 and `.5.5` is .5, .5. */
const ARG = /(\s*,\s*|\s*)([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/y;
/** One function and the comma-wsp before it, which the first function has none of. */
const FUNCTION = /\s*(,?)\s*([A-Za-z]+)\s*\(([^)]*)\)\s*/y;

/** How many arguments each function takes, under its name as SVG spells it: the names are case-sensitive. */
const ARITY: Readonly<Record<string, readonly number[]>> = {
  matrix: [6], translate: [1, 2], scale: [1, 2], rotate: [1, 3], skewX: [1], skewY: [1],
};

/** An SVG number list (a function's arguments, a `viewBox`, a `rotate`), or `null` when it is not wholly
 *  finite numbers separated by comma-wsp. */
export function readNumbers(args: string): number[] | null {
  const s = args.trim();
  const nums: number[] = [];
  ARG.lastIndex = 0;
  while (ARG.lastIndex < s.length) {
    const first = ARG.lastIndex === 0;
    const m = ARG.exec(s);
    if (m === null || (first && m[1] !== '')) return null;
    nums.push(Number(m[2]));
  }
  return nums.every(Number.isFinite) ? nums : null;
}

function functionMatrix(name: string, nums: readonly number[]): Matrix {
  switch (name) {
    case 'matrix': return [nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]];
    case 'translate': return [1, 0, 0, 1, nums[0], nums[1] ?? 0];
    case 'scale': return [nums[0], 0, 0, nums[1] ?? nums[0], 0, 0];
    case 'rotate': {
      const ang = nums[0] * DEG_TO_RAD;
      const rot: Matrix = [Math.cos(ang), Math.sin(ang), -Math.sin(ang), Math.cos(ang), 0, 0];
      if (nums.length < 3) return rot;
      // rotate(angle, cx, cy) = translate(cx,cy) * rotate * translate(-cx,-cy)
      return multiply(multiply([1, 0, 0, 1, nums[1], nums[2]], rot), [1, 0, 0, 1, -nums[1], -nums[2]]);
    }
    default: {
      const t = Math.tan(nums[0] * DEG_TO_RAD);
      return name === 'skewX' ? [1, 0, t, 1, 0, 0] : [1, t, 0, 1, 0, 0];
    }
  }
}

/** One function of a transform attribute's list, by SVG's name for it. */
export interface TransformCall { readonly name: string; readonly nums: readonly number[] }

/** The functions of the attribute `attr`, each with a number of arguments it takes, or what keeps it from being such
 *  a list. */
export function readTransformCalls(attr: string): TransformCall[] | { readonly error: string } {
  if (attr.trim() === '' || attr.trim() === 'none') return [];
  const calls: TransformCall[] = [];
  FUNCTION.lastIndex = 0;
  while (FUNCTION.lastIndex < attr.length && attr.slice(FUNCTION.lastIndex).trim() !== '') {
    const first = FUNCTION.lastIndex === 0;
    const match = FUNCTION.exec(attr);
    if (match === null || (first && match[1] !== '')) return { error: `transform "${attr}" is not a transform list; it is ignored` };
    const [, , name, args] = match;
    const arity = getOwn(ARITY, name);
    if (arity === undefined) return { error: `unsupported transform function: ${name}; transform "${attr}" is ignored` };
    const nums = readNumbers(args);
    if (nums === null || !arity.includes(nums.length)) {
      return { error: `transform "${attr}" has ${name}(${args.trim()}), which takes ${arity.join(' or ')} numbers; it is ignored` };
    }
    calls.push({ name, nums });
  }
  return calls;
}

/**
 * Parse an SVG `transform="..."` string into a single 2x3 matrix. In
 * `transform="A B"`, the rightmost function is applied first to a point's
 * local coordinates. A list that does not parse whole (an unknown function, a
 * function with the wrong number of arguments, an argument that is not a
 * number, or text between functions) is ignored whole, as browsers ignore it,
 * with a warning. So is one whose finite arguments compose into a matrix that
 * is not finite.
 */
export function parseTransform(
  attr: string | null | undefined,
  onWarn?: (message: string) => void,
): Matrix {
  const calls = readTransformCalls(attr ?? '');
  if ('error' in calls) {
    onWarn?.(calls.error);
    return IDENTITY_MATRIX;
  }
  const result = calls.reduce<Matrix>((m, { name, nums }) => multiply(m, functionMatrix(name, nums)), IDENTITY_MATRIX);
  if (!result.every(Number.isFinite)) {
    onWarn?.(`transform "${attr}" composes to a matrix that is not finite; it is ignored`);
    return IDENTITY_MATRIX;
  }
  return result;
}

/**
 * Re-express an element's own `transform` in the frame its inherited `ctm`
 * maps into: `ctm * local * ctm⁻¹`.
 *
 * A leaf's geometry is baked through `ctm` at parse time, so its own
 * transform has to move with it. Decomposing the raw local matrix against
 * bounds that have already been through `ctm` compares two different
 * coordinate spaces, and a rotation inside a translated `<g>` fails to
 * decompose for no reason but the offset.
 *
 * `null` when `@weasel-js/geom`'s `invert` finds `ctm` singular: the geometry
 * has collapsed through it, and the local transform has no frame to live in.
 */
export function rebaseTransform(ctm: Matrix, local: Matrix): Matrix | null {
  const inv = invert(ctm);
  if (!inv) return null;
  return multiply(multiply(ctm, local), inv);
}

/** Try to factor `m` as "rotation by theta about (cx, cy)". Returns the
 *  angle in radians when `m` moves no point within `reach` of the pivot more
 *  than `eps` from where that pure rotation puts it. Returns `null` otherwise:
 *  a scale near 1 is still a visible change across a wide shape.
 *
 *  Pure rotation about (cx, cy) has the matrix form:
 *    [ cos  -sin   cx - cx*cos + cy*sin ]
 *    [ sin   cos   cy - cx*sin - cy*cos ]
 */
export function decomposeRotation(
  m: Matrix,
  cx: number,
  cy: number,
  eps = 1e-4,
  reach = 1,
): number | null {
  const [a, b, c, d, e, f] = m;
  const theta = Math.atan2(b - c, a + d);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  // The linear part's distance from that rotation bounds how far it moves a point `reach` from the pivot.
  const off = Math.hypot(a - cos, b - sin, c + sin, d - cos) * Math.max(1, reach);
  if (!(off <= eps)) return null;
  const expectedE = cx - cx * cos + cy * sin;
  const expectedF = cy - cx * sin - cy * cos;
  if (Math.abs(e - expectedE) > eps) return null;
  if (Math.abs(f - expectedF) > eps) return null;
  return theta;
}

/** Whether `m`'s linear part moves no corner of a `box` of that size off where a rotation by `turn` puts it, past
 *  rounding: `decomposeRotation`'s tolerance is on coefficients, which a large box multiplies. */
export function rotatesOnly(m: Matrix, turn: number, box: { width: number; height: number }): boolean {
  const [a, b, c, d] = m;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const span = 2e-6 * Math.max(1, box.width, box.height);
  return Math.abs(a - cos) * box.width + Math.abs(c + sin) * box.height <= span
    && Math.abs(b - sin) * box.width + Math.abs(d - cos) * box.height <= span;
}

/** A turn about the box's own center, allowing for the pivot the SVG writer rounds to six places. */
export function rotationOfBox(m: Matrix, box: Rect): number | null {
  const { x, y, width, height } = box;
  const eps = Math.max(2e-6, 1e-4 * Math.min(1, Math.max(width, height)));
  const turn = decomposeRotation(m, x + width / 2, y + height / 2, eps, Math.hypot(width, height) / 2);
  return turn !== null && rotatesOnly(m, turn, box) ? turn : null;
}

/** Best-effort rotational-component extraction for a general matrix (any
 *  scale + rotation, ignoring translation). For a non-uniform matrix the
 *  "rotation" is ambiguous; we report atan2(b, a) which corresponds to where
 *  the +x basis vector points.
 */
export function rotationComponent(m: Matrix): number {
  return Math.atan2(m[1], m[0]);
}

/** The decimals a coefficient of `n` is written to: six significant digits at least, where `trimNumber`'s fixed places
 *  would round a small scale to 0. */
const placesOf = (n: number): number =>
  (n === 0 || !Number.isFinite(n) ? 6 : Math.max(6, 5 - Math.floor(Math.log10(Math.abs(n)))));

const trimCoefficient = (n: number): string => trimNumber(n, placesOf(n));

/** How far off a rounded coefficient can be read back. */
export const coefficientSlack = (n: number): number => n === 0 ? 0 : 0.5 * 10 ** -Math.min(100, placesOf(n));

/** Whether coefficient rounding risks losing a significant part of the matrix's smallest stretch. */
export function needsFullPrecision(m: Matrix): boolean {
  const [a, b, c, d] = m;
  const det = Math.abs(a * d - b * c);
  if (!(det > 0)) return false;
  const magnitude = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  const error = Math.max(coefficientSlack(a), coefficientSlack(b), coefficientSlack(c), coefficientSlack(d));
  return (det <= 16 * magnitude * error || det <= 16 * magnitude * magnitude * SINGULAR_RATIO) && invert(m) !== null;
}

/** Format a matrix as an SVG `matrix(a b c d e f)` value, or `null` when `m`
 *  is (effectively) the identity, so the caller can omit the attribute. Its
 *  linear part keeps its significant digits, since a tiny scale of huge
 *  coordinates draws at a visible size. */
export function formatMatrix(m: Matrix): string | null {
  if (isIdentity(m)) return null;
  const full = needsFullPrecision(m);
  return `matrix(${m.map((n, i) => (i >= 4 ? trimNumber(n) : full ? String(n) : trimCoefficient(n))).join(' ')})`;
}

export { trimNumber };
