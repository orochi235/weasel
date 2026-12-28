import { prefLeafLacks } from './lacks';
import type { PrefLeaf, PrefValuelessBase } from './schema';

/**
 * A second place for another leaf: its row draws that leaf's control and
 * reads and writes that leaf's value, so one setting can sit on two pages.
 * It holds no value of its own. A store neither reads nor writes one, and
 * its path is not a {@link PrefPath}.
 *
 * `name` and `description` left empty are the target's.
 */
export interface PrefAlias extends PrefValuelessBase<'alias'> {
  /** The leaf shown here, by the full path its value is read and written at (`'view.grid'`). */
  of: string;
}

/**
 * The leaf an alias stands for and the path its value lives at, following an
 * alias of an alias to its end. `undefined` when a path along the way names
 * no leaf, or the aliases lead back to one already passed.
 */
export function prefAliasTarget(
  alias: PrefAlias,
  leafAt: (path: string) => PrefLeaf | undefined,
): { path: string; leaf: PrefLeaf } | undefined {
  const passed = new Set<string>();
  let from = alias;
  for (;;) {
    const path = from.of;
    if (prefLeafLacks(from) !== undefined || passed.has(path)) return undefined;
    passed.add(path);
    const leaf = leafAt(path);
    if (leaf === undefined) return undefined;
    if (leaf.kind !== 'alias') return { path, leaf };
    from = leaf as PrefAlias;
  }
}

/**
 * What an alias is called wherever one is drawn or named: its own name, else
 * that of `target`, the leaf it shows, else `Alias` for one that shows
 * nothing.
 */
export function prefAliasName(alias: PrefAlias, target?: PrefLeaf): string {
  if (alias.name !== '') return alias.name;
  return target === undefined ? 'Alias' : target.name;
}

/** A leaf drawn through an alias: the target, under the alias's own name, description, access letter, short forms,
 *  icon, and disabled reason where it gives them. A name of its own drops the target's short forms and access letter,
 *  both made from its name. Where it sits and whether it hides are the alias's alone: the target's `pair`, `heading`,
 *  and `hidden` speak for its own row, never the alias's. */
export function prefAliasedLeaf(alias: PrefAlias, target: PrefLeaf): PrefLeaf {
  const { short: _short, access: _access, pair: _pair, heading: _heading, hidden: _hidden, ...rest } = target;
  const own = alias.name !== '';
  const short = alias.short ?? (own ? undefined : target.short);
  const access = alias.access || (own ? undefined : target.access);
  return {
    ...rest,
    ...(short ? { short } : {}),
    name: prefAliasName(alias, target),
    description: alias.description === '' ? target.description : alias.description,
    ...(access ? { access } : {}),
    ...(alias.icon ? { icon: alias.icon } : {}),
    ...(alias.disabledReason ? { disabledReason: alias.disabledReason } : {}),
    ...(alias.hidden ? { hidden: alias.hidden } : {}),
    ...(alias.pair ? { pair: alias.pair } : {}),
    ...(alias.heading ? { heading: alias.heading } : {}),
    ...(alias.tags ? { tags: [...(target.tags ?? []), ...alias.tags] } : {}),
  };
}
