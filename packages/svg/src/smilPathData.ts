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
  /** The text before each number, and after the last. */
  readonly gaps: string[];
}

const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy;
const COMMAND = /[mlhvcsqtaz]/i;
/** How many numbers each command takes per segment. */
const ARGS: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** `d`'s numbers and the syntax around them, read as its commands take them: an arc's flags are one digit each, so
 *  `A10 10 0 0120 0` has flags 0 and 1 and an x of 20. */
export function pathPartsOf(d: string): PathParts {
  const numbers: number[] = [];
  const gaps: string[] = [];
  let gap = '';
  let command = '';
  let arg = 0;
  for (let i = 0; i < d.length;) {
    const c = d[i];
    if (COMMAND.test(c)) {
      command = c.toLowerCase();
      arg = 0;
      gap += c;
      i += 1;
      continue;
    }
    const args = ARGS[command] ?? 0;
    if (args > 0 && arg === args) arg = 0;
    const flag = command === 'a' && (arg === 3 || arg === 4) && (c === '0' || c === '1');
    NUMBER.lastIndex = i;
    const text = flag ? c : NUMBER.exec(d)?.[0];
    if (!text) {
      gap += c;
      i += 1;
      continue;
    }
    numbers.push(Number(text));
    gaps.push(gap);
    gap = '';
    arg += 1;
    i += text.length;
  }
  gaps.push(gap);
  return { numbers, gaps };
}

/** Whether two paths have the same commands in the same places, separators aside. */
export function sameCommands(a: PathParts, b: PathParts): boolean {
  return a.numbers.length === b.numbers.length && a.gaps.every((g, i) => g.replace(/[\s,]+/g, '') === b.gaps[i].replace(/[\s,]+/g, ''));
}

/** `gaps` with `numbers` put back between them; a space parts two numbers the template wrote with nothing between. */
export function writePathData(gaps: readonly string[], numbers: readonly number[]): string {
  let out = '';
  for (let i = 0; i < numbers.length; i++) out += `${gaps[i] === '' && i > 0 ? ' ' : gaps[i]}${+numbers[i].toFixed(6)}`;
  return out + gaps[numbers.length];
}

/** `from` to `to` at `t`, number by number, where both have the same commands; `from` until halfway where not. */
export function lerpPathData(from: string, to: string, t: number): string {
  const a = pathPartsOf(from);
  const b = pathPartsOf(to);
  if (!sameCommands(a, b)) return t < 0.5 ? from : to;
  return writePathData(a.gaps, a.numbers.map((n, i) => lerp(n, b.numbers[i], t)));
}
