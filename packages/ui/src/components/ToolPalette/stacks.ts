import type { Tool } from '@weasel-js/routing';
import { isDev } from '@weasel-js/registry';

/** One button's worth of a palette: a lone tool, or a stack of tools sharing a button, keyed by the stack's first
 *  listed id whichever of its tools show, so its button keeps its state as they change. A stack with one shown member
 *  is still a stack, which the rail draws as that member's button, and one with none is placed by
 *  {@link unplacedStacks}: the rail keeps each stack's last-used member only while it is handed the stack. */
export type PaletteSlot =
  | { kind: 'tool'; tool: Tool }
  | { kind: 'stack'; members: Tool[]; key: string };

/**
 * Lays one group's tools out as buttons. A stack takes the place of the first of its members that
 * the palette shows, which may be in an earlier group than this one; `placed` carries the stacks
 * already laid out across groups.
 */
export function placeSlots(
  group: readonly Tool[],
  shown: ReadonlyMap<string, Tool>,
  stackOf: ReadonlyMap<string, readonly string[]>,
  placed: Set<readonly string[]>,
): PaletteSlot[] {
  const slots: PaletteSlot[] = [];
  for (const tool of group) {
    const stack = stackOf.get(tool.id);
    if (!stack) { slots.push({ kind: 'tool', tool }); continue; }
    if (placed.has(stack)) continue;
    placed.add(stack);
    slots.push({ kind: 'stack', members: stack.flatMap((id) => shown.get(id) ?? []), key: stack[0] });
  }
  return slots;
}

/** The ids of the stacks no group placed, none of whose tools the palette shows now. */
export function unplacedStacks(stacks: ReadonlyArray<readonly string[]>, placed: ReadonlySet<readonly string[]>): string[] {
  return stacks.flatMap((stack) => (placed.has(stack) || stack.length === 0 ? [] : [stack[0]]));
}

/** Each tool id's stack. Throws for a tool named in two stacks. */
export function stackIndex(stacks: ReadonlyArray<readonly string[]>): Map<string, readonly string[]> {
  const index = new Map<string, readonly string[]>();
  for (const stack of stacks) {
    for (const id of stack) {
      const held = index.get(id);
      if (held !== undefined && held !== stack) {
        throw new Error(`weasel: ToolPalette stacks name the tool "${id}" in two stacks, ${JSON.stringify(held)} and ${JSON.stringify(stack)}. Name each tool in one stack.`);
      }
      index.set(id, stack);
    }
  }
  return index;
}

/** Warn once per id, in dev, of a stacked id that names no tool in `registry`; `warned` holds the ids already warned
 *  of, one set per palette, so it goes with the palette. */
export function warnStacks(
  stacks: ReadonlyArray<readonly string[]>, registry: Readonly<Record<string, Tool>>, warned: Set<string>,
): void {
  if (!isDev()) return;
  for (const id of stacks.flat()) {
    if (Object.hasOwn(registry, id) || warned.has(id)) continue;
    warned.add(id);
    console.warn(`weasel: ToolPalette stacks name "${id}", which no registered tool has as its id, so it is left out. Check the id for a typo.`);
  }
}
