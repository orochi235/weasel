import { getOwn, setOwn } from '@weasel-js/registry';
import { prefLeafLacks } from './lacks';
import type { PrefBase, PrefLeaf, PrefValuelessBase } from './schema';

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

const aliasField = {
  kind: 'target',
  default: 'target',
  auto: 'target',
  absentIsDefault: 'target',
  scopes: 'target',
  defaultScope: 'target',
  layers: 'target',
  type: 'target',
  showIf: 'target',
  enableIf: 'target',
  name: 'text',
  description: 'text',
  block: 'override',
  icon: 'override',
  disabledReason: 'text',
  short: 'named',
  access: 'named',
  hidden: 'own',
  pair: 'own',
  heading: 'own',
  meta: 'own',
  tags: 'merge',
} satisfies Record<keyof PrefBase<string, unknown>, 'target' | 'text' | 'override' | 'named' | 'own' | 'merge'>;

/** A target leaf drawn with the alias's presentation. A name of its own replaces the target's access letter,
 *  short forms, and action label. Row placement, visibility, and metadata belong to the alias. */
export function prefAliasedLeaf(alias: PrefAlias, target: PrefLeaf): PrefLeaf {
  const projected = { ...target };
  const named = alias.name !== '';
  for (const [key, rule] of Object.entries(aliasField)) {
    if (rule === 'target') continue;
    const own = getOwn(alias as unknown as Record<string, unknown>, key);
    const held = getOwn(target as unknown as Record<string, unknown>, key);
    let value: unknown;
    switch (rule) {
      case 'text': value = own || held; break;
      case 'override': value = own ?? held; break;
      case 'named': value = (own === '' ? undefined : own) ?? (named ? undefined : held); break;
      case 'own': value = own; break;
      case 'merge': value = alias.tags ? [...(target.tags ?? []), ...alias.tags] : target.tags; break;
    }
    if (value === undefined) Reflect.deleteProperty(projected, key);
    else setOwn(projected as unknown as Record<string, unknown>, key, value);
  }
  if (named && target.kind === 'action') Reflect.deleteProperty(projected, 'label');
  return projected;
}
