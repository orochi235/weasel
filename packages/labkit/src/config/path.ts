import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { isAuto } from './auto';
import { heldAsSplit } from './splitValue';

/**
 * Reading and writing a config tree by dotted path. A schema's leaves address
 * their values this way, so a leaf nested under `f.group` and a flat one are
 * reached by exactly the same call.
 */

/** A plain object a config tree can be walked into. An array, a `Date`, a
 *  `Map` or a class instance is a leaf value: a walk that descended into one
 *  would rebuild it as a bare `{}`. */
export const isRecord = isPlainObject;

/** `record`'s own value at `key`: a key every object inherits, `constructor` or `toString`, is absent. */
export const ownAt = getOwn;

export { setOwn };

/** The steps of a dotted path: none for `''`, which names the whole config. */
export const configSegments = (path: string): string[] => (path === '' ? [] : path.split('.'));

/** Whether `path` is `at` or lies under it; every path lies under `''`, the whole config. */
export const isConfigPathUnder = (path: string, at: string): boolean =>
  at === '' || path === at || path.startsWith(`${at}.`);

/** `key` under the dotted path `at`, which is `''` at the root. */
export const configPathJoin = (at: string, key: string): string =>
  at === '' ? key : `${at}.${key}`;

/** Whether `segment` names an entry of a list: a whole number written as `String` writes it. */
const isIndex = (segment: string): boolean => /^(0|[1-9]\d*)$/.test(segment);

/** The value at a dotted path, a list's entry by its index as prefs reads one, and the whole config at `''`.
 *  `undefined` when a segment is missing or the walk hits something that is neither a record nor a list. */
export function configValueAt(config: unknown, path: string): unknown {
  let cur = config;
  for (const segment of configSegments(path)) {
    if (Array.isArray(cur) && isIndex(segment)) cur = cur[Number(segment)];
    else if (isRecord(cur)) cur = ownAt(cur, segment);
    else return undefined;
  }
  return cur;
}

/** Whether a dotted path is actually present, which a `undefined` value is
 *  not enough to tell you. */
export function hasConfigPath(config: unknown, path: string): boolean {
  let cur = config;
  for (const segment of configSegments(path)) {
    if (Array.isArray(cur) && isIndex(segment)) {
      if (!Object.hasOwn(cur, segment)) return false;
      cur = cur[Number(segment)];
    } else if (isRecord(cur) && Object.hasOwn(cur, segment)) cur = cur[segment];
    else return false;
  }
  return true;
}

/** A copy of `value` down through every array and plain record in it; any
 *  other value is shared, as the walks here treat it as a leaf. */
export function copyTree<T>(value: T, copies = new Map<object, unknown>()): T {
  if (!Array.isArray(value) && !isRecord(value)) return value;
  const seen = copies.get(value);
  if (seen !== undefined) return seen as T;
  if (Array.isArray(value)) {
    // Sized up front and filled by own index, so a hole stays a hole.
    const out: unknown[] = [];
    out.length = value.length;
    copies.set(value, out);
    for (let i = 0; i < value.length; i += 1)
      if (Object.hasOwn(value, i)) out[i] = copyTree(value[i], copies);
    return out as T;
  }
  const out: Record<string, unknown> = {};
  copies.set(value, out);
  for (const [key, v] of Object.entries(value)) setOwn(out, key, copyTree(v, copies));
  return out as T;
}

function writeIn(node: unknown, segments: readonly string[], value: unknown): unknown {
  const [head, ...rest] = segments;
  if (head === undefined) return value;
  if (Array.isArray(node) && isIndex(head)) {
    const out = [...node];
    out[Number(head)] = rest.length === 0 ? value : writeIn(node[Number(head)], rest, value);
    return out;
  }
  const base = isRecord(node) ? node : {};
  return {
    ...base,
    [head]: rest.length === 0 ? value : writeIn(ownAt(base, head), rest, value),
  };
}

/** A copy of `config` with `value` written at a dotted path, or `value` itself at `''`. Every record and
 *  list on the way down is copied and the input is left alone, a list's entry
 *  written by its index; a missing — or other — intermediate is replaced with
 *  the branch the path implies. */
export function withConfigValueAt<T>(config: T, path: string, value: unknown): T {
  return writeIn(config, configSegments(path), value) as T;
}

/**
 * `stored` with every gap filled from `defaults`, down the whole tree.
 *
 * This is how a config written before its schema grew a branch still loads:
 * the branch arrives at its defaults instead of `undefined`, and a key the
 * defaults no longer mention is kept rather than dropped, so nothing is lost
 * to a schema change the author has not finished making.
 *
 * Given the `schema` the config is of, the fill descends only through its
 * groups and object leaves: any other leaf's stored value, a map's or a
 * list's, is kept whole, so an entry the user removed stays removed, and an
 * object leaf holding a value that is not a record (`AUTO`) keeps it.
 */
export function fillConfigDefaults<T>(stored: unknown, defaults: T, schema?: PrefGroup): T {
  return fillIn(stored, defaults, schema, new Map()) as T;
}

type FillNode = PrefLeaf | PrefGroup | undefined;

function fillIn(
  stored: unknown,
  defaults: unknown,
  node: FillNode,
  filling: Map<object, unknown>,
): unknown {
  if (!isRecord(defaults) || !fillsWithin(node, stored))
    return stored === undefined ? defaults : stored;
  // A record already being filled further up is a cycle in the defaults: close it rather than follow it.
  const open = filling.get(defaults);
  if (open !== undefined) return stored === undefined ? open : stored;
  const base = isRecord(stored) ? stored : {};
  const out: Record<string, unknown> = { ...base };
  filling.set(defaults, out);
  const children =
    node !== undefined && 'children' in node ? (node.children as SchemaChildren) : undefined;
  for (const [key, value] of Object.entries(defaults)) {
    const child = children && childAt(children, key);
    setOwn(out, key, fillIn(ownAt(base, key), value, child, filling));
  }
  filling.delete(defaults);
  return out;
}

/** Whether a fill goes inside the value at `node`: a group's, or an object leaf's holding a record or nothing. With
 *  no schema there, any record, and nothing that holds a value of its own such as `AUTO`. A split value is kept
 *  whole, as `AUTO` is: its fields are its selector and options, not the object's, and a field an option leaves out
 *  already reads as the default. */
function fillsWithin(node: FillNode, stored: unknown): boolean {
  const unset = stored === undefined || isRecord(stored);
  if (node === undefined) return (unset || !isAuto(stored)) && !heldAsSplit(undefined, stored);
  if (!('kind' in node)) return true;
  return node.kind === 'object' && unset && !heldAsSplit(node, stored);
}

/** A node in a resolved schema tree, by dotted path: a group's key and an
 *  object leaf's field key are segments, a section's key is not, so a node a
 *  section holds is found under the key of its own. Structural rather than
 *  `isPrefLeaf` so this stays free of a runtime import. */
export function schemaNodeAt(group: PrefGroup, path: string): PrefLeaf | PrefGroup | undefined {
  let node: PrefLeaf | PrefGroup | undefined = group;
  for (const segment of configSegments(path)) {
    if (node === undefined || !('children' in node)) return undefined;
    node = childAt(node.children, segment);
  }
  return node;
}

type SchemaChildren = Record<string, PrefLeaf | PrefGroup | PrefSection>;

/** The node keyed `key` under `node`, a group's child or a member of a section there; none under a leaf. */
export function schemaChildAt(
  node: PrefLeaf | PrefGroup | undefined,
  key: string,
): PrefLeaf | PrefGroup | undefined {
  return node !== undefined && 'children' in node
    ? childAt(node.children as SchemaChildren, key)
    : undefined;
}

/** The node keyed `key` among `children`, or among the members of a section there, at any depth. */
function childAt(children: SchemaChildren, key: string): PrefLeaf | PrefGroup | undefined {
  const own = ownAt(children, key) as PrefLeaf | PrefGroup | PrefSection | undefined;
  if (own !== undefined && !('members' in own)) return own;
  for (const child of Object.values(children)) {
    if (!('members' in child)) continue;
    const found = childAt(child.members as SchemaChildren, key);
    if (found !== undefined) return found;
  }
  return undefined;
}
