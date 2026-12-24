import type { MenuEntry } from '@weasel-js/menu';
import {
  isPrefSection, prefChildrenOf, prefHoldsValue, prefLeaves, prefObjectBase, prefSectionLeaves, prefVariantDefault, prefVariantOf,
  type PrefField, type PrefGroup, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefPaint,
  type PrefSection, type PrefUnion,
} from '@weasel-js/prefs-schema';
import { deepEqual, getOwn, isPlainObject } from '@weasel-js/registry';
import { sep, tidy } from './separators';
import { pathSegment, pathSegments } from './paths';

/** How values are read and written where a set of rows is drawn. */
export interface MenuAccess {
  values(path: string): unknown;
  onChange?: (path: string, value: unknown) => void;
}

/** What a compound leaf draws its parts with. */
export interface MenuDraw {
  /** The schemas a `field` leaf offers the fields of. */
  roots: readonly (PrefGroup | PrefSection)[];
  access: MenuAccess;
  /** The leaf drawn takes no input. */
  off: boolean;
  /** So for the controls of the leaf itself, as one that adds an entry: disabled too where the leaf is spared a
   *  condition only on the way to a switch inside it. */
  ownOff: boolean;
  /** Whether the field of the leaf at the path `at` takes no input. */
  fieldOff(at: string): boolean;
  /** The rows of the list or map entry at `at`, drawn as `item`. */
  entry(item: PrefLeaf, at: string, access: MenuAccess): MenuEntry[];
  /** The rows of the leaf's fields, those of the variant it holds for a union. */
  fields(fields: PrefObject['children'], access: MenuAccess, variant?: PrefObject): MenuEntry[];
}

const noop = () => {};

/** `container` with the value at `segs` replaced, every container on the way copied. */
function setIn(container: unknown, segs: readonly string[], value: unknown): unknown {
  const [head, ...rest] = segs;
  if (head === undefined) return value;
  if (Array.isArray(container)) {
    const out = [...container];
    out[Number(head)] = setIn(container[Number(head)], rest, value);
    return out;
  }
  const base = isPlainObject(container) ? container : {};
  const next = setIn(getOwn(base, head), rest, value);
  if (next !== undefined) return { ...base, [head]: next };
  const { [head]: _dropped, ...kept } = base;
  return kept;
}

/** Reads and writes below `path` through the value `held` reads, which a write replaces whole. `stands` says, as a write
 *  runs, whether the place it goes to is still there: a row can outlive it, and its write is then dropped. `writing`
 *  hears each write that lands, just before it does. */
function below(
  outer: MenuAccess, path: string, held: () => unknown, stands: (first: string) => boolean,
  writing?: (first: string, next: unknown) => void,
): MenuAccess {
  const inside = (p: string) => p.startsWith(`${path}.`);
  const rel = (p: string) => p.slice(path.length + 1);
  const values = (p: string): unknown => {
    if (p === path) return held();
    if (!inside(p)) return outer.values(p);
    let cur = held();
    for (const seg of pathSegments(rel(p))) cur = cur !== null && typeof cur === 'object' ? getOwn(cur as Record<string, unknown>, seg) : undefined;
    return cur;
  };
  const { onChange } = outer;
  if (!onChange) return { values };
  return {
    values,
    onChange: (p, v) => {
      if (!inside(p)) return onChange(p, v);
      const segs = pathSegments(rel(p));
      if (!stands(segs[0]!)) return;
      const next = setIn(held(), segs, v);
      writing?.(segs[0]!, next);
      onChange(path, next);
    },
  };
}

/** `rows` as a submenu named for `leaf`; none where there are none. */
export function submenu(key: string, leaf: PrefLeaf, rows: MenuEntry[]): MenuEntry[] {
  const entries = tidy(rows);
  if (entries.length === 0) return [];
  return [{
    kind: 'submenu', key, label: leaf.name, entries,
    ...(leaf.icon ? { icon: leaf.icon } : {}),
    ...(leaf.access ? { access: leaf.access } : {}),
  }];
}

/** An object as a submenu of its fields; each edit writes the object whole. */
export function objectRows(draw: MenuDraw, leaf: PrefObject, key: string, path: string): MenuEntry[] {
  const held = () => prefObjectBase(leaf, draw.access.values(path));
  const access = below(draw.access, path, held, () => true);
  return submenu(key, leaf, draw.fields(leaf.children, access));
}

/** A "Remove <name>" submenu of one row per entry, each labeled as `labels` names it, which `drop` removes. */
function removeRows(key: string, name: string, labels: readonly string[], off: boolean, drop: (i: number) => void): MenuEntry {
  return {
    kind: 'submenu', key, label: `Remove ${name}`, ...(off ? { disabled: true } : {}),
    entries: labels.map((label, i): MenuEntry => ({ kind: 'item', key: `${key}/${i}`, label, disabled: off, run: () => drop(i) })),
  };
}

/** Whether the entry a row drew at `i` of `drawn` is still the one at `i` of `now`: it is unchanged, or it alone changed. */
function entryStands(drawn: readonly unknown[], now: readonly unknown[], i: number): boolean {
  if (i >= drawn.length || i >= now.length) return false;
  return deepEqual(drawn[i], now[i])
    || (drawn.length === now.length && drawn.every((entry, j) => j === i || deepEqual(entry, now[j])));
}

/** A list as a submenu of its entries, each drawn as its item and named for its place, with a row that adds an
 *  entry and a submenu that removes any one, within the list's bounds. */
export function listRows(draw: MenuDraw, leaf: PrefList, key: string, path: string): MenuEntry[] {
  const held = (): readonly unknown[] => {
    const v = draw.access.values(path);
    if (!Array.isArray(v) || (leaf.minItems !== undefined && v.length < leaf.minItems)) return leaf.default;
    return leaf.maxItems !== undefined && v.length > leaf.maxItems ? v.slice(0, leaf.maxItems) : v;
  };
  const items = held();
  // What each row's entry was when it drew or was last written from here, by which its place is checked.
  let known = items;
  const stands = (i: number): boolean => entryStands(known, held(), i);
  const access = below(draw.access, path, held, (i) => stands(Number(i)), (at, next) => {
    known = known.map((entry, i) => (i === Number(at) ? (next as readonly unknown[])[i] : entry));
  });
  const name = leaf.item.name || leaf.name;
  const rows = items.flatMap((_, i) =>
    draw.entry({ ...leaf.item, name: `${name} ${i + 1}` }, `${path}.${i}`, access));
  const { onChange } = draw.access;
  if (onChange && !leaf.readout) {
    const n = items.length;
    rows.push(sep(`${path}/±`), {
      kind: 'item', key: `${path}/+`, label: `Add ${name}`,
      disabled: draw.ownOff || (leaf.maxItems !== undefined && n >= leaf.maxItems),
      // Bounds are asked again of the list as it stands when the row runs, which may have changed since it drew.
      run: () => {
        const now = held();
        if (leaf.maxItems !== undefined && now.length >= leaf.maxItems) return;
        const next = [...now, leaf.item.default];
        if (deepEqual(now, known)) known = next;
        onChange(path, next);
      },
    });
    if (n > 0) {
      rows.push(removeRows(
        `${path}/-`, name, items.map((_, i) => `${name} ${i + 1}`), draw.ownOff || n <= (leaf.minItems ?? 0),
        (i) => {
          const now = held();
          // Past the entry removed every row is off by one, so `known` keeps it and those rows' writes are dropped.
          if (stands(i) && now.length > (leaf.minItems ?? 0)) onChange(path, now.filter((_, j) => j !== i));
        },
      ));
    }
  }
  return submenu(key, leaf, rows);
}

/** A map as a submenu of its entries, each drawn as its item and named for its key, with a text row that adds an
 *  entry under the key typed into it and a submenu that removes any one. A key's `.` is escaped in its path. */
export function mapRows(draw: MenuDraw, leaf: PrefMap, key: string, path: string): MenuEntry[] {
  const held = (): Record<string, unknown> => {
    const v = draw.access.values(path);
    return isPlainObject(v) ? v : isPlainObject(leaf.default) ? leaf.default : {};
  };
  const stands = (k: string): boolean => Object.hasOwn(held(), k);
  const access = below(draw.access, path, held, stands);
  const keys = Object.keys(held());
  const rows = keys.flatMap((k) => draw.entry({ ...leaf.item, name: k }, `${path}.${pathSegment(k)}`, access));
  const { onChange } = draw.access;
  if (onChange && !leaf.readout) {
    const name = leaf.item.name || leaf.name;
    rows.push(sep(`${path}/±`), {
      kind: 'text', key: `${path}/+`, label: `Add ${name}`, value: undefined, ...(draw.ownOff ? { disabled: true } : {}),
      set: (k) => {
        const now = held();
        if (k !== '' && !stands(k)) onChange(path, { ...now, [k]: leaf.item.default });
      },
    });
    if (keys.length > 0) {
      rows.push(removeRows(`${path}/-`, name, keys, draw.ownOff, (i) => {
        if (!stands(keys[i]!)) return;
        const { [keys[i]!]: _dropped, ...kept } = held();
        onChange(path, kept);
      }));
    }
  }
  return submenu(key, leaf, rows);
}

/** A union as a submenu: its variants as radio rows, then the fields of the variant it holds. Choosing a variant
 *  writes that variant's default; choosing the variant it holds changes nothing. */
export function unionRows(draw: MenuDraw, leaf: PrefUnion, key: string, path: string): MenuEntry[] {
  // A value holding no variant reads as the union's default, its fields included.
  const holding = (): unknown => {
    const now = draw.access.values(path);
    return prefVariantOf(leaf, now) ? now : leaf.default;
  };
  const current = prefVariantOf(leaf, holding());
  const { onChange } = draw.access;
  const choiceOff = draw.fieldOff(`${path}.${leaf.tag}`);
  const choices = Object.entries(leaf.variants).map(([v, variant]): MenuEntry => ({
    kind: 'item', key: `${path}/${v}`, label: variant.name, checked: v === current?.[0], radio: true,
    disabled: choiceOff || !onChange,
    run: onChange ? () => {
      if (prefVariantOf(leaf, holding())?.[0] !== v) onChange(path, prefVariantDefault(leaf, v));
    } : noop,
  }));
  if (!current) return submenu(key, leaf, choices);
  const [v, variant] = current;
  const holds = () => prefVariantOf(leaf, holding())?.[0] === v;
  const held = () => (holds() ? holding() : prefVariantDefault(leaf, v));
  const fields = draw.fields(prefChildrenOf(variant), below(draw.access, path, held, holds), variant);
  return submenu(key, leaf, fields.length ? [...choices, sep(`${path}/|`), ...fields] : choices);
}

/** A field reference as a submenu of radio rows, one per value-holding leaf of the schema it may name. */
export function fieldRows(draw: MenuDraw, leaf: PrefField, key: string, path: string): MenuEntry[] {
  const held = draw.access.values(path);
  const { onChange } = draw.access;
  const rows: MenuEntry[] = [];
  for (const [p, l] of draw.roots.flatMap((root) => (isPrefSection(root) ? prefSectionLeaves(root.members) : [...prefLeaves(root)]))) {
    if (p === path || !prefHoldsValue(l) || (leaf.kinds && !leaf.kinds.includes(l.kind))) continue;
    rows.push({
      kind: 'item', key: `${path}/${p}`, label: l.name || p, checked: held === p, radio: true,
      disabled: draw.off || !onChange,
      run: onChange ? () => onChange(path, p) : noop,
    });
  }
  return submenu(key, leaf, rows);
}

const isSolid = (paint: unknown): paint is { color: string } =>
  isPlainObject(paint) && (paint.kind === undefined || paint.kind === 'solid') && typeof paint.color === 'string';

/** A paint as a color row when it is solid or none, which writes a solid paint keeping its other fields; any other
 *  kind reads as its name and kind. */
export function paintRows(draw: MenuDraw, leaf: PrefPaint, key: string, path: string): MenuEntry[] {
  const held = draw.access.values(path);
  const access = leaf.access ? { access: leaf.access } : {};
  const solid = isSolid(held);
  if (held != null && !solid) {
    const kind = isPlainObject(held) && typeof held.kind === 'string' ? held.kind : '—';
    return [{ kind: 'item', key, label: `${leaf.name}: ${kind}`, ...access, disabled: true, run: noop }];
  }
  const { onChange } = draw.access;
  return [{
    kind: 'color', key, label: leaf.name, ...access,
    ...(draw.off ? { disabled: true } : {}),
    value: solid ? held.color : undefined,
    ...(leaf.alpha ? { alpha: true } : {}),
    ...(leaf.readout || !onChange ? {} : {
      set: (color: string) => {
        const now = draw.access.values(path);
        // A paint of another kind set since is not this row's to change.
        if (now == null || isSolid(now)) onChange(path, { ...now, color });
      },
    }),
  }];
}
