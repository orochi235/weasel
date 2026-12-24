import { isByAxis } from '../axes.ts';
import type { Theme } from '../theme.ts';
import { refPath } from './resolve.ts';
import type { RawToken } from './types.ts';

/** One set of type groups that `flattenTokens` has read: a layer's primitives, or one of its modes. */
export type TokenGroups = Readonly<Record<string, unknown>>;

function* leaves(groups: TokenGroups): Generator<{ group: string; name: string; value: unknown }> {
  for (const [group, tokens] of Object.entries(groups)) {
    if (group.startsWith('$')) continue;
    for (const [name, token] of Object.entries(tokens as Record<string, unknown>)) {
      if (!name.startsWith('$')) yield { group, name, value: (token as { $value: unknown }).$value };
    }
  }
}

function* typesOf(value: unknown): Generator<string> {
  if (!isByAxis(value)) yield (value as RawToken).type;
  else for (const [k, branch] of Object.entries(value)) if (k !== 'by') yield* typesOf(branch);
}

/** Whether `base` or a theme above it has `name` as a token of type `type`, at any selection. */
function inherits(base: Theme | null, name: string, type: string): boolean {
  for (let t = base; t; t = t.extends) {
    if (Object.hasOwn(t.tokens, name) && [...typesOf(t.tokens[name])].includes(type)) return true;
  }
  return false;
}

/**
 * Throws on an alias `{group.name}` whose target the document defines, but never under `group`: a token's group is no
 * part of its name, so once flattened such an alias would resolve to a token of another type.
 */
export function checkAliasGroups(sources: readonly TokenGroups[], base: Theme | null): void {
  const all = sources.flatMap((s) => [...leaves(s)]);
  const groupsOf = new Map<string, Set<string>>();
  for (const { group, name } of all) groupsOf.set(name, (groupsOf.get(name) ?? new Set()).add(group));
  for (const { name, value } of all) {
    const path = typeof value === 'string' ? refPath(value) : null;
    if (!path || path.group === undefined) continue;
    const groups = groupsOf.get(path.name);
    if (!groups || groups.has(path.group) || inherits(base, path.name, path.group)) continue;
    const where = [...groups].map((g) => `"${g}"`).join(' and ');
    throw new Error(`Token "${name}" aliases "${(value as string).trim()}", but "${path.name}" is in the group ${where}`);
  }
}
