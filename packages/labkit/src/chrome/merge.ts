/** What joins a contribution's id to the label of a section inside it, in the keys its folds are stored under. */
export const SECTION_SEPARATOR = '/';

/** The key a section labeled `label` inside contribution `id` folds under. */
export const foldKeyFor = (id: string, label: string): string =>
  `${id}${SECTION_SEPARATOR}${label}`;

/**
 * Concatenate contribution bundles into one list, preserving order — order
 * decides how a region lays its contributions out, so it is part of the
 * result, not an accident of it. A contribution marked `start` moves ahead of
 * every one that is not, keeping its order among the others marked so.
 *
 * Throws on a duplicate id rather than dropping one: a contribution silently
 * losing to a later bundle is the failure a registry exists to prevent. Throws
 * on an id holding `/` too: a section inside a contribution folds under
 * `<contribution id>/<label>`, so such an id would share another's fold.
 */
export function mergeContributions<T extends { id: string; start?: boolean }>(
  ...bundles: readonly (readonly T[])[]
): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (const bundle of bundles) {
    for (const entry of bundle) {
      if (entry.id.includes(SECTION_SEPARATOR)) {
        throw new Error(
          `[labkit] mergeContributions: contribution id "${entry.id}" holds "${SECTION_SEPARATOR}", ` +
            'which keys the sections inside a contribution (`settings/<group>`); use another character.',
        );
      }
      if (seen.has(entry.id)) {
        throw new Error(
          `[labkit] mergeContributions: duplicate contribution id "${entry.id}". ` +
            'Two bundles registered the same id; rename one. To replace a built-in, ' +
            'suppress the built-in and add yours under another id.',
        );
      }
      seen.add(entry.id);
      out.push(entry);
    }
  }
  return [...out.filter((c) => c.start), ...out.filter((c) => !c.start)];
}

/**
 * Drop contributions by id. Throws when an id is not present: a typo that
 * silently suppresses nothing is the same class of bug as a duplicate id
 * silently winning. `transient` names ids that are legitimately absent at
 * times — contributed only while some runtime state holds. `verb` names the
 * option in that error.
 */
export function suppressContributions<T extends { id: string }>(
  bundle: readonly T[],
  ids: readonly string[],
  transient: ReadonlySet<string> = new Set(),
  verb = 'suppress',
): T[] {
  const present = new Set(bundle.map((c) => c.id));
  for (const id of ids) {
    if (!present.has(id) && !transient.has(id)) {
      throw new Error(
        `[labkit] cannot ${verb} "${id}": no contribution with that id. ` +
          `Present ids: ${[...present].join(', ')}`,
      );
    }
  }
  const drop = new Set(ids);
  return bundle.filter((c) => !drop.has(c.id));
}
