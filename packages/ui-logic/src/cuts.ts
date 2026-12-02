/**
 * Cuts: bars between the rows of a list that split it into groups, the way a divider splits a checkout belt.
 *
 * A cut is named by the id of the first row of the group below it, not by a gap index, so rows inserted or removed
 * elsewhere leave the groups as they were, and moving that row carries the boundary with it. A cut whose row is
 * gone, or is the first row (unless `minGroup` is 0), splits nothing and is kept as it is, so a row filtered out for a
 * while keeps its cut.
 * Every edit answers a new array with the cut in the same slot, or the array it was given when nothing changed.
 */

/** What an edit to the cuts must keep. */
export interface CutRules {
  /** The fewest rows a group may hold. Default `1`: no group is empty, so no cut sits at either end. `0` lets the
   *  first group be empty, so a cut may name the first row; the others still hold a row, since a cut names one. */
  readonly minGroup?: number;
}

/** A cut that splits the rows: its row's id, the gap it sits in (the index of that row), and its slot in the
 *  array of cuts, which an edit keeps, so it can key the cut's element across moves. */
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

/** The cuts that split `ids`, in list order: each named row present and not the first (unless `minGroup` is 0), a row
 *  named twice counted once. */
export function cutPlacesIn(ids: readonly string[], cuts: readonly string[], rules?: CutRules): CutPlace[] {
  const at = new Map(ids.map((id, i) => [id, i]));
  const first = minGroupOf(rules) === 0 ? 0 : 1;
  const seen = new Set<string>();
  const places: CutPlace[] = [];
  cuts.forEach((cut, slot) => {
    const gap = at.get(cut);
    if (gap === undefined || gap < first || seen.has(cut)) return;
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
  // Only the first group may be empty: every later one starts at the row its cut names.
  const held = Math.max(1, min);
  const gap = places[i]!.gap;
  const before = places[i - 1]?.gap ?? 0;
  const after = places[i + 1]?.gap ?? ids.length;
  return { gap, min: Math.min(gap, before + (i === 0 ? min : held)), max: Math.max(gap, after - held) };
}

/** `cuts` with `cut` moved to gap `gap`, held to its range: it stops at its neighbor. */
export function withCutMoved(
  ids: readonly string[], cuts: readonly string[], cut: string, gap: number, rules?: CutRules,
): readonly string[] {
  const range = cutRangeIn(ids, cuts, cut, rules);
  if (!range || !Number.isFinite(gap)) return cuts;
  const to = Math.max(range.min, Math.min(range.max, Math.round(gap)));
  if (to === range.gap) return cuts;
  const slot = cuts.indexOf(cut);
  return cuts.map((c, i) => (i === slot ? ids[to]! : c));
}

/** `cuts` with a cut added above row `at`, or as they were when `at` is the first row (unless `minGroup` is 0), already has one, is not in
 *  `ids`, or would leave a group smaller than `minGroup`. */
export function withCut(ids: readonly string[], cuts: readonly string[], at: string, rules?: CutRules): readonly string[] {
  const gap = ids.indexOf(at);
  const min = minGroupOf(rules);
  if (gap < 0 || (gap === 0 && min > 0)) return cuts;
  const places = cutPlacesIn(ids, cuts, rules);
  if (places.some((p) => p.gap === gap)) return cuts;
  const before = places.filter((p) => p.gap < gap).at(-1);
  const after = places.find((p) => p.gap > gap)?.gap ?? ids.length;
  if (gap - (before?.gap ?? 0) < (before ? Math.max(1, min) : min) || after - gap < Math.max(1, min)) return cuts;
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
