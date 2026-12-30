import { getOwn, setOwn } from '@weasel-js/registry';
import { isPrefLeaf, isPrefSection, LOCKS_RECORD, prefHoldsValue, VERSION_RECORD } from '../index';
import { branchUnder, childrenOf, joinPath, nodeAt, parentPath, type ChildMap, type SchemaNode, type SchemaRoot } from './schemaTree';

const KEY = /^[\p{ID_Start}_$][\p{ID_Continue}$‌‍]*$/u;

/** A key is one path segment, so it can hold no `.`; it is an identifier, in any script, so it prints bare in the
 *  exported literal. */
export function isValidKey(key: string): boolean {
  return KEY.test(key);
}

/** Whether `node`'s key under `parent` may be a dotted path: a leaf where sections nest is keyed by where its value lives. */
export function takesDottedKey(parent: SchemaNode, node: SchemaNode): boolean {
  return isPrefLeaf(node) && branchUnder(parent) === 'section';
}

/** `key` as one `node` can take under `parent`: each `.` of a dotted key written `_` where {@link takesDottedKey}
 *  says it cannot be a path, so a field moved or copied out of a section's scope stays one step. */
export function keyFor(parent: SchemaNode, node: SchemaNode, key: string): string {
  return key.includes('.') && !takesDottedKey(parent, node) ? key.replaceAll('.', '_') : key;
}

/** `name` as a camelCase key: `'Line width'` gives `'lineWidth'`, an accented Latin letter its base (`'Café'`,
 *  `'cafe'`), and a name in another script its own letters (`'Цвет линии'`, `'цветЛинии'`). Empty when the name holds
 *  no letter or digit; prefixed with `_` when it would start with a digit. */
export function keyFromName(name: string): string {
  const bare = name.normalize('NFD').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '').normalize('NFC');
  const words = bare.match(/[\p{L}\p{Nl}\p{Nd}][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}]*/gu) ?? [];
  const key = words
    .map((w, i) => (i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w.charAt(0).toUpperCase() + w.slice(1)))
    .join('');
  return undigit(key);
}

/** `key` as a key the editor would take: each step of it no key may be, such as a host's `line-width`, made into one
 *  as {@link keyFromName} makes one of a name (`lineWidth`). */
export function validKey(key: string): string {
  return key.split('.').map((step) => (isValidKey(step) && step !== '__proto__' ? step : keyFromName(step) || 'key')).join('.');
}

/** The key a new `node` starts from under `parent`, before it is numbered free: a host's `key` as {@link keyFor} and
 *  {@link validKey} make it one the editor takes there. */
export function landingKey(parent: SchemaNode, node: SchemaNode, key: string): string {
  return validKey(keyFor(parent, node, key));
}

/** Every key a leaf keyed `key` may be held under: its own, and what {@link landingKey} makes of it anywhere. */
export function landingKeys(key: string): string[] {
  return [key, validKey(key), validKey(key.replaceAll('.', '_'))];
}

/** `key` with `_` before a leading digit, which no key may start with. */
export function undigit(key: string): string {
  return /^\p{Nd}/u.test(key) ? `_${key}` : key;
}

/** `base`, or `base` with the first number from 2 that no key of `kids` holds. */
export function uniqueKey(kids: Readonly<Record<string, unknown>>, base: string): string {
  if (!Object.hasOwn(kids, base)) return base;
  let n = 2;
  while (Object.hasOwn(kids, `${base}${n}`)) n++;
  return `${base}${n}`;
}

const taken = (key: string): string => `"${key}" is taken here.`;
const nested = (inner: string, outer: string): string => `"${inner}" would hold its value inside "${outer}"'s.`;

/** What {@link keysTakenAt} holds a key no node may take with: a record the store keeps for itself, at a preferences root. */
const RESERVED: SchemaNode = { name: 'reserved', children: {} };

/** Whether `node` keeps a value of its own, at the path its key names. */
export const holdsValue = (node: SchemaNode): boolean => isPrefLeaf(node) && prefHoldsValue(node);

/** The leaf key of `a` and `b` that names a path inside the other's value; `undefined` for neither. */
const insideOf = (a: string, b: string): [inner: string, outer: string] | undefined =>
  (a.startsWith(`${b}.`) ? [a, b] : b.startsWith(`${a}.`) ? [b, a] : undefined);

/** `key`, or `key` with the first number from 2 after its first step, so that no key of `kids` holds it and no leaf
 *  of `kids` holds a value inside it or around it, where the leaf `holds` one too: a free key for a leaf, as
 *  {@link uniqueKey} is for any node. */
export function uniqueLeafKey(kids: ChildMap, key: string, holds = true): string {
  const free = (k: string): boolean => !Object.hasOwn(kids, k) && (!holds || Object.entries(kids).every(([at, kid]) => !holdsValue(kid) || !insideOf(k, at)));
  if (free(key)) return key;
  const [head, ...rest] = key.split('.');
  let n = 2;
  while (!free([`${head}${n}`, ...rest].join('.'))) n++;
  return [`${head}${n}`, ...rest].join('.');
}

/** The key `section`, set down inside a moved or copied section, takes: where `panel` (see {@link panelScopeAt}), one
 *  no leaf of `leafKeys` holds nor a sibling of `siblings`, claimed there; elsewhere its own. */
export function claimSectionKey(leafKeys: ChildMap, key: string, section: SchemaNode, panel: boolean, siblings: ChildMap = {}): string {
  if (!panel) return key;
  const free = uniqueKey({ ...Object.fromEntries(Object.entries(leafKeys).filter(([, n]) => isPrefLeaf(n))), ...siblings }, key);
  setOwn(leafKeys, free, section);
  return free;
}

/** `members` with each member re-keyed by `keyFor`, which is handed what it may not land on: every other member's
 *  key as it was, and each key given out before it. */
export function rekeyMembers(members: ChildMap, keyFor: (key: string, kid: SchemaNode, siblings: ChildMap) => [string, SchemaNode]): ChildMap {
  const placed: ChildMap = {};
  for (const [key, kid] of Object.entries(members)) {
    const siblings: ChildMap = { ...Object.fromEntries(Object.entries(members).filter(([k]) => k !== key)), ...placed };
    const [next, node] = keyFor(key, kid, siblings);
    setOwn(placed, next, node);
  }
  return placed;
}

/** The key a section set down at the top of a move or copy takes: one `taken` holds no node at, and where `panel`, no
 *  leaf of `leafKeys` either, which holds the leaves set down before it; claimed in `leafKeys`. */
export function claimTopSectionKey(taken: ChildMap, leafKeys: ChildMap, key: string, section: SchemaNode, panel: boolean): string {
  const leaves = panel ? Object.fromEntries(Object.entries(leafKeys).filter(([, n]) => isPrefLeaf(n))) : {};
  const free = uniqueKey({ ...taken, ...leaves }, key);
  if (panel) setOwn(leafKeys, free, section);
  return free;
}

/** Sibling names take slots, while scoped leaves also claim the paths inside their values. */
export function leafClaims(scope: ChildMap, siblings: ChildMap): ChildMap {
  const claims = { ...scope, ...siblings };
  for (const [key, node] of Object.entries(siblings)) {
    const scoped = getOwn(scope, key);
    if (!holdsValue(node) && scoped !== undefined && holdsValue(scoped)) setOwn(claims, key, scoped);
  }
  return claims;
}

/** `node` with each leaf it holds as a section, at any depth, keyed as {@link uniqueLeafKey} gives against `leafKeys`
 *  and its siblings, and claimed there: a section's key is no part of a value path, so its leaves join the scope it is set down in. Where
 *  `panel`, each section inside it is keyed as {@link claimSectionKey} gives. */
export function claimLeafKeys(node: SchemaNode, leafKeys: ChildMap, panel = false): SchemaNode {
  if (!isPrefSection(node)) return node;
  const members = rekeyMembers(node.members, (key, kid, siblings) => {
    if (!isPrefLeaf(kid)) return [claimSectionKey(leafKeys, key, kid, panel, siblings), claimLeafKeys(kid, leafKeys, panel)];
    const free = uniqueLeafKey(leafClaims(leafKeys, siblings), key, holdsValue(kid));
    setOwn(leafKeys, free, kid);
    return [free, kid];
  });
  const same = Object.keys(members).every((key, i) => key === Object.keys(node.members)[i] && getOwn(members, key) === getOwn(node.members, key));
  return same ? node : { ...node, members } as SchemaNode;
}

/** Why `key` cannot join `kids`, in words for the person typing it; `null` when it can. `kids` is what
 *  {@link keysTakenAt} gives for where the node goes, and `self` the node being re-keyed, if one is: its key, whose
 *  slot it gives up, or the node itself, which cannot tell its slot from another holding the same object. `dotted`: see
 *  {@link takesDottedKey}; such a key may not name a path inside the value of a leaf holding one, nor around it, where
 *  the node it keys `holds` a value too. */
export function keyProblem(kids: ChildMap, key: string, dotted = false, self?: string | SchemaNode, holds = true): string | null {
  const parts = dotted ? key.split('.') : [key];
  if (!parts.every(isValidKey)) {
    return `"${key}" is not a valid key: use letters, digits, _ or $, not starting with a digit${dotted ? ', with . between the steps of a path' : ''}.`;
  }
  if (parts.includes('__proto__') || getOwn(kids, key) === RESERVED) return `"${key}" is reserved.`;
  if (Object.hasOwn(kids, key)) return taken(key);
  if (!dotted) return null;
  for (const [k, kid] of Object.entries(kids)) {
    const own = typeof self === 'string' ? k === self : kid === self;
    const pair = holds && !own && holdsValue(kid) ? insideOf(key, k) : undefined;
    if (pair) return nested(...pair);
  }
  return null;
}

/** `visit` for every leaf and section under `host`, through the sections it nests and no further. */
function eachScoped(host: SchemaNode, path: string | null, visit: (key: string, node: SchemaNode, path: string) => void): void {
  for (const [key, kid] of Object.entries(childrenOf(host) ?? {})) {
    const at = joinPath(path, key);
    if (!isPrefLeaf(kid) && !isPrefSection(kid)) continue;
    visit(key, kid, at);
    if (isPrefSection(kid)) eachScoped(kid, at, visit);
  }
}

/** The `object` leaf whose fields the nodes under `parent` are, climbing out of every section; `null` for the root. */
function scopeTopAt(root: SchemaRoot, parent: string | null): string | null {
  let top = parent;
  while (top !== null && isPrefSection(nodeAt(root, top)!)) top = parentPath(top);
  return top;
}

/** Whether the nodes under `parent` are named in one panel list, leaves and sections alike: they sit in a section
 *  root's sections, in no `object` leaf. */
export function panelScopeAt(root: SchemaRoot, parent: string | null): boolean {
  const host = nodeAt(root, parent) ?? root;
  return branchUnder(host) === 'section' && isPrefSection(root) && scopeTopAt(root, parent) === null;
}

/**
 * The keys a node joining the children of `parent` may not take, as the nodes that hold them: its siblings', and
 * for a leaf where sections nest, every leaf's in whichever section. A section's key is no part of a value path,
 * so two leaves keyed alike under one section root, or inside one `object` leaf, would hold one value.
 *
 * Under a section root a leaf may not take a section's key either, nor a section a leaf's: a properties panel is
 * told what to mark in one list, a leaf by its key and a section by its own. At a preferences root no node may take
 * the key of the version record or the locks record.
 */
export function keysTakenAt(root: SchemaRoot, parent: string | null, leaf: boolean): ChildMap {
  const host = nodeAt(root, parent) ?? root;
  const kids = childrenOf(host) ?? {};
  if (branchUnder(host) !== 'section') return parent === null ? { ...kids, [VERSION_RECORD]: RESERVED, [LOCKS_RECORD]: RESERVED } : kids;
  const top = scopeTopAt(root, parent);
  const panelNames = top === null;
  if (!leaf && !panelNames) return kids;
  const out: ChildMap = { ...kids };
  eachScoped(nodeAt(root, top) ?? root, top, (key, held) => {
    if (isPrefLeaf(held) || (leaf && panelNames)) setOwn(out, key, held);
  });
  return out;
}

/**
 * The nodes {@link keysTakenAt} would refuse each other's key, by tree path, each with what {@link keyProblem}
 * says of its key: leaves that share a value path, and under a section root a leaf and a section named alike. No
 * edit here makes one, but a schema made elsewhere can hold them.
 */
export function keyClashes(root: SchemaRoot): Map<string, string> {
  const out = new Map<string, string>();
  const scope = (host: SchemaNode, path: string | null): void => {
    const [leaves, sections] = [new Map<string, string[]>(), new Map<string, string[]>()];
    const valued = new Set<string>();
    eachScoped(host, path, (key, node, at) => {
      const held = isPrefLeaf(node) ? leaves : sections;
      held.set(key, [...(held.get(key) ?? []), at]);
      if (holdsValue(node)) valued.add(key);
    });
    for (const [key, paths] of leaves) {
      const named = path === null && isPrefSection(host) ? sections.get(key) ?? [] : [];
      if (paths.length + named.length > 1) for (const at of [...paths, ...named]) out.set(at, taken(key));
      for (const other of valued) {
        const pair = valued.has(key) ? insideOf(key, other) : undefined;
        if (pair && pair[0] === key) for (const at of [...paths, ...leaves.get(other)!]) if (!out.has(at)) out.set(at, nested(...pair));
      }
    }
  };
  const walk = (node: SchemaNode, path: string | null): void => {
    if (path === null || !isPrefSection(node)) scope(node, path);
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) walk(kid, joinPath(path, key));
  };
  walk(root, null);
  return out;
}

/** Throws where a member of the section `node`, at any depth, would take a key the scope it joins holds: a leaf one of
 *  `leafKeys` (what {@link keysTakenAt} gives for a leaf there) or another member's, and where `panel`, a section a
 *  leaf's. `key` is the one `node` takes. */
export function checkMemberKeys(node: SchemaNode, key: string, leafKeys: ChildMap, panel: boolean): void {
  if (!isPrefSection(node)) return;
  const scope: ChildMap = { ...leafKeys };
  if (panel) setOwn(scope, key, node);
  const walk = (section: SchemaNode): void => {
    for (const [k, kid] of Object.entries(childrenOf(section) ?? {})) {
      if (isPrefLeaf(kid)) checkKey(scope, k, true, undefined, holdsValue(kid));
      else if (panel && isPrefLeaf(getOwn(scope, k) ?? kid)) throw new Error(`schemaEdit: ${taken(k)}`);
      if (isPrefLeaf(kid) || panel) setOwn(scope, k, kid);
      if (isPrefSection(kid)) walk(kid);
    }
  };
  walk(node);
}

export function checkKey(kids: ChildMap, key: string, dotted: boolean, self?: string | SchemaNode, holds = true): void {
  const problem = keyProblem(kids, key, dotted, self, holds);
  if (problem) throw new Error(`schemaEdit: ${problem}`);
}
