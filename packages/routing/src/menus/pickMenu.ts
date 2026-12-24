import { freshId, setOwn } from '@weasel-js/registry';
import type { MenuDef, MenuHit, MenuWhen, MergedMenuDef, OwnedMenuDef } from './types';
import type { PrefGroup } from '@weasel-js/prefs-schema';

const oneOf = <T>(want: T | readonly T[] | undefined, got: T | undefined) =>
  want === undefined || (Array.isArray(want) ? (want as readonly T[]).includes(got as T) : want === got);

function matches(when: MenuWhen, hit: MenuHit): boolean {
  return oneOf(when.bodyTarget, hit.bodyTarget) && oneOf(when.bodyKind, hit.bodyKind);
}

/** The contributions live now by menu id, in order: ambient, then the active tool's, each def object once. */
function liveById(defs: readonly OwnedMenuDef[], activeTool: string | null): Map<string, OwnedMenuDef[]> {
  const seen = new Set<MenuDef>();
  const byId = new Map<string, OwnedMenuDef[]>();
  for (const d of [...defs.filter((o) => o.owner === null), ...defs.filter((o) => o.owner !== null && o.owner === activeTool)]) {
    if (seen.has(d.def)) continue;
    seen.add(d.def);
    const same = byId.get(d.def.id);
    if (same) same.push(d);
    else byId.set(d.def.id, [d]);
  }
  return byId;
}

const whenOf = (contributions: readonly OwnedMenuDef[]): MenuWhen | undefined => contributions.find((c) => c.def.when)?.def.when;

/** One id's contributions as one menu. Throws on a key two of them declare. */
function mergeOne(id: string, contributions: readonly OwnedMenuDef[]): MergedMenuDef {
  const from = new Map<string, string | null>();
  for (const { def, owner } of contributions) {
    for (const k of Object.keys(def.menu.children)) {
      if (from.has(k)) {
        throw new Error(`mergeMenuDefs: menu "${id}" has key "${k}" from both ${ownerName(from.get(k) ?? null)} and ${ownerName(owner)}`);
      }
      from.set(k, owner);
    }
  }
  const when = whenOf(contributions);
  const parts = contributions.map((c) => c.def.menu);
  return { id, name: parts[0]?.name ?? '', parts, ...(when ? { when } : {}) };
}

/** The menus live now: ambient defs, then the active tool's. Defs that share an id become one menu, each contribution
 *  a part of its own: its children keep their keys, and its root's conditions hold for them alone, so one contribution
 *  hidden or disabled leaves the others be. A key two contributions to one menu both declare throws,
 *  naming both, since the row's key is the path its value is read and written at. The first def of an id supplies
 *  the menu's name; the first that has a `when` supplies the merged def's, so a tool's `when` makes an ambient
 *  id-only menu open on that hit while the tool is active. One def object declared more than once (by each canvas
 *  under one provider) counts once, where it is first live. */
export function mergeMenuDefs(defs: readonly OwnedMenuDef[], activeTool: string | null): MergedMenuDef[] {
  return [...liveById(defs, activeTool)].map(([id, contributions]) => mergeOne(id, contributions));
}

/** The live menu `want` asks for: the one of its `menu` id, else the first whose `when` matches its `hit`; given both,
 *  the id's. Only that menu is merged, so a key declared twice in another does not throw here. */
export function mergeAskedMenu(
  defs: readonly OwnedMenuDef[], activeTool: string | null, want: { menu?: string; hit?: MenuHit },
): MergedMenuDef | undefined {
  const live = liveById(defs, activeTool);
  const id = want.menu
    ?? (want.hit && pickMenu([...live].map(([key, contributions]) => ({ id: key, when: whenOf(contributions) })), want.hit)?.id);
  const contributions = id === undefined ? undefined : live.get(id);
  return id !== undefined && contributions ? mergeOne(id, contributions) : undefined;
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
