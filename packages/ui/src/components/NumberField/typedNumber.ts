import { clampToBounds, MINUS_SIGN, endlessAllows, spinKey, type Endless } from '@weasel-js/quantity';

export type Bounds = Parameters<typeof clampToBounds>[1];

/** Whether the field can hold `n`: a finite number, or an infinity an endless end stands for. */
const holds = (n: number, endless: Endless | undefined): boolean => Number.isFinite(n) || endlessAllows(endless, n);

/** A typed `n` held to `bounds`, or NaN where even that is no value the field can hold: an infinity no bound clamps. */
export function settled(n: number, bounds: Bounds): number {
  const next = clampToBounds(n, bounds);
  return holds(next, bounds.endless) ? next : Number.NaN;
}

/** A step a field can take: `to` a value, or `by` an amount for each of the values a mixed field stands for. */
export type FieldStep = { to: number } | { by: number };

/**
 * The step `key` takes a field showing `value` with `typed` in it (NaN for no text that reads), or null where there is
 * none. It starts from the typed value where the field can hold that, else from `value`; from neither, any value `key`
 * lands on is a step, reckoned from 0. A typed infinity starts from the bound it settles to, as preview and blur read it. `relative` steps by an amount while no typed value stands for them all, but for
 * Home and End, which go to a bound.
 */
export function stepFor(key: string, raw: number, value: number, bounds: Bounds, relative: boolean): FieldStep | null {
  const typed = Number.isFinite(raw) || Number.isNaN(raw) ? raw : settled(raw, bounds);
  const read = holds(typed, bounds.endless);
  const by = relative && !read ? spinKey(key, 0, { step: bounds.step }) : null;
  if (by !== null) return { by };
  const from = read ? typed : holds(value, bounds.endless) ? value : null;
  const to = spinKey(key, from ?? 0, bounds);
  return to === null || to === from ? null : { to };
}

/** What a pause in typing commits: a value `typed` reads as inside `bounds`, and never an offset, so a pause
 *  neither applies one twice nor clamps or reformats the text under the caret. */
export function idleValue(typed: string | null, read: (text: string) => number, bounds: Bounds): number | null {
  if (typed === null || typed.trim() === '' || OFFSET.test(typed)) return null;
  const n = read(typed);
  return Number.isNaN(n) || settled(n, bounds) !== n ? null : n;
}

const OFFSET = new RegExp(`^\\s*([+${MINUS_SIGN}-])=\\s*(.*)$`);

/** What `typed` offsets by when it reads as `+=` or `-=` and a number: NaN
 *  when the number does not read, and null for text that is no offset. */
export function offsetIn(typed: string, read: (text: string) => number): number | null {
  const m = OFFSET.exec(typed);
  if (!m) return null;
  const n = read(m[2]);
  return m[1] === '+' ? n : -n;
}

type NumberDraft =
  | { kind: 'cancel' | 'clear' }
  | { kind: 'offset' | 'commit'; number: number };

/** What settling typed text does to the field's value. */
export function numberDraft(text: string | null, at: number, options: {
  read: (text: string) => number;
  readOffset: (text: string) => number;
  bounds: Bounds;
  clears: boolean;
  offsets: boolean;
}): NumberDraft {
  if (text === null) return { kind: 'cancel' };
  const { read, readOffset, bounds, clears, offsets } = options;
  if (text.trim() === '') return { kind: clears && !Number.isNaN(at) ? 'clear' : 'cancel' };
  const by = offsetIn(text, readOffset);
  if (by !== null && offsets) {
    return Number.isFinite(by) ? { kind: 'offset', number: by } : { kind: 'cancel' };
  }
  const number = settled(by === null ? read(text) : at + by, bounds);
  return Number.isNaN(number) ? { kind: 'cancel' } : { kind: 'commit', number };
}
