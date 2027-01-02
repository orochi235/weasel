import { type ClipboardDep } from '@weasel-js/core';
import {
  ActionDisabledReason, BETWEEN_GESTURES, type ActionParamsOf, type BoundGesture, type DescriptorParams,
} from '@weasel-js/routing';
import { useCommand, type CommandOptions } from '@weasel-js/routing/react';
import { useClipboard, type UseClipboardOptions } from '@weasel-js/editing';
import * as groups from '@weasel-js/editing/groups';

/** The ids of the commands `useDocClipboard` registers: the kit's own, so a menu naming them finds these. */
export const DOC_CLIPBOARD_ACTIONS = { copy: 'clipboard.copy', paste: 'clipboard.paste' } as const;

/** The keys `useDocClipboard` binds unless told otherwise: Cmd/Ctrl+C and V, between gestures. */
export const DOC_CLIPBOARD_KEYS = {
  copy: { kind: 'key', key: 'c', mods: { mod: true }, phase: BETWEEN_GESTURES },
  paste: { kind: 'key', key: 'v', mods: { mod: true }, phase: BETWEEN_GESTURES },
} as const satisfies Record<string, BoundGesture>;

/** How one of `useDocClipboard`'s commands registers. Leaving `keys` out binds its `DOC_CLIPBOARD_KEYS` entry;
 *  `null` binds none. */
export interface DocClipboardCommandOptions<Id extends string = string>
  extends Pick<CommandOptions<ActionParamsOf<Id>>, 'icon' | 'group' | 'tags'> {
  label?: string;
  keys?: CommandOptions<DescriptorParams<Id>>['keys'] | null;
}

/** Options for `useDocClipboard`: `useClipboard`'s, and how its commands register. */
export interface DocClipboardOptions<TItem> extends UseClipboardOptions<TItem> {
  commands?: {
    copy?: DocClipboardCommandOptions<typeof DOC_CLIPBOARD_ACTIONS.copy>;
    paste?: DocClipboardCommandOptions<typeof DOC_CLIPBOARD_ACTIONS.paste>;
  };
}

/**
 * Copy and Paste for an app whose own document owns its nodes: `useClipboard` over the app's `copy` and `paste`,
 * with `clipboard.copy` and `clipboard.paste` registered on the `<ActionsProvider>` in scope, bound to Cmd/Ctrl+C
 * and V. `paste` writes to the document, so the paste is undone the way the document undoes; no scene ops are
 * dispatched. A canvas under it should leave out the `clipboard` feature, which registers the same ids.
 */
export function useDocClipboard<TItem>(options: DocClipboardOptions<TItem>): ClipboardDep {
  const { commands = {}, ...clipboardOptions } = options;
  const clipboard = useClipboard(clipboardOptions);
  const canCopy = () => {
    const ids = options.getSelection();
    return (ids.length > 0 && (options.copy(ids)?.length ?? 0) > 0) || ActionDisabledReason.NotApplicable;
  };
  useDocClipboardCommand('copy', 'Copy', () => clipboard.copy(), canCopy, commands.copy);
  useDocClipboardCommand(
    'paste', 'Paste', (params) => clipboard.paste(params?.world),
    () => !clipboard.isEmpty() || ActionDisabledReason.NotApplicable, commands.paste,
  );
  return clipboard;
}

function useDocClipboardCommand<Slot extends keyof typeof DOC_CLIPBOARD_ACTIONS>(
  slot: Slot,
  defaultLabel: string,
  run: (params?: Readonly<Partial<ActionParamsOf<(typeof DOC_CLIPBOARD_ACTIONS)[Slot]>>>) => void,
  enabled: () => true | ActionDisabledReason,
  options: DocClipboardCommandOptions<(typeof DOC_CLIPBOARD_ACTIONS)[Slot]> | undefined,
): void {
  const { label = defaultLabel, keys, ...rest } = options ?? {};
  const bound = keys === null ? {} : { keys: keys ?? { spec: DOC_CLIPBOARD_KEYS[slot], opts: { id: `${DOC_CLIPBOARD_ACTIONS[slot]}.key` } } };
  useCommand(DOC_CLIPBOARD_ACTIONS[slot], label, run, { group: groups.clipboard, ...rest, ...bound, enabled });
}
