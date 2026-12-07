/**
 * Path data as SMIL interpolates it: two `d` values whose commands match move number by number,
 * whatever separators each was written with; any other pair steps.
 */
import { lerp } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';

/** Every number in a path string. */
export const PATH_NUMBERS = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;

/** A path string split into its numbers and the syntax around them. */
export interface PathParts {
  readonly numbers: number[];
  /** The text before each number, and after the last. */
  readonly gaps: string[];
  /** Each segment's command, a repeat the path leaves implicit written out: `M0 0 1 1 2 2` is `MLL`. */
  readonly commands: string;
  /** Which of `numbers` are arc flags. */
  readonly flags: ReadonlySet<number>;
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
  let commands = '';
  let arg = 0;
  const flags = new Set<number>();
  for (let i = 0; i < d.length;) {
    const c = d[i];
    if (COMMAND.test(c)) {
      command = c;
      commands += c;
      arg = 0;
      gap += c;
      i += 1;
      continue;
    }
    const args = getOwn(ARGS, command.toLowerCase()) ?? 0;
    const repeats = args > 0 && arg === args;
    const at = repeats ? 0 : arg;
    const flag = command.toLowerCase() === 'a' && (at === 3 || at === 4) && (c === '0' || c === '1');
    NUMBER.lastIndex = i;
    const text = flag ? c : NUMBER.exec(d)?.[0];
    if (!text) {
      gap += c;
      i += 1;
      continue;
    }
    if (repeats) {
      // A move's repeats are lines.
      if (command.toLowerCase() === 'm') command = command === 'm' ? 'l' : 'L';
      commands += command;
    }
    if (command.toLowerCase() === 'a' && (at === 3 || at === 4)) flags.add(numbers.length);
    numbers.push(Number(text));
    gaps.push(gap);
    gap = '';
    arg = at + 1;
    i += text.length;
  }
  gaps.push(gap);
  return { numbers, gaps, commands, flags };
}

/** Whether two paths have the same commands, however each spells them: repeated or implicit, and separators aside. */
export function sameCommands(a: PathParts, b: PathParts): boolean {
  return a.numbers.length === b.numbers.length && a.commands === b.commands;
}

/**
 * `numbers` put back into `parts`' syntax; a space parts two numbers it wrote with nothing between. An arc flag
 * between 0 and 1 is written 1, as a browser blends one: any part of the way from either flag set sets it.
 */
export function writePathData(parts: PathParts, numbers: readonly number[]): string {
  const { gaps, flags } = parts;
  let out = '';
  for (let i = 0; i < numbers.length; i++) {
    // Rounded to significant digits, not decimal places, so a tiny coordinate a viewBox magnifies keeps its value.
    const n = flags.has(i) ? (numbers[i] === 0 ? 0 : 1) : +numbers[i].toPrecision(12);
    out += `${gaps[i] === '' && i > 0 ? ' ' : gaps[i]}${n}`;
  }
  return out + gaps[numbers.length];
}

/** `from` to `to` at `t`, number by number, where both have the same commands; `from` until halfway where not. */
export function lerpPathData(from: string, to: string, t: number): string {
  const a = pathPartsOf(from);
  const b = pathPartsOf(to);
  if (!sameCommands(a, b)) return t < 0.5 ? from : to;
  return writePathData(a, a.numbers.map((n, i) => lerp(n, b.numbers[i], t)));
}
