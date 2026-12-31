import { useCommand, type CommandBaseOptions, type CommandSettings } from '@weasel-js/routing/react';
import type { ActionForm, ActionVariantOf, BoundGesture } from '@weasel-js/routing';

/** The keys a file command binds unless its caller names others: Alt+N, Cmd/Ctrl+O and Cmd/Ctrl+S. New is off
 *  Cmd/Ctrl+N because every browser keeps that, with Shift and with Alt, for a new window. */
export const FILE_KEYS = {
  new: { kind: 'key', key: 'n', mods: { alt: true } },
  open: { kind: 'key', key: 'o', mods: { mod: true } },
  save: { kind: 'key', key: 's', mods: { mod: true } },
} as const satisfies Record<string, BoundGesture>;

/** A file command's options. Leaving `keys` out binds its `FILE_KEYS` entry; `null` binds none. */
export type FileCommandOptions = Omit<CommandBaseOptions, 'keys'>
  & ActionForm<ActionVariantOf<Record<string, unknown>>, CommandSettings>
  & { keys?: CommandBaseOptions['keys'] | null };

/** What a file command runs, handed the params its invocation carried. */
export type FileRun = (params?: Readonly<Record<string, unknown>>) => void;

function useFileCommand(
  slot: keyof typeof FILE_KEYS, id: string, label: string, run: FileRun, options: FileCommandOptions | undefined,
): void {
  const { keys, ...rest } = options ?? {};
  useCommand(id, label, run, keys === null ? rest : { ...rest, keys: keys ?? { spec: FILE_KEYS[slot], opts: { id: `${id}.key` } } });
}

/** `useCommand` for a document's New, bound to Alt+N by default. */
export function useNewCommand(id: string, label: string, run: FileRun, options?: FileCommandOptions): void {
  useFileCommand('new', id, label, run, options);
}

/** `useCommand` for a document's Open, bound to Cmd/Ctrl+O by default. */
export function useOpenCommand(id: string, label: string, run: FileRun, options?: FileCommandOptions): void {
  useFileCommand('open', id, label, run, options);
}

/** `useCommand` for a document's Save, bound to Cmd/Ctrl+S by default. */
export function useSaveCommand(id: string, label: string, run: FileRun, options?: FileCommandOptions): void {
  useFileCommand('save', id, label, run, options);
}
