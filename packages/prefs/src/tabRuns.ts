/** One step of a walk over a group's children: a child on its own, or the neighboring `tab` children that share one
 *  strip. `first` is the run's first tab in schema order, drawn or not: a strip keyed by it stays one strip while a
 *  tab ahead of the picked one hides. */
export type PrefTabRun<T, U extends T = T> =
  | { item: U; tabs?: undefined; first?: undefined }
  | { tabs: readonly U[]; first: T; item?: undefined };

/**
 * `items` in order, each run of neighbors `isTab` holds for folded into one step. An item `draws` says has nothing to
 * draw (a tab with no visible rows, say) is left out: it neither joins a run nor ends one. `isTab` is asked of those
 * too, for a run's `first`. Every params surface asks this one walk which tabs share a strip, each with its own `draws`.
 */
export function prefTabRuns<T, U extends T>(items: readonly T[], isTab: (item: T) => boolean, draws: (item: T) => item is U): PrefTabRun<T, U>[];
export function prefTabRuns<T>(items: readonly T[], isTab: (item: T) => boolean, draws?: (item: T) => boolean): PrefTabRun<T>[];
export function prefTabRuns<T>(items: readonly T[], isTab: (item: T) => boolean, draws?: (item: T) => boolean): PrefTabRun<T>[] {
  const out: PrefTabRun<T>[] = [];
  let run: T[] | undefined;
  // The first undrawn tab since the last drawn item that is no tab. Boxed, as an item may be `undefined`.
  let ahead: { tab: T } | undefined;
  for (const item of items) {
    const tab = isTab(item);
    if (draws && !draws(item)) {
      if (tab && !run) ahead ??= { tab: item };
    } else if (!tab) {
      run = ahead = undefined;
      out.push({ item });
    } else if (run) {
      run.push(item);
    } else {
      out.push({ tabs: (run = [item]), first: ahead ? ahead.tab : item });
    }
  }
  return out;
}
