import type * as t from '@babel/types';
import { HANDS_BACK_FIRST, uncast } from './ast.ts';
import { keyName, memberOf, pathOf } from './freeNames.ts';

/** `on.member = local`, by `on.member = …` or an `Object.assign`; `local` is null for a value that is no top-level name. */
export interface MemberWrite {
  on: string;
  member: string;
  local: string | null;
}

/** The `Object` method `call` calls. */
function objectMethodOf(call: t.CallExpression): string | undefined {
  const path = pathOf(call.callee);
  return path?.length === 2 && path[0] === 'Object' ? path[1] : undefined;
}

/**
 * The name of the object `expr` evaluates to, null for one it makes or nothing here can name: `x` for `x`, for
 * `Object.assign(x, …)`, and for `a.b = x`.
 */
export function objectNamed(expr: t.Node | null | undefined): string | null {
  const node = uncast(expr ?? undefined);
  if (node?.type === 'Identifier') return node.name;
  if (node?.type === 'AssignmentExpression') return node.operator === '=' ? objectNamed(node.right) : null;
  return node?.type === 'CallExpression' && HANDS_BACK_FIRST.has(objectMethodOf(node) ?? '') ? objectNamed(node.arguments[0]) : null;
}

/** The member writes evaluating `expr` makes, in order. `owner` is the binding `expr` is the value of. */
export function memberWrites(expr: t.Node | null | undefined, owner?: string): MemberWrite[] {
  const node = uncast(expr ?? undefined);
  if (node?.type === 'AssignmentExpression') {
    if (node.operator !== '=') return [];
    const left = uncast(node.left);
    const [on, member] = left?.type === 'MemberExpression' ? [objectNamed(left.object), memberOf(left)] : [null, null];
    const write = on !== null && member !== null ? [{ on, member, local: objectNamed(node.right) }] : [];
    return [...memberWrites(node.right, owner), ...write];
  }
  const method = node?.type === 'CallExpression' ? objectMethodOf(node) : undefined;
  if (node?.type !== 'CallExpression' || !HANDS_BACK_FIRST.has(method ?? '')) return [];
  const [target, ...sources] = node.arguments;
  const on = objectNamed(target) ?? owner;
  const copied = method === 'assign' && on !== undefined ? sources.flatMap((source) => copiedOnto(on, source)) : [];
  return [...memberWrites(target, owner), ...copied];
}

/** What copying `source` onto `on` writes; nothing for a source, a spread, or a key that cannot be read. */
function copiedOnto(on: string, source: t.Node): MemberWrite[] {
  const node = uncast(source);
  if (node?.type !== 'ObjectExpression') return [];
  return node.properties.flatMap((p) => {
    const member = p.type === 'SpreadElement' ? null : keyName(p);
    return member === null ? [] : [{ on, member, local: p.type === 'ObjectProperty' ? objectNamed(p.value) : null }];
  });
}

/**
 * Each of `names`' members after `writes`, by member. `holderOf` answers the name that stands for the object a name
 * holds, so every name of one object answers the same map.
 */
export function membersOf(names: Iterable<string>, writes: readonly MemberWrite[], holderOf: (name: string) => string): Map<string, Map<string, string | null>> {
  const byHolder = new Map<string, Map<string, string | null>>();
  for (const { on, member, local } of writes) {
    const holder = holderOf(on);
    byHolder.set(holder, (byHolder.get(holder) ?? new Map<string, string | null>()).set(member, local));
  }
  const members = new Map<string, Map<string, string | null>>();
  for (const name of names) {
    const held = byHolder.get(holderOf(name));
    if (held) members.set(name, held);
  }
  return members;
}
