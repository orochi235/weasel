import { freshId, setOwn } from '@weasel-js/registry';
import type { MenuDef, MenuHit, MenuWhen, MergedMenuDef, OwnedMenuDef } from './types';
import type { PrefGroup } from '@weasel-js/prefs-schema';

const oneOf = <T>(want: T | readonly T[] | undefined, got: T | undefined) =>
  want === undefined || (Array.isArray(want) ? (want as readonly T[]).includes(got as T) : want === got);

function matches(when: MenuWhen, hit: MenuHit): boolean {
  return oneOf(when.bodyTarget, hit.bodyTarget) && oneOf(when.bodyKind, hit.bodyKind);
}

/** The menus live now: ambient defs, then the active tool's. Defs that share an id become one menu, each contribution
 *  a part of its own: its children keep their keys, and its root's conditions hold for them alone, so one contribution
 *  hidden or disabled leaves the others be. A key two contributions to one menu both declare throws,
 *  naming both, since the row's key is the path its value is read and written at. The first def of an id supplies
 *  the menu's name; the first that has a `when` supplies the merged def's, so a tool's `when` makes an ambient
 *  id-only menu open on that hit while the tool is active. One def object declared more than once (by each canvas
 *  under one provider) counts once, where it is first live. */
export function mergeMenuDefs(defs: readonly OwnedMenuDef[], activeTool: string | null): MergedMenuDef[] {
  const seen = new Set<MenuDef>();
  const live = [
    ...defs.filter((d) => d.owner === null),
    ...defs.filter((d) => d.owner !== null && d.owner === activeTool),
  ].filter(({ def }) => !seen.has(def) && Boolean(seen.add(def)));
  const byId = new Map<string, { merged: MergedMenuDef; parts: PrefGroup[]; from: Map<string, string | null> }>();
  for (const { def, owner } of live) {
    let into = byId.get(def.id);
    if (!into) {
      const parts: PrefGroup[] = [];
      into = { merged: { id: def.id, name: def.menu.name, parts }, parts, from: new Map() };
      byId.set(def.id, into);
    }
    for (const k of Object.keys(def.menu.children)) {
      if (into.from.has(k)) {
        throw new Error(`mergeMenuDefs: menu "${def.id}" has key "${k}" from both ${ownerName(into.from.get(k) ?? null)} and ${ownerName(owner)}`);
      }
      into.from.set(k, owner);
    }
    into.parts.push(def.menu);
    if (!into.merged.when && def.when) into.merged.when = def.when;
  }
  return [...byId.values()].map((m) => m.merged);
}

/** The key of the separator ahead of each part but the first, none of them one a part authors. */
export function partSeparators(parts: readonly PrefGroup[]): string[] {
  const taken = new Set(parts.flatMap((p) => Object.keys(p.children)));
  return parts.slice(1).map((_, i) => {
    const key = freshId('~sep', taken, { from: i + 1, sep: '', bare: false });
    taken.add(key);
    return key;
  });
}

/** A merged menu's rows as one schema, to list or to edit: every part's children, with a separator between parts. A
 *  schema has one set of root conditions, so one made of several parts carries none of theirs; `resolveMenu` draws
 *  each part under its own. */
export function mergedMenuSchema({ parts }: MergedMenuDef): PrefGroup {
  const [first, ...rest] = parts;
  if (!first || rest.length === 0) return first ?? { name: '', children: {} };
  const { showIf: _shown, enableIf: _enabled, ...root } = first;
  const seps = partSeparators(parts);
  const children: PrefGroup['children'] = {};
  parts.forEach((part, i) => {
    if (i > 0) setOwn(children, seps[i - 1]!, { kind: 'separator', name: '', description: '', default: undefined });
    for (const [k, node] of Object.entries(part.children)) setOwn(children, k, node);
  });
  return { ...root, children };
}

const ownerName = (owner: string | null): string => (owner === null ? 'an ambient contribution' : `tool "${owner}"`);

/** The first def whose `when` matches `hit`. */
export function pickMenu<T extends Pick<MenuDef, 'when'>>(defs: readonly T[], hit: MenuHit): T | undefined {
  return defs.find((d) => d.when !== undefined && matches(d.when, hit));
}
