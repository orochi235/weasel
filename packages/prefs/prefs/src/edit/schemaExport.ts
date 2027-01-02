import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { isPrefLeaf, isPrefSection, type PrefLeaf } from '../index';
import { childrenOf, isUnder, isValidKey, joinPath, keyOf, keysOf, ownChildrenOf, ownSlotOf, parentPath, type SchemaNode, type SchemaRoot } from './schemaEdit';
import { findType, NO_TYPES, type PrefTypes } from './types';

/** What an attribute holding code prints as: an undeclared name, so the pasted literal fails typecheck until the
 *  original expression is put back. */
export const KEEP = 'KEEP_FROM_SOURCE';

/**
 * The one piece of code the editor writes: what a new `action` leaf runs until someone gives it a body. It prints as
 * itself, having no place in any source to be kept from.
 */
export const STUB = (): void => {};
const STUB_TEXT = '() => {}';

const pad = (depth: number) => '  '.repeat(depth);
const isScalar = (v: unknown) => v === null || ['string', 'number', 'bigint', 'boolean', 'undefined'].includes(typeof v);
const isPlain = isPlainObject;

/** Whether `v` is or holds something a literal cannot carry: a function, a symbol, or a non-plain object. */
export function containsCode(v: unknown): boolean {
  return holdsCode(v, new Set());
}

/** {@link containsCode}, `within` the objects enclosing `v`: one that holds itself has no literal either. */
function holdsCode(v: unknown, within: Set<object>): boolean {
  if (typeof v === 'function' || typeof v === 'symbol') return true;
  if (v === null || typeof v !== 'object') return false;
  if (within.has(v) || (!Array.isArray(v) && !isPlain(v))) return true;
  within.add(v);
  const found = (Array.isArray(v) ? v : Object.values(v)).some((x) => holdsCode(x, within));
  within.delete(v);
  return found;
}

function quote(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;
}

function printKey(k: string): string {
  // `__proto__: v`, bare or quoted, sets an object literal's prototype rather than an own key.
  if (k === '__proto__') return `['__proto__']`;
  return isValidKey(k) ? k : quote(k);
}

function printInline(v: Record<string, unknown>): string {
  const parts = Object.entries(v).map(([k, x]) => `${printKey(k)}: ${printValue(x, 0)}`);
  return parts.length ? `{ ${parts.join(', ')} }` : '{}';
}

/** `v` as an array literal; a hole prints as an empty slot, so the literal keeps its length. */
function printArray(v: readonly unknown[], depth: number): string {
  if (v.length === 0) return '[]';
  const slots = Array.from({ length: v.length }, (_, i) => Object.hasOwn(v, i));
  if (v.every(isScalar)) {
    const items = slots.map((held, i) => (held ? printValue(v[i]) : ''));
    // A trailing hole needs its own comma: the last comma of a literal ends it rather than adding a slot.
    return `[${items.join(', ')}${slots[v.length - 1] ? '' : ','}]`;
  }
  const rows = slots.map((held, i) => {
    const x = v[i];
    if (!held) return `${pad(depth + 1)},`;
    return `${pad(depth + 1)}${isPlain(x) && Object.values(x).every(isScalar) ? printInline(x) : printValue(x, depth + 1)},`;
  });
  return `[\n${rows.join('\n')}\n${pad(depth)}]`;
}

/** `v` as TypeScript source, indented from `depth`. */
export function printValue(v: unknown, depth = 0): string {
  if (v === STUB) return STUB_TEXT;
  if (containsCode(v)) return KEEP;
  if (typeof v === 'string') return quote(v);
  if (typeof v === 'bigint') return `${v}n`;
  if (Object.is(v, -0)) return '-0';
  if (isScalar(v)) return String(v);
  if (Array.isArray(v)) return printArray(v, depth);
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  const rows = entries.map(([k, x]) => `${pad(depth + 1)}${printKey(k)}: ${printValue(x, depth + 1)},`);
  return `{\n${rows.join('\n')}\n${pad(depth)}}`;
}

const same = (a: unknown, b: unknown) => Object.is(a, b) || (!containsCode(a) && !containsCode(b) && printValue(a) === printValue(b));

/** What `leaf` sets over the `type` it was made from, by attribute; `undefined` for one the type has and it does not. */
export function overridesOf(leaf: PrefLeaf, type: PrefLeaf): Record<string, unknown> {
  const mine = leaf as unknown as Record<string, unknown>;
  const theirs = type as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    if (k !== 'type' && !same(getOwn(mine, k), getOwn(theirs, k))) setOwn(out, k, getOwn(mine, k));
  }
  return out;
}

/** Words a key may be but a variable may not, in strict code: `default` is a fine property and no name. */
const RESERVED_WORDS = new Set((
  'arguments await break case catch class const continue debugger default delete do else enum eval export extends false '
  + 'finally for function if implements import in instanceof interface let new null package private protected public '
  + 'return static super switch this throw true try typeof var void while with yield'
).split(' '));

/** Whether a type's id can be written as the variable its reader imports it as. */
const isBinding = (id: string): boolean => isValidKey(id) && !RESERVED_WORDS.has(id);

/** The leaf a list or a map holds in `item`, which prints as a node of its own. */
const isEntry = (node: SchemaNode, k: string, x: unknown): x is PrefLeaf =>
  k === 'item' && isPrefLeaf(node) && (node.kind === 'list' || node.kind === 'map') && isPlain(x);

function printNode(node: SchemaNode, depth: number, types: PrefTypes): string {
  // An entry's fields print inside the entry.
  const kids = ownChildrenOf(node);
  const slot = ownSlotOf(node);
  // A leaf made from a registered type prints as the type's name and what it sets over it.
  const type = isPrefLeaf(node) ? findType(types, node.type) : undefined;
  const named = type && isBinding(type.type!) ? type.type! : undefined;
  const attrs = named ? overridesOf(node as PrefLeaf, type!) : (node as unknown as Record<string, unknown>);
  // A group's description is optional, and an empty one says nothing; a leaf's is required.
  const bare = (k: string, x: unknown) => k === 'description' && x === '' && !isPrefLeaf(node);
  // Every leaf declares a `default`, though an alias's, an action's, and a clearable enum's is `undefined`.
  const held = (k: string, x: unknown) => named !== undefined || x !== undefined || (k === 'default' && isPrefLeaf(node));
  const rows = Object.entries(attrs)
    .filter(([k, x]) => held(k, x) && !(k === slot && kids) && !bare(k, x))
    .map(([k, x]) => `${pad(depth + 1)}${printKey(k)}: ${isEntry(node, k, x) ? printNode(x, depth + 1, types) : printValue(x, depth + 1)},`);
  if (named !== undefined) {
    return rows.length ? `{\n${pad(depth + 1)}...${named},\n${rows.join('\n')}\n${pad(depth)}}` : named;
  }
  if (kids) {
    const inner = Object.entries(kids).map(([k, c]) => `${pad(depth + 2)}${printKey(k)}: ${printNode(c, depth + 2, types)},`);
    rows.push(`${pad(depth + 1)}${slot}: ${inner.length ? `{\n${inner.join('\n')}\n${pad(depth + 1)}}` : '{}'},`);
  }
  return rows.length ? `{\n${rows.join('\n')}\n${pad(depth)}}` : '{}';
}

/**
 * Code-bearing attributes print as the undeclared name `KEEP_FROM_SOURCE`; the tree around them prints in full. A
 * leaf made from one of `types` prints as that type's name, spread under what the leaf sets for itself, for the
 * reader to import.
 */
export function printSchema(root: SchemaRoot, types: PrefTypes = NO_TYPES): string {
  return printNode(root, 0, types);
}

/** One difference between two schemas. A path is a node's keys from the root down, joined by `/`. */
export type SchemaChange =
  | { op: 'add'; path: string; kind: string }
  | { op: 'remove'; path: string; kind: string }
  | { op: 'move'; from: string; to: string }
  | { op: 'reorder'; path: string }
  | { op: 'attr'; path: string; key: string; from: unknown; to: unknown };

const kindOf = (n: SchemaNode) => (isPrefLeaf(n) ? n.kind : isPrefSection(n) ? 'section' : 'group');

/** Every node under `root`, by its path. */
export function flatten(root: SchemaRoot): Map<string, SchemaNode> {
  const out = new Map<string, SchemaNode>();
  const walk = (node: SchemaNode, path: string | null) => {
    for (const [k, child] of Object.entries(childrenOf(node) ?? {})) {
      const p = joinPath(path, k);
      out.set(p, child);
      walk(child, p);
    }
  };
  walk(root, null);
  return out;
}

function attrChanges(path: string, a: SchemaNode, b: SchemaNode): SchemaChange[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  // The nodes under one are compared as nodes; what a closed leaf holds is an attribute like its others.
  for (const slot of [ownSlotOf(a), ownSlotOf(b)]) if (slot) keys.delete(slot);
  const out: SchemaChange[] = [];
  for (const k of keys) {
    const from = getOwn(a as unknown as Record<string, unknown>, k);
    const to = getOwn(b as unknown as Record<string, unknown>, k);
    if (same(from, to)) continue;
    // An entry on both sides is reported by its own attributes, each under `item.`.
    if (isEntry(a, k, from) && isEntry(b, k, to)) out.push(...attrChanges(path, from, to).map((c) => ({ ...c, key: `${k}.${(c as { key: string }).key}` }) as SchemaChange));
    else out.push({ op: 'attr', path, key: k, from, to });
  }
  return out;
}

/** Where a node sat in the schema a diff is measured from, when something has followed it there; `undefined` when nothing has. */
export type OriginOf = (node: SchemaNode, path?: string, root?: SchemaRoot) => string | undefined;

/** How the nodes of `before` match those of `after`, by path. */
export interface NodePairs {
  /** Every node on both sides: its path in `before`, then in `after`. */
  pairs: Array<[string, string]>;
  /** Each node that left its path, shallowest first, and where it went: none where it was removed. A moved node's
   *  descendants, which travel with it, are not among them. */
  left: Array<[string, string | undefined]>;
  /** The paths of the nodes only `after` holds. */
  added: string[];
}

/**
 * The nodes of `before` matched with those of `after`, as `diffSchemas` matches them. A node `originOf` places at
 * another path `before` holds is paired with it before any is matched by path or name, so a node made where one
 * moved away from is not taken for it.
 */
export function pairNodes(before: SchemaRoot, after: SchemaRoot, originOf?: OriginOf): NodePairs {
  const a = flatten(before);
  const b = flatten(after);
  const pairs: Array<[string, string]> = [];
  const left: Array<[string, string | undefined]> = [];
  // A destination an origin names is that node's, whichever node before it a path or a name would also match.
  const claimed = new Map<string, string>();
  const strayed = new Set<string>();
  // A copy holds its original's object, so shares its origin; the original still at home keeps it.
  const home = (origin: string): boolean => b.has(origin) && originOf?.(b.get(origin)!, origin, after) === origin;
  const identity = new Map<SchemaNode, string[]>();
  for (const [path, node] of a) {
    const paths = identity.get(node) ?? [];
    paths.push(path);
    identity.set(node, paths);
  }
  for (const [p, node] of b) {
    const exact = identity.get(node);
    const origin = originOf?.(node, p, after) ?? (exact?.length === 1 && !b.has(exact[0]) ? exact[0] : undefined);
    if (origin === undefined || origin === p || !a.has(origin) || home(origin)) continue;
    strayed.add(p);
    if (!claimed.has(origin)) claimed.set(origin, p);
  }
  // A path an origin moves a node off or onto, and everything under it, is not paired with itself.
  const moors = [...claimed.keys(), ...strayed];
  const apart = (p: string): boolean => moors.some((q) => p === q || isUnder(p, q));
  const gone = [...a.keys()].filter((p) => !b.has(p) || apart(p));
  const added = new Set([...b.keys()].filter((p) => !a.has(p) || apart(p)));
  const moved = new Map<string, string>();
  const reserved = new Set(claimed.values());
  for (const from of gone.sort((x, y) => keysOf(x).length - keysOf(y).length)) {
    const own = claimed.get(from);
    const mine = own !== undefined && added.has(own) ? own : undefined;
    let ancestor = parentPath(from);
    while (ancestor !== null && !moved.has(ancestor)) ancestor = parentPath(ancestor);
    // A node travels with its moved branch unless its own origin sends it elsewhere.
    const carried = ancestor === null ? undefined : moved.get(ancestor)! + from.slice(ancestor.length);
    if (carried !== undefined && added.has(carried) && (mine ?? carried) === carried && (carried === own || !reserved.has(carried))) {
      added.delete(carried);
      pairs.push([from, carried]);
      continue;
    }
    const node = a.get(from)!;
    const to = mine
      ?? [...added].find((p) => !reserved.has(p) && kindOf(b.get(p)!) === kindOf(node) && b.get(p)!.name === node.name);
    left.push([from, to]);
    if (to === undefined) continue;
    added.delete(to);
    moved.set(from, to);
    pairs.push([from, to]);
  }
  for (const p of a.keys()) if (b.has(p) && !apart(p)) pairs.push([p, p]);
  return { pairs, left, added: [...added] };
}

/**
 * What changed from `before` to `after`. Nodes match by path; a node that left one path and a node with the same
 * kind and name that arrived at another are taken as one node moved, and a moved node's descendants travel with
 * it unreported. Reordering a node's children is one `reorder` for that node (`''` is the root). A node `originOf`
 * says sat at a path that `after` no longer holds is that node, whatever its name is now.
 */
export function diffSchemas(before: SchemaRoot, after: SchemaRoot, originOf?: OriginOf): SchemaChange[] {
  const a = flatten(before);
  const b = flatten(after);
  const { pairs, left, added } = pairNodes(before, after, originOf);
  const out: SchemaChange[] = left.map(([from, to]) => (to === undefined ? { op: 'remove', path: from, kind: kindOf(a.get(from)!) } : { op: 'move', from, to }));
  for (const p of added) out.push({ op: 'add', path: p, kind: kindOf(b.get(p)!) });
  for (const [from, to] of pairs) out.push(...attrChanges(to, a.get(from)!, b.get(to)!));
  const destinations = new Map(pairs);
  const origins = new Map(pairs.map(([from, to]) => [to, from]));
  // Only children that stay with their parent count toward a reorder.
  const keysAt = (root: SchemaRoot, map: Map<string, SchemaNode>, path: string) =>
    Object.keys(childrenOf(path === '' ? root : map.get(path)!) ?? {});
  for (const [from, to] of [['', ''] as [string, string], ...pairs]) {
    const was = keysAt(before, a, from).map((key) => joinPath(from || null, key)).filter((path) => {
      const dest = destinations.get(path);
      return dest !== undefined && parentPath(dest) === (to || null);
    });
    const now = keysAt(after, b, to).map((key) => origins.get(joinPath(to || null, key))).filter(
      (path) => path !== undefined && parentPath(path) === (from || null),
    );
    if (was.some((path, i) => path !== now[i])) out.push({ op: 'reorder', path: to });
  }
  out.push(...attrChanges('', before, after));
  return out;
}

/**
 * Where the node now at a path sat in the baseline `changes` were measured from: a moved node's old path, and
 * under a moved branch the same path beneath where the branch was. A path nothing moved is its own.
 */
export function baselinePaths(changes: readonly SchemaChange[]): (path: string) => string {
  const moves = changes.filter((c) => c.op === 'move').sort((a, b) => b.to.length - a.to.length);
  return (path) => {
    const move = moves.find((m) => path === m.to || path.startsWith(`${m.to}/`));
    return move ? move.from + path.slice(move.to.length) : path;
  };
}

/** Every path a change touches, for marking rows. A moved group is one path: what is under it moved with it, unchanged. */
export function changedPaths(changes: readonly SchemaChange[]): Set<string> {
  const out = new Set<string>();
  for (const c of changes) {
    if (c.op === 'move') out.add(c.to);
    else if (c.op !== 'remove') out.add(c.path);
  }
  return out;
}

/** The attributes of the node at `path` (`null` is the root) that changed, by name, and `$key` where a move gave it another key. */
export function changedAttributes(changes: readonly SchemaChange[], path: string | null): Set<string> {
  const out = new Set<string>();
  for (const c of changes) {
    if (c.op === 'attr' && c.path === (path ?? '')) out.add(c.key);
    else if (c.op === 'move' && c.to === path && keyOf(c.from) !== keyOf(c.to)) out.add('$key');
  }
  return out;
}

function brief(v: unknown): string {
  // On one line, the comma ending an object's or an array's last row has nothing left to separate.
  return v === undefined ? '(unset)' : printValue(v).replace(/,\s*\n\s*([}\]])/g, ' $1').replace(/\s*\n\s*/g, ' ');
}

/** A list of schema changes as text, one line each. */
export function formatChanges(changes: readonly SchemaChange[]): string {
  return changes.map((c) => {
    switch (c.op) {
      case 'add': return `+ ${c.path}  (${c.kind})`;
      case 'remove': return `− ${c.path}  (${c.kind})`;
      case 'move': return `↕ ${c.from} → ${c.to}`;
      case 'reorder': return `⇅ ${c.path || '(root)'}  children reordered`;
      default: return `~ ${c.path ? `${c.path}.` : ''}${c.key}  ${brief(c.from)} → ${brief(c.to)}`;
    }
  }).join('\n');
}
