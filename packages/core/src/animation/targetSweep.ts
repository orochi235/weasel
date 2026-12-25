/** A table of animation targets that drops the ones left behind by deleted nodes as it grows. */
export interface SweptTable<E> {
  readonly targets: Map<string, E>;
  /** The size at which the next addition drops the at-rest targets of nodes the scene no longer holds. */
  sweepAt: number;
}

/** The smallest table a sweep runs on. */
export const SWEEP_FLOOR = 64;

/**
 * Drops the entries of `table` whose target is at rest and whose node `gone` says the scene no
 * longer holds, at most once per doubling of the table. A target still moving is kept, so its
 * animation runs to its end.
 */
export function sweepAtRest<E extends { readonly target: { readonly active: boolean } }>(
  table: SweptTable<E>,
  gone: (key: string, entry: E) => boolean,
): void {
  if (table.targets.size < table.sweepAt) return;
  for (const [key, entry] of table.targets) {
    if (!entry.target.active && gone(key, entry)) table.targets.delete(key);
  }
  table.sweepAt = Math.max(SWEEP_FLOOR, table.targets.size * 2);
}
