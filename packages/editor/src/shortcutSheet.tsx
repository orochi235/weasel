import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ToolsApi } from '@weasel-js/core';
import type { ShortcutTool, ToolSet } from '@weasel-js/routing';
import { KIT_TOOL_GROUPS } from '@weasel-js/editing';
import { ShortcutSheet, useShortcutSheetCommand } from '@weasel-js/ui/components/ShortcutSheet';
import type { EditorCommandOptions } from './editorCommands';

interface ShellTools {
  /** `null` until the caller's canvas has made its tools. */
  registry: Readonly<Record<string, ShortcutTool>> | null;
  toolSets: readonly ToolSet[] | undefined;
}

/** One mounted caller's tools as published: `update` changes them where they stand, and `withdraw` takes them alone back. */
interface Publication {
  update(tools: ShellTools): void;
  withdraw(): void;
}

const PublishTools = createContext<((tools: ShellTools) => Publication) | null>(null);

/**
 * Tells the `<EditorShell>` above which tools its canvas holds, grouped by `toolSets`, so its shortcut sheet lists
 * them by name and glyph. Does nothing outside a shell. The newest caller still mounted that has tools wins, and a
 * caller keeps its place while its tools change; unmounting withdraws only the caller's own, so the sheet goes back to
 * the one published before it.
 */
export function usePublishEditorTools(tools: ToolsApi | null, toolSets?: readonly ToolSet[]): void {
  const publish = useContext(PublishTools);
  const registry = tools?.registry ?? null;
  const publication = useRef<Publication | null>(null);
  const latest = useRef<ShellTools>({ registry, toolSets });
  useEffect(() => {
    latest.current = { registry, toolSets };
    publication.current?.update(latest.current);
  }, [registry, toolSets]);
  useEffect(() => {
    if (!publish) return;
    const published = publish(latest.current);
    publication.current = published;
    return () => {
      publication.current = null;
      published.withdraw();
    };
  }, [publish]);
}

/** {@link usePublishEditorTools} as an element, for a host that holds its `ToolsApi` above the shell. */
export function PublishEditorTools({ tools, toolSets }: { tools: ToolsApi | null; toolSets?: readonly ToolSet[] }): null {
  usePublishEditorTools(tools, toolSets);
  return null;
}

/** The command and the sheet it opens. Whether the sheet is open lasts only as long as the command does. */
function CommandedSheet({ options, shown }: { options: EditorCommandOptions; shown: ShellTools | undefined }) {
  const [sheetOpen, setOpen] = useState(false);
  const open = useCallback(() => setOpen(true), []);
  useShortcutSheetCommand(open, options);
  const registry = shown?.registry;
  const tools = useMemo(() => (registry ? { registry } : null), [registry]);
  return <ShortcutSheet open={sheetOpen} onOpenChange={setOpen} tools={tools} toolSets={shown?.toolSets ?? KIT_TOOL_GROUPS} />;
}

/** The shell's `shortcuts.show` and the sheet it opens, listing the tools `usePublishEditorTools` publishes. */
export function ShortcutSheetHost({ options, children }: { options: EditorCommandOptions | null; children: ReactNode }) {
  // Every publication still held, oldest first, each under a key of its own; the sheet shows the last with tools.
  const [held, setHeld] = useState<ReadonlyMap<symbol, ShellTools>>(() => new Map());
  const publish = useCallback((tools: ShellTools): Publication => {
    const key = Symbol('publication');
    // Setting a key a map already holds keeps its place.
    const update = (next: ShellTools) => setHeld((was) => new Map(was).set(key, next));
    update(tools);
    return {
      update,
      withdraw: () => setHeld((was) => new Map([...was].filter(([k]) => k !== key))),
    };
  }, []);
  const shown = [...held.values()].filter((t) => t.registry !== null).at(-1);
  return (
    <PublishTools.Provider value={publish}>
      {children}
      {options !== null && <CommandedSheet options={options} shown={shown} />}
    </PublishTools.Provider>
  );
}
