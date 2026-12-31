import { type Contribution } from '@weasel-js/core';
import { createModeMachineShortcuts } from '@weasel-js/routing';
import type { ModeMachine } from '@weasel-js/modes';

/** What entering a mode from the keyboard needs from the app. */
export interface ModeEntry {
  /** The path the selection offers to edit, or null when it offers none. */
  pathToEdit(): string | null;
  /** The ids selected now. */
  selection(): readonly string[];
}

/** What a mode entered by key acts on. `undefined` means it cannot be entered
 *  now; `null` means it is entered with no target. */
function entryTarget(id: string, entry: ModeEntry): string | null | undefined {
  if (id === 'path-edit') return entry.pathToEdit() ?? undefined;
  if (id === 'free-transform') {
    const ids = entry.selection();
    if (ids.length === 0) return undefined;
    return ids.length === 1 ? ids[0] : null;
  }
  // Crop changes the page, so it takes nothing from the selection.
  if (id === 'crop') return null;
  return undefined;
}

/** The machine's mode keys as canvas bindings, each entry key taking its target from `entry`. */
export function modalityShortcuts(machine: ModeMachine, entry?: ModeEntry): Contribution {
  return createModeMachineShortcuts(machine, entry ? { target: (id) => entryTarget(id, entry) } : {});
}
