/**
 * Ambient contributions installed into the lab's key dispatcher from below it:
 * a keymap and its leader, say. Their bindings route on the lab's dispatcher,
 * and their actions register on the lab's registry.
 */

import type { Contribution } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { registerActions } from './registerActions';

export interface LabAmbient {
  install(entries: readonly Contribution<never>[]): () => void;
}

export const LabAmbientContext = createContext<LabAmbient | null>(null);

/** The ambient entries installed below the lab, by id; empty outside one. */
export const LabEntriesContext = createContext<ReadonlyMap<string, Contribution<never>>>(new Map());

/** What `useLabAmbient` has installed on the lab: its keymaps among them. */
export function useLabEntries(): ReadonlyMap<string, Contribution<never>> {
  return useContext(LabEntriesContext);
}

/** The installed entries by id, and the installer that changes them. */
export function useLabAmbientHost(): {
  entriesById: ReadonlyMap<string, Contribution<never>>;
  host: LabAmbient;
} {
  const [installed, setInstalled] = useState<
    readonly { entries: readonly Contribution<never>[] }[]
  >([]);
  const host = useMemo<LabAmbient>(
    () => ({
      install: (entries) => {
        const own = { entries };
        setInstalled((prev) => [...prev, own]);
        return () => setInstalled((prev) => prev.filter((e) => e !== own));
      },
    }),
    [],
  );
  const entriesById = useMemo(
    () => new Map(installed.flatMap((i) => i.entries).map((e) => [e.id, e] as const)),
    [installed],
  );
  return { entriesById, host };
}

/** Installs `entries` on the lab for as long as the caller is mounted. Pass a
 *  stable array: a new one reinstalls. Outside a lab it does nothing. */
export function useLabAmbient(entries: readonly Contribution<never>[]): void {
  const ambient = useContext(LabAmbientContext);
  const registry = useActionsRegistry();
  useEffect(() => {
    if (!ambient || !registry) return;
    const unregister = registerActions(
      registry,
      entries.flatMap((e) => e.actions ?? []),
    );
    const uninstall = ambient.install(entries);
    return () => {
      uninstall();
      unregister();
    };
  }, [ambient, registry, entries]);
}
