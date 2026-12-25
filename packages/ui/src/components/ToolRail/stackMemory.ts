import { useCallback, useState } from 'react';
import { isStack, type ToolRailItem } from './items';

/** Each stack's last-used member, by stack id. */
export interface StackMemory {
  /** The member of the stack `id` last active or pressed from it, if any. */
  lastOf(id: string): string | undefined;
  /** Records `member` as the one last pressed from the stack `id`. */
  use(id: string, member: string): void;
}

const NONE: ReadonlyMap<string, string> = new Map();

/** Remembers each stack's last-used member on the rail, which outlives its stacks: a stack remounts when a filter
 *  leaves it one member or moves it to another group, and must still show the member last used from it. A stack id no
 *  longer among `items` is forgotten, so a stack handed back later starts at its first member. */
export function useStackMemory(items: readonly ToolRailItem[]): StackMemory {
  const [last, setLast] = useState(NONE);
  const ids = new Set<string>();
  let next = last;
  for (const item of items) {
    if (!isStack(item)) continue;
    ids.add(item.id);
    const current = item.members.find((m) => m.active);
    if (!current || next.get(item.id) === current.id) continue;
    next = new Map(next).set(item.id, current.id);
  }
  if ([...next.keys()].some((id) => !ids.has(id))) next = new Map([...next].filter(([id]) => ids.has(id)));
  if (next !== last) setLast(next);
  const use = useCallback((id: string, member: string) => {
    setLast((was) => (was.get(id) === member ? was : new Map(was).set(id, member)));
  }, []);
  return { lastOf: (id) => next.get(id), use };
}
