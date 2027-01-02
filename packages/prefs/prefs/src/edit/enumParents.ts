// An enum's options and the groups they may follow, edited together: what
// names one as its parent has to go on naming it.

import type { PrefEnum, PrefEnumGroup, PrefEnumOption, PrefLeaf } from '../index';

/** An option of an enum, or a group its options may follow. */
export type EnumMember = PrefEnumOption | PrefEnumGroup;
/** What an enum's members are kept in. */
export type EnumMembers = Partial<Pick<PrefEnum, 'options' | 'groups'>>;
/** The attribute of an enum that one kind of its members is kept in. */
export type EnumMembersAttr = keyof EnumMembers;

/** Whether `attr` is an attribute that an enum keeps members in. */
export const isEnumMembersAttr = (attr: string): attr is EnumMembersAttr => attr === 'options' || attr === 'groups';

/** What became of each value `next` no longer has: the one it was renamed, or `undefined` where its member went. */
function goneFrom(was: readonly EnumMember[], next: readonly EnumMember[]): ReadonlyMap<string, string | undefined> {
  const kept = new Set(next.map(({ value }) => value));
  // An edit of one member in place changes neither how many there are nor where it stands.
  const renamedAt = (i: number): string | undefined => (was.length === next.length ? next[i]!.value : undefined);
  return new Map(was.flatMap(({ value }, i) => (kept.has(value) ? [] : [[value, renamedAt(i)] as const])));
}

function follow<T extends EnumMember>(members: readonly T[], gone: ReadonlyMap<string, string | undefined>): readonly T[] {
  if (!members.some(({ parent }) => parent !== undefined && gone.has(parent))) return members;
  return members.map((member) => {
    if (member.parent === undefined || !gone.has(member.parent)) return member;
    const { parent: _, ...rest } = member;
    const now = gone.get(member.parent);
    return (now === undefined ? rest : { ...rest, parent: now }) as T;
  });
}

/** The enum `leaf` with `next` as its `attr`: members that followed one renamed follow it still, and those that followed one
 *  removed follow nothing. */
export function withEnumMembers(leaf: PrefLeaf, attr: EnumMembersAttr, next: readonly EnumMember[]): PrefLeaf {
  const { options = [], groups = [] } = leaf as EnumMembers;
  const gone = goneFrom(attr === 'options' ? options : groups, next);
  const now = {
    options: follow(attr === 'options' ? next as readonly PrefEnumOption[] : options, gone),
    groups: follow(attr === 'groups' ? next : groups, gone),
  };
  const { groups: _, ...rest } = leaf as PrefEnum;
  return { ...rest, options: now.options, ...(now.groups.length > 0 ? { groups: now.groups } : {}) } as PrefLeaf;
}

/** The members `value` may follow: every other, but for those that follow it already, at any remove. */
export function enumParentsFor({ options = [], groups = [] }: EnumMembers, value: string): readonly EnumMember[] {
  const members = [...groups, ...options];
  const parents = new Map(members.map((member) => [member.value, member.parent]));
  const follows = (from: string): boolean => {
    const met = new Set<string>();
    for (let at: string | undefined = from; at !== undefined && !met.has(at); at = parents.get(at)) {
      if (at === value) return true;
      met.add(at);
    }
    return false;
  };
  return members.filter((member) => !follows(member.value));
}
