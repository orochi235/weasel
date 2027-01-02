// Tests a schema reads from a node's own group, turned into tests read from the root, so every reader of conditions
// sees root paths and a group can be mounted anywhere.

import { createPart, setOwn } from '@weasel-js/registry';
import { isPrefCondition, prefConditionInGroup } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, refuseSectionMark } from './helpers';
import { prefConditionFieldsOf } from './judge';
import type { PrefLeaf } from './schema';

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value);
const under = (path: string, key: string): string => (path === '' ? key : `${path}.${key}`);

/** `held` with `each` put through every node in it, the object itself where none changes. */
function mapNodes(held: Node, each: (key: string, node: Node) => Node): Node {
  let out: Node | undefined;
  for (const [key, child] of Object.entries(held)) {
    if (!isNode(child)) continue;
    const next = each(key, child);
    if (next === child) continue;
    out ??= { ...held };
    setOwn(out, key, next);
  }
  return out ?? held;
}

/**
 * `node`, declared in the group at `group`, with its conditions read from the root, and everything under it likewise.
 * `path` is the node's own path, which a group's children are declared in. A group's own tests read from the group
 * itself, so its switch can sit in it. Groups sit only in groups; a section's members, a leaf's fields and its item
 * sit in the group their holder does. Only what a node's kind gives schema meaning is walked: an app-defined leaf's
 * `children` or `variants` are its renderer's data. A union's variant is walked as the object `as` says it is, `kind`
 * or not.
 */
function resolveNode(node: Node, group: string, path: string, as?: 'object'): Node {
  let out: Node | undefined;
  const set = (key: string, value: unknown) => {
    out ??= { ...node };
    setOwn(out, key, value);
  };
  const shape = node as unknown as PrefLeaf | PrefGroup | PrefSection;
  const isLeaf = as !== undefined || isPrefLeaf(shape);
  const isSection = !isLeaf && isPrefSection(shape);
  const isGroupNode = !isLeaf && !isSection;
  const kind = as ?? node.kind;
  const readIn = isGroupNode ? path : group;
  for (const key of prefConditionFieldsOf(node)) {
    const condition = node[key];
    // A malformed condition is left as it is, for checkPrefConditions to report.
    if (!isPrefCondition(condition)) continue;
    const next = prefConditionInGroup(condition, readIn);
    if (next !== condition) set(key, next);
  }
  const inGroup = (key: string, child: Node) => {
    if (isPrefLeaf(child as unknown as PrefLeaf | PrefSection)) refuseSectionMark(key);
    return resolveNode(child, group, path);
  };
  const within = (field: 'children' | 'members' | 'variants', each: (key: string, child: Node) => Node) => {
    const held = node[field];
    if (!isNode(held)) return;
    const next = mapNodes(held, each);
    if (next !== held) set(field, next);
  };
  if (isGroupNode) within('children', (key, child) => {
    refuseSectionMark(key);
    return resolveNode(child, path, under(path, key));
  });
  else if (isSection) within('members', inGroup);
  else if (kind === 'object') within('children', inGroup);
  else if (kind === 'union') within('variants', (_key, variant) => resolveNode(variant, group, path, 'object'));
  else if ((kind === 'list' || kind === 'map') && isNode(node.item)) {
    const item = resolveNode(node.item, group, path);
    if (item !== node.item) set('item', item);
  }
  return out ?? node;
}

const resolvedOf = createPart((schema: object): object => resolveNode(schema as Node, '', ''));

/**
 * `schema` with every condition test read from its node's group (`from: 'group'`) read from the root instead: the
 * form the condition readers, the status walks and the store's checks take. The same object comes back for the same
 * schema, and the schema itself where no test reads from its group. It is a `PrefGroup` or a `PrefSection` as `schema`
 * is, but not the type of `schema` itself: the tests it rewrites no longer read from a group, nor along the same paths.
 */
export function resolvePrefGroupConditions(schema: PrefGroup): PrefGroup;
export function resolvePrefGroupConditions(schema: PrefSection): PrefSection;
export function resolvePrefGroupConditions(schema: PrefGroup | PrefSection): PrefGroup | PrefSection;
export function resolvePrefGroupConditions(schema: PrefGroup | PrefSection): PrefGroup | PrefSection {
  return resolvedOf(schema) as PrefGroup | PrefSection;
}

