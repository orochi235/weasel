/**
 * Cuts: bars between the rows of a list that split it into groups, the way a divider splits a checkout belt.
 *
 * A cut is named by the id of the first row of the group below it, not by a gap index, so rows inserted or removed
 * elsewhere leave the groups as they were, and moving that row carries the boundary with it. A cut below the last row
 * has no row to name, and is named {@link LIST_END}. A cut whose row is gone, or that would leave an end group empty
 * (unless `minGroup` is 0), splits nothing and is kept as it is, so a row filtered out for a while keeps its cut.
 * Every edit answers a new array, or the array it was given when nothing changed; a move keeps the cut in its slot.
 */

/** The name of a cut below the last row, which has no row of its own to name. It stays at the end as rows come and
 *  go, and a move away from the end names the row it lands above, as any cut does. No row may have this id. */
export const LIST_END = '\u0000end';

/** What an edit to the cuts must keep. */
export interface CutRules {
  /** The fewest rows a group may hold. Default `1`: no group is empty, so no cut sits at either end. `0` lets the
   *  first and last groups be empty, so a cut may name the first row or {@link LIST_END}; a group between two cuts
   *  still holds a row, since its cut names one. */
  readonly minGroup?: number;
}

/** A cut that splits the rows: its name, the gap it sits in (the index of the row it names, the row count for
 *  {@link LIST_END}), and its slot in the array of cuts, which an edit keeps, so it can key the cut's element across
 *  moves. */
export interface CutPlace {
  readonly cut: string;
  readonly gap: number;
  readonly slot: number;
}

/** One group of rows, in list order. */
export interface CutGroup {
  /** Its place among the groups, from 0. */
  readonly index: number;
  readonly ids: readonly string[];
  /** The cut above it; `null` for the first group. */
  readonly cut: string | null;
}

/** The gaps a cut may move to, and the one it is in. */
export interface CutRange {
  readonly gap: number;
  readonly min: number;
  readonly max: number;
}

const minGroupOf = (rules: CutRules | undefined): number => Math.max(0, Math.floor(rules?.minGroup ?? 1));

/** The gap the cut named `cut` sits in among `ids`, whether or not it may split them there: the row count for
 *  {@link LIST_END}, `undefined` for a row not in `ids`. */
function gapOf(ids: readonly string[], at: ReadonlyMap<string, number>, cut: string): number | undefined {
  return cut === LIST_END ? ids.length : at.get(cut);
}

/** The cuts that split `ids`, in list order: each named row present and not the first, and {@link LIST_END} below a
 *  row, either end only under `minGroup` 0; a name given twice counted once. */
export function cutPlacesIn(ids: readonly string[], cuts: readonly string[], rules?: CutRules): CutPlace[] {
  const at = new Map(ids.map((id, i) => [id, i]));
  const ends = minGroupOf(rules) === 0;
  const seen = new Set<string>();
  const places: CutPlace[] = [];
  cuts.forEach((cut, slot) => {
    const gap = gapOf(ids, at, cut);
    if (gap === undefined || ids.length === 0 || seen.has(cut)) return;
    if (!ends && (gap === 0 || gap === ids.length)) return;
    seen.add(cut);
    places.push({ cut, gap, slot });
  });
  return places.sort((a, b) => a.gap - b.gap);
}

/** The groups `cuts` split `ids` into. One group, holding every row, when nothing splits them; none for no rows. */
export function groupsOf(ids: readonly string[], cuts: readonly string[], rules?: CutRules): CutGroup[] {
  if (ids.length === 0) return [];
  const places = cutPlacesIn(ids, cuts, rules);
  const starts = [0, ...places.map((p) => p.gap)];
  return starts.map((start, index) => ({
    index,
    ids: ids.slice(start, starts[index + 1] ?? ids.length),
    cut: index === 0 ? null : places[index - 1]!.cut,
  }));
}

/** Where `cut` may move: between its neighbors, or the list's ends, less `minGroup` on each side. A cut already
 *  closer than that may stay where it is. `null` for a cut that splits nothing. */
export function cutRangeIn(ids: readonly string[], cuts: readonly string[], cut: string, rules?: CutRules): CutRange | null {
  const places = cutPlacesIn(ids, cuts, rules);
  const i = places.findIndex((p) => p.cut === cut);
  if (i < 0) return null;
  const min = minGroupOf(rules);
  // Only an end group may be empty: a group between two cuts starts at the row its upper cut names.
  const held = Math.max(1, min);
  const gap = places[i]!.gap;
  const before = places[i - 1]?.gap ?? 0;
  const after = places[i + 1]?.gap ?? ids.length;
  const last = i === places.length - 1;
  return { gap, min: Math.min(gap, before + (i === 0 ? min : held)), max: Math.max(gap, after - (last ? min : held)) };
}

/** `cuts` with `cut` moved to gap `gap`, held to its range: it stops at its neighbor. */
export function withCutMoved(
  ids: readonly string[], cuts: readonly string[], cut: string, gap: number, rules?: CutRules,
): readonly string[] {
  const range = cutRangeIn(ids, cuts, cut, rules);
  if (!range || !Number.isFinite(gap)) return cuts;
  const to = Math.max(range.min, Math.min(range.max, Math.round(gap)));
  if (to === range.gap) return cuts;
  const name = ids[to] ?? LIST_END;
  return cuts.map((c) => (c === cut ? name : c));
}

/** `cuts` with a cut added above row `at`, or below the last row for {@link LIST_END}; or as they were when that
 *  leaves an end group empty (unless `minGroup` is 0), the gap already has a cut, `at` is not in `ids`, or a group would
 *  hold fewer rows than `minGroup`. */
export function withCut(ids: readonly string[], cuts: readonly string[], at: string, rules?: CutRules): readonly string[] {
  const gap = at === LIST_END ? ids.length : ids.indexOf(at);
  const min = minGroupOf(rules);
  if (gap < 0 || ids.length === 0) return cuts;
  const places = cutPlacesIn(ids, cuts, rules);
  if (places.some((p) => p.gap === gap)) return cuts;
  const held = Math.max(1, min);
  const before = places.filter((p) => p.gap < gap).at(-1);
  const after = places.find((p) => p.gap > gap);
  if (gap - (before?.gap ?? 0) < (before ? held : min)) return cuts;
  if ((after?.gap ?? ids.length) - gap < (after ? held : min)) return cuts;
  return [...cuts, at];
}

/** `cuts` without `cut`, which joins the groups on either side of it. */
export function withoutCut(cuts: readonly string[], cut: string): readonly string[] {
  return cuts.includes(cut) ? cuts.filter((c) => c !== cut) : cuts;
}

/** A row's extent along the list's axis. */
export interface RowSpan {
  readonly start: number;
  readonly end: number;
}

/** The gap nearest `at` along the list's axis: how many rows' midpoints lie before it. */
export function gapAt(spans: readonly RowSpan[], at: number): number {
  let gap = 0;
  for (const s of spans) if ((s.start + s.end) / 2 < at) gap++;
  return gap;
}
