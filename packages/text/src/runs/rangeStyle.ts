/**
 * Range-addressed styling over `StyledRun[]`.
 *
 * Character offsets index the concatenated run text (`runsToPlainText`), and
 * a range is half-open: `[start, end)`. Ranges are clamped, never wrapped,
 * and a collapsed or inverted range (`start >= end`) is empty. Offsets are
 * UTF-16 code units, and an end that falls inside a surrogate pair widens to
 * take the whole character; one between a letter and its mark does not.
 *
 * **Run-level flags are additive over the node's `TextStyle`: a run can
 * turn `bold` / `underline` / `strikethrough` / `overline` on, never off.**
 * So a flag is stored only when true, and absent reads as `false`. `italic`
 * is the exception: `false` sets a run upright under italic text, so it is
 * stored and read as given. A run
 * that must be lighter than a bold node says so with its own numeric
 * `fontWeight`, which `bold` is a preset over (see {@link supersededKeys}).
 * The decorations have no such primitive, and the tri-state is collapsed by
 * choice, to keep one canonical form per styling. Resolution must therefore
 * read decorations as `run.underline || style.underline`, not `??`.
 *
 * Copies here are shallow: a `fill` object is shared by reference between
 * the input runs, the patch, every run the patch touched, and the value
 * `styleAtRange` reports. Treat `fill` values as immutable.
 */

import { MIXED, deepEqual, setOwn } from '@weasel-js/registry';
import type { Mixed } from '@weasel-js/registry';
import type { StyledRun } from '../runs';
import { rejoinSplitPairs, snapToCodePoints } from './codePointCuts';
import { inheritedValue, type InheritedStyle } from './inheritedStyle';

export { MIXED };
export type { Mixed };

/** Every styleable key of a run, each either a concrete value or MIXED (the
 *  runs in the range disagree at that key). */
export type RangeStyle = {
  [K in Exclude<keyof StyledRun, 'text'>]?: StyledRun[K] | Mixed;
};

/** What `applyStyleToRange` writes. */
export type RunStylePatch = Partial<Omit<StyledRun, 'text'>>;

/** Every key of a run that carries styling — i.e. everything but `text`. */
export type StyleKey = Exclude<keyof StyledRun, 'text'>;

const STYLE_KEYS = [
  'bold',
  'fontWeight',
  'italic',
  'underline',
  'strikethrough',
  'overline',
  'fontFamily',
  'fontSize',
  'letterSpacing',
  'fill',
  'stroke',
  'script',
  'baselineShift',
  'fontScale',
  'textTransform',
  'fontVariantCaps',
  'rotate',
  'lang',
] as const satisfies readonly StyleKey[];

// A key missing from STYLE_KEYS is invisible to every function here.
// `satisfies` only checks the entries that ARE listed, so this makes adding a
// key to `StyledRun` without adding it here a compile error.
type MissingStyleKey = Exclude<StyleKey, (typeof STYLE_KEYS)[number]>;
type AssertNoMissingStyleKey = [MissingStyleKey] extends [never] ? true : never;
const STYLE_KEYS_ARE_EXHAUSTIVE: AssertNoMissingStyleKey = true;
void STYLE_KEYS_ARE_EXHAUSTIVE;

/** The additive flags: absent and `false` mean the same thing, so both read as `false`. `italic` is not one: a run's
 *  `false` sets it upright under italic text. */
const FLAG_KEYS: ReadonlySet<StyleKey> = new Set<StyleKey>([
  'bold',
  'underline',
  'strikethrough',
  'overline',
]);

/** A run's value at `key`, with flags normalized so absent reads as `false`. */
function valueAt(run: StyledRun, key: StyleKey): StyledRun[StyleKey] {
  const value = run[key];
  if (FLAG_KEYS.has(key)) return (value as boolean | undefined) ?? false;
  return value;
}

/** The values that can be objects — a paint, or a `ScreenLength` given as
 *  `{ px }`. Everything else is a primitive, and `applyStyleToRange` spreads
 *  runs, so reference identity isn't reliable. */
const STRUCTURAL_KEYS: ReadonlySet<StyleKey> = new Set<StyleKey>(['fill', 'stroke', 'fontSize', 'letterSpacing']);

function sameValue(key: StyleKey, a: unknown, b: unknown): boolean {
  return STRUCTURAL_KEYS.has(key) ? deepEqual(a, b) : Object.is(a, b);
}

/** Do two runs carry the same styling (their `text` aside)? */
function sameStyle(a: StyledRun, b: StyledRun): boolean {
  return STYLE_KEYS.every((key) => sameValue(key, valueAt(a, key), valueAt(b, key)));
}

/** Total character length of a run array — the domain of its offsets. */
function totalLength(runs: readonly StyledRun[]): number {
  let n = 0;
  for (const run of runs) n += run.text.length;
  return n;
}

/**
 * The styling shared by every run overlapping `[start, end)`: a concrete
 * value where the range agrees, `MIXED` where it doesn't. Keys no run
 * in range sets are absent (they inherit the node's `TextStyle`) — except
 * the additive flags, which read as `false`. An empty range reads as `{}`.
 * A reported `fill` is the run's own object, not a copy.
 *
 * Given `node`, the style and paint the runs sit in, a key whose runs differ
 * only in leaving it to the node or setting the node's own value is not
 * `MIXED`: it reads as that value, as it renders. So runs `undefined` and
 * `italic: true` in an italic node read `italic: true`.
 *
 * Runs are read as layout draws them: a surrogate pair split across two runs
 * is styled whole by the run holding its high half, so the low half's run
 * reports nothing for it.
 */
export function styleAtRange(
  authored: readonly StyledRun[],
  start: number,
  end: number,
  node?: InheritedStyle,
): RangeStyle {
  // Negated `<` rather than `>=` so a non-numeric offset reads as empty
  // instead of matching every run.
  if (!(Math.max(0, start) < end)) return {};
  const runs = rejoinSplitPairs(authored);
  const [lo, hi] = snapToCodePoints(runs, Math.max(0, start), end);

  const first = new Map<StyleKey, unknown>();
  const mixed = new Set<StyleKey>();
  const firstShown = new Map<StyleKey, unknown>();
  const shownMixed = new Set<StyleKey>();
  let seen = false;
  let pos = 0;

  for (const run of runs) {
    const runEnd = pos + run.text.length;
    const a = Math.max(pos, lo);
    const b = Math.min(runEnd, hi);
    pos = runEnd;
    if (!(a < b)) continue;

    for (const key of STYLE_KEYS) {
      const value = valueAt(run, key);
      if (!seen) first.set(key, value);
      else if (!mixed.has(key) && !sameValue(key, first.get(key), value)) {
        mixed.add(key);
      }
      if (node === undefined) continue;
      const shown = inheritedValue(run, key, node);
      if (!seen) firstShown.set(key, shown);
      else if (!shownMixed.has(key) && !sameValue(key, firstShown.get(key), shown)) shownMixed.add(key);
    }
    seen = true;
  }

  if (!seen) return {};

  const style: Record<string, unknown> = {};
  for (const key of STYLE_KEYS) {
    if (mixed.has(key)) {
      style[key] = node === undefined || shownMixed.has(key) ? MIXED : firstShown.get(key);
    } else {
      const value = first.get(key);
      if (value !== undefined) style[key] = value;
    }
  }
  return style as RangeStyle;
}

/**
 * Does any run carry styling of its own? A flag stored as `false` counts as
 * none, so runs whose styling was toggled back off read as `false`; an
 * upright `italic: false` counts.
 */
export function hasStyledRun(runs: readonly StyledRun[]): boolean {
  return runs.some((run) =>
    STYLE_KEYS.some((key) => {
      const value = run[key];
      return value !== undefined && !(value === false && FLAG_KEYS.has(key));
    }),
  );
}

/** The pairs of keys that say one thing two ways, of which a run keeps one. */
const EXCLUSIVE: readonly (readonly [keyof RunStylePatch, keyof RunStylePatch])[] = [
  // `bold` is a preset over `fontWeight`: a Bold toggle is not hidden under a weight it cannot beat, and a picked
  // weight is not shadowed by a stale flag.
  ['bold', 'fontWeight'],
  // `fontSize` pins an absolute size and wins over the relative `fontScale`: a Scale edit takes effect, and a Size
  // edit is not left beside a scale it hides.
  ['fontSize', 'fontScale'],
];

/**
 * The keys a patch clears without naming them. Of each pair saying one thing
 * two ways (`bold` and `fontWeight`, `fontSize` and `fontScale`) a run keeps
 * at most one: writing either drops the other. Naming both writes both.
 * A key is named by being present at all, `undefined` included: clearing
 * `fontWeight` means inheriting the node's weight, so a `bold` it shadowed
 * must not come back and draw 700; clearing `fontSize` likewise drops a scale
 * it hid; and `bold: false` clears a weight too. `fontScale` is the one key
 * named only by a value: a scale under a size that wins over it shows
 * nothing, so taking it off leaves the size.
 */
export function supersededKeys(patch: RunStylePatch): (keyof RunStylePatch)[] {
  const names = (key: keyof RunStylePatch): boolean =>
    (key === 'fontScale' ? patch.fontScale !== undefined : Object.hasOwn(patch, key));
  const out: (keyof RunStylePatch)[] = [];
  for (const [a, b] of EXCLUSIVE) {
    if (names(a) && !Object.hasOwn(patch, b)) out.push(b);
    else if (names(b) && !Object.hasOwn(patch, a)) out.push(a);
  }
  return out;
}

/**
 * `range` with `patch` laid over it, keyed as a write of `patch` would leave
 * the runs — for showing styling armed for the next keystroke over the
 * styling at the caret. A key the patch names `undefined` is taken off, as a
 * write takes it off the runs; the key it supersedes is dropped.
 */
export function patchRangeStyle(range: RangeStyle, patch: RunStylePatch): RangeStyle {
  const out: Record<string, unknown> = { ...range };
  for (const key of supersededKeys(patch)) delete out[key];
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete out[key];
    else setOwn(out, key, value);
  }
  return out as RangeStyle;
}

/** Apply `patch` to one run, deleting rather than storing "no override". */
function patchRun(run: StyledRun, patch: RunStylePatch): StyledRun {
  const next: StyledRun = { ...run };
  for (const key of supersededKeys(patch)) delete next[key];
  for (const key of STYLE_KEYS) {
    if (!Object.hasOwn(patch, key)) continue;
    const value = patch[key];
    // A flag's `false` means "no run-level override", same as `undefined`. Deleting keeps one canonical form.
    if (value === undefined || (value === false && FLAG_KEYS.has(key))) delete next[key];
    else (next as unknown as Record<string, unknown>)[key] = value;
  }
  return next;
}

/** Merge neighbors that ended up styled identically; drop empty runs. */
function coalesceRuns(runs: readonly StyledRun[]): StyledRun[] {
  const out: StyledRun[] = [];
  for (const run of runs) {
    if (run.text.length === 0) continue;
    const prev = out[out.length - 1];
    if (prev && sameStyle(prev, run)) prev.text += run.text;
    else out.push({ ...run });
  }
  return out;
}

/**
 * Write `patch` over `[start, end)`, splitting runs at the boundaries and
 * coalescing neighbors that end up identical. A patch value of `undefined`
 * deletes the key, and so does `false` for an additive flag (`bold`, `underline`,
 * `strikethrough`, `overline`); `italic: false` is stored.
 *
 * Returns a new array of new runs (though a nested `fill` is shared by
 * reference). Normalization — merging identical neighbors, dropping empty
 * runs — applies to the whole array, not just the patched span, and to every
 * call, including one whose range is empty.
 */
export function applyStyleToRange(
  runs: readonly StyledRun[],
  start: number,
  end: number,
  patch: RunStylePatch,
): StyledRun[] {
  return applyPatchesToRange(runs, start, end, () => patch);
}

/**
 * {@link applyStyleToRange} with a patch chosen per run: each run overlapping
 * `[start, end)` is split at the range's ends and its piece takes
 * `patchFor(run)`, all in one pass with one normalization at the end.
 */
export function applyPatchesToRange(
  runs: readonly StyledRun[],
  start: number,
  end: number,
  patchFor: (run: StyledRun) => RunStylePatch,
): StyledRun[] {
  if (!(Math.max(0, start) < Math.min(totalLength(runs), end))) return coalesceRuns(runs);
  const [lo, hi] = snapToCodePoints(runs, Math.max(0, start), Math.min(totalLength(runs), end));

  const out: StyledRun[] = [];
  let pos = 0;
  for (const run of runs) {
    const runEnd = pos + run.text.length;
    const a = Math.max(pos, lo);
    const b = Math.min(runEnd, hi);
    if (a < b) {
      if (pos < a) out.push({ ...run, text: run.text.slice(0, a - pos) });
      out.push(patchRun({ ...run, text: run.text.slice(a - pos, b - pos) }, patchFor(run)));
      if (b < runEnd) out.push({ ...run, text: run.text.slice(b - pos) });
    } else {
      out.push({ ...run });
    }
    pos = runEnd;
  }

  return coalesceRuns(out);
}
