/**
 * Path data as SMIL interpolates it: two `d` values whose commands match move number by number,
 * whatever separators each was written with; any other pair steps.
 */
import { lerp } from '@weasel-js/geom';

/** Every number in a path string. */
export const PATH_NUMBERS = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;

/** A path string split into its numbers and the syntax around them. */
export interface PathParts {
  readonly numbers: number[];
  readonly gaps: string[];
}

export const pathPartsOf = (d: string): PathParts => ({ numbers: (d.match(PATH_NUMBERS) ?? []).map(Number), gaps: d.split(PATH_NUMBERS) });

/** Whether two paths have the same commands in the same places, separators aside. */
export function sameCommands(a: PathParts, b: PathParts): boolean {
  return a.numbers.length === b.numbers.length && a.gaps.every((g, i) => g.replace(/[\s,]+/g, '') === b.gaps[i].replace(/[\s,]+/g, ''));
}

/** `gaps` with `numbers` put back between them; a space parts two numbers the template wrote with nothing between. */
export function writePathData(gaps: readonly string[], numbers: readonly number[]): string {
  let out = gaps[0];
  for (let i = 0; i < numbers.length; i++) {
    const gap = gaps[i + 1];
    out += `${+numbers[i].toFixed(6)}${gap === '' && i < numbers.length - 1 ? ' ' : gap}`;
  }
  return out;
}

/** `from` to `to` at `t`, number by number, where both have the same commands; `from` until halfway where not. */
export function lerpPathData(from: string, to: string, t: number): string {
  const a = pathPartsOf(from);
  const b = pathPartsOf(to);
  if (!sameCommands(a, b)) return t < 0.5 ? from : to;
  return writePathData(a.gaps, a.numbers.map((n, i) => lerp(n, b.numbers[i], t)));
}
