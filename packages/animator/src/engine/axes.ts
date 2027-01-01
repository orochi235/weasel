import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import type { TargetAxes } from '../target';
import { isUnit, rotationBlocks } from './offsetMath';

/** How a value maps to the flat numbers blits moves, and back. */
export interface Axes<T> {
  count: number;
  /** Equal for two values exactly when their axes line up one for one. */
  shape: string;
  /** A name for each axis where the value has them: a plain object's fields. */
  names?: readonly string[];
  /** Each name as a path of one step, so a dot in a field's name makes no path. */
  paths?: readonly (readonly string[])[];
  to(v: T): number[];
  /** The value whose `count` axes start at `at` in `a`. */
  from(a: ArrayLike<number>, at?: number): T;
  /** `v` with `delta` added axis by axis. */
  add(v: T, delta: ArrayLike<number>): T;
  /** Puts `v`'s axes into `out` from `at`. */
  write(v: T, out: Float64Array | Float32Array | number[], at: number): void;
}

type Fields = Record<string, number>;
type Buffer = Float64Array | Float32Array | number[];

/**
 * `add` and `write` for an object of up to four fields, each field read where the code names
 * it. A loop over the keys reads every field at one place, and a place that sees a second key
 * falls back to a lookup several times slower: 10k reads of `{ x, y }` took 1.4 ms through the
 * loop and 0.9 ms through hand-written axes.
 */
function fieldByField(keys: readonly string[]): { add(v: Fields, d: ArrayLike<number>): Fields; write(v: Fields, o: Buffer, at: number): void } | null {
  const [a, b, c, e] = keys as [string, string, string, string];
  switch (keys.length) {
    case 1: return {
      add: (v, d) => ({ [a]: getOwn(v, a)! + d[0]! }),
      write: (v, o, at) => { o[at] = getOwn(v, a)!; },
    };
    case 2: return {
      add: (v, d) => ({ [a]: getOwn(v, a)! + d[0]!, [b]: getOwn(v, b)! + d[1]! }),
      write: (v, o, at) => { o[at] = getOwn(v, a)!; o[at + 1] = getOwn(v, b)!; },
    };
    case 3: return {
      add: (v, d) => ({ [a]: getOwn(v, a)! + d[0]!, [b]: getOwn(v, b)! + d[1]!, [c]: getOwn(v, c)! + d[2]! }),
      write: (v, o, at) => { o[at] = getOwn(v, a)!; o[at + 1] = getOwn(v, b)!; o[at + 2] = getOwn(v, c)!; },
    };
    case 4: return {
      add: (v, d) => ({ [a]: getOwn(v, a)! + d[0]!, [b]: getOwn(v, b)! + d[1]!, [c]: getOwn(v, c)! + d[2]!, [e]: getOwn(v, e)! + d[3]! }),
      write: (v, o, at) => { o[at] = getOwn(v, a)!; o[at + 1] = getOwn(v, b)!; o[at + 2] = getOwn(v, c)!; o[at + 3] = getOwn(v, e)!; },
    };
    default: return null;
  }
}

/** Whether every one of `a`'s numbers is finite, a hole in a sparse array counting as not. */
export function allFinite(a: ArrayLike<number>): boolean {
  for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false;
  return true;
}

/** The axes of `sample`'s shape: a number, a plain array of numbers, or a plain object whose
 *  fields are all numbers, with at least one axis. Null for any other shape, which blits cannot move. */
export function axesOf<T>(sample: T): Axes<T> | null {
  if (typeof sample === 'number') {
    return {
      count: 1,
      shape: 'number',
      to: (v) => [v as number],
      from: (a, at = 0) => a[at] as T,
      add: (v, delta) => ((v as number) + delta[0]!) as T,
      write: (v, out, at) => { out[at] = v as number; },
    };
  }
  if (Array.isArray(sample)) {
    // Every function reads this count, never `sample.length`: its owner may resize it later.
    const n = sample.length;
    if (n === 0) return null;
    // A loop rather than `every`, which skips a sparse array's holes.
    for (let i = 0; i < n; i++) if (typeof sample[i] !== 'number') return null;
    return {
      count: n,
      shape: `array:${n}`,
      to: (v) => {
        const out = new Array<number>(n);
        for (let i = 0; i < n; i++) out[i] = (v as number[])[i]!;
        return out;
      },
      from: (a, at = 0) => {
        const out = new Array<number>(n);
        for (let i = 0; i < n; i++) out[i] = a[at + i]!;
        return out as T;
      },
      add: (v, delta) => {
        const out = new Array<number>(n);
        for (let i = 0; i < n; i++) out[i] = (v as number[])[i]! + delta[i]!;
        return out as T;
      },
      write: (v, out, at) => {
        for (let i = 0; i < n; i++) out[at + i] = (v as number[])[i]!;
      },
    };
  }

  if (!isPlainObject(sample)) return null;
  const keys = Object.keys(sample).sort();
  if (keys.length === 0 || !keys.every((k) => typeof sample[k] === 'number')) return null;
  const put = (o: Fields, k: string, n: number): void => {
    if (k !== '__proto__') o[k] = n;
    else setOwn(o, k, n);
  };
  return {
    count: keys.length,
    shape: `object:${JSON.stringify(keys)}`,
    names: keys,
    // A field's name is one step, so `a` does not reach a field called `a.b`.
    paths: keys.map((k) => [k]),
    to: (v) => keys.map((k) => getOwn(v as Fields, k)!),
    from: (a, at = 0) => {
      const out: Fields = {};
      for (let i = 0; i < keys.length; i++) put(out, keys[i]!, a[at + i]!);
      return out as T;
    },
    ...(fieldByField(keys) ?? {
      add: (v: Fields, delta: ArrayLike<number>) => {
        const out: Fields = {};
        for (let i = 0; i < keys.length; i++) put(out, keys[i]!, getOwn(v, keys[i]!)! + delta[i]!);
        return out;
      },
      write: (v: Fields, out: Buffer, at: number) => {
        for (let i = 0; i < keys.length; i++) out[at + i] = getOwn(v, keys[i]!)!;
      },
    }) as unknown as Pick<Axes<T>, 'add' | 'write'>,
  };
}

/** `value` as the target's axes, refused where it is not the target's shape or not finite. */
export function axesFor<T>(axes: TargetAxes<T>, value: T, what: string): number[] {
  const a = requireShape(axes, axes.to(value), what);
  // A velocity's rotation is a rate of change, not a rotation, so only values are held to unit length.
  if (what !== 'velocity' && what !== 'setVelocity') {
    for (const at of rotationBlocks(axes) ?? []) {
      if (!isUnit(a, at)) throw new Error(`animator: \`${what}\` has a rotation at axis ${at} that is not a unit quaternion`);
    }
  }
  return a;
}

/** `a`, refused where it does not hold the target's count of axes, each finite. */
function requireShape(axes: TargetAxes<unknown>, a: number[], what: string): number[] {
  if (a.length !== axes.count || !allFinite(a)) {
    throw new Error(`animator: \`${what}\` is not the target's shape, in finite numbers`);
  }
  return a;
}
