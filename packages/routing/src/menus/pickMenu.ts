import { freshId } from '@weasel-js/registry';
import type { MenuDef, MenuHit, MenuWhen, OwnedMenuDef } from './types';
import type { PrefGroup } from '@weasel-js/prefs-schema';

const oneOf = <T>(want: T | readonly T[] | undefined, got: T | undefined) =>
  want === undefined || (Array.isArray(want) ? (want as readonly T[]).includes(got as T) : want === got);

function matches(when: MenuWhen, hit: MenuHit): boolean {
  return oneOf(when.bodyTarget, hit.bodyTarget) && oneOf(when.bodyKind, hit.bodyKind);
}

/** The menus live now: ambient defs, then the active tool's. Defs that share
 *  an id become one menu: each contribution's children in turn, at their own keys, with a separator between
 *  contributions under a key no contribution authors. A key two contributions to one menu both declare throws,
 *  naming both, since the row's key is the path its value is read and written at. The first def of an id supplies
 *  the schema's name; the first that has a `when` supplies the merged def's, so a tool's `when` makes an ambient
 *  id-only menu open on that hit while the tool is active. */
export function mergeMenuDefs(defs: readonly OwnedMenuDef[], activeTool: string | null): MenuDef[] {
  const live = [
    ...defs.filter((d) => d.owner === null),
    ...defs.filter((d) => d.owner !== null && d.owner === activeTool),
  ];
  const authored = new Map<string, Set<string>>();
  for (const { def } of live) {
    const keys = authored.get(def.id) ?? new Set<string>();
    for (const k of Object.keys(def.menu.children)) keys.add(k);
    authored.set(def.id, keys);
  }
  const byId = new Map<string, { def: MenuDef; parts: number; from: Map<string, string | null> }>();
  for (const { def, owner } of live) {
    const prev = byId.get(def.id);
    if (!prev) {
      const from = new Map(Object.keys(def.menu.children).map((k) => [k, owner]));
      byId.set(def.id, { def: { ...def, menu: { ...def.menu, children: { ...def.menu.children } } }, parts: 1, from });
      continue;
    }
    const n = prev.parts++;
    const children = prev.def.menu.children;
    const keys = authored.get(def.id)!;
    const taken = { has: (id: string) => Object.hasOwn(children, id) || keys.has(id) };
    const place = (k: string, node: PrefGroup['children'][string]): void => {
      // Defined, not assigned: assigning `__proto__` would set the prototype and drop the child.
      Object.defineProperty(children, k, { value: node, enumerable: true, writable: true, configurable: true });
    };
    place(freshId('~sep', taken, { from: n, sep: '', bare: false }), { kind: 'separator', name: '', description: '', default: undefined });
    for (const [k, node] of Object.entries(def.menu.children)) {
      if (prev.from.has(k)) {
        throw new Error(`mergeMenuDefs: menu "${def.id}" has key "${k}" from both ${ownerName(prev.from.get(k) ?? null)} and ${ownerName(owner)}`);
      }
      prev.from.set(k, owner);
      place(k, node);
    }
    if (!prev.def.when && def.when) prev.def.when = def.when;
  }
  return [...byId.values()].map((m) => m.def);
}

const ownerName = (owner: string | null): string => (owner === null ? 'an ambient contribution' : `tool "${owner}"`);

/** The first def whose `when` matches `hit`. */
export function pickMenu(defs: readonly MenuDef[], hit: MenuHit): MenuDef | undefined {
  return defs.find((d) => d.when !== undefined && matches(d.when, hit));
}
