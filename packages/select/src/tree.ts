/** A tree as a selection reads it: each id's parent, or `null` (or `undefined`) at a root. An id is
 *  anything but `null` or `undefined`: those two only ever say there is no parent. */
export type ParentOf<K extends NonNullable<unknown>> = (id: K) => K | null | undefined;

/** The selected id that holds `id`: `id` itself when it is selected, else its nearest selected
 *  ancestor, else `null`. A node is selected whenever something holds it. Throws a `RangeError`
 *  when `parentOf` leads back to an id the walk already passed before it meets a selected one. */
export function holderOf<K extends NonNullable<unknown>>(selected: ReadonlySet<K>, id: K, parentOf: ParentOf<K>): K | null {
  const seen = new Set<K>();
  for (let at: K | null | undefined = id; at != null; at = parentOf(at)) {
    if (selected.has(at)) return at;
    if (seen.has(at)) throw new RangeError(`holderOf: parentOf has a cycle through ${String(at)}`);
    seen.add(at);
  }
  return null;
}

/** `ids` less every id an ancestor in `ids` already holds, in their order: what a selection over
 *  a tree keeps explicitly. Returns `ids` itself when none is dropped. Throws a `RangeError` when
 *  `parentOf` leads an id's ancestry back to a node the walk already passed, selected or not. */
export function outermost<K extends NonNullable<unknown>>(ids: readonly K[], parentOf: ParentOf<K>): readonly K[] {
  if (ids.length < 2) return ids;
  const selected = new Set(ids);
  // Each node walked to a root: whether it or an ancestor of it is selected. Shared ancestry is walked once.
  const covered = new Map<K, boolean>();
  const coveredFrom = (start: K | null | undefined): boolean => {
    const path: K[] = [];
    const onPath = new Set<K>();
    let above = false;
    for (let at = start; at != null; at = parentOf(at)) {
      const known = covered.get(at);
      if (known !== undefined) { above = known; break; }
      if (onPath.has(at)) throw new RangeError(`outermost: parentOf has a cycle through ${String(at)}`);
      onPath.add(at);
      path.push(at);
    }
    for (let i = path.length - 1; i >= 0; i--) {
      above ||= selected.has(path[i]!);
      covered.set(path[i]!, above);
    }
    return above;
  };
  const held = ids.map((id) => coveredFrom(parentOf(id)));
  return held.includes(true) ? ids.filter((_, i) => !held[i]) : ids;
}
