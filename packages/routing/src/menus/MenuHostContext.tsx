import { createContext, useContext, useEffect } from 'react';
import type { MenuHost } from './menuHost';
import type { MenuDef } from './types';

export const MenuHostContext = createContext<MenuHost | null>(null);

/** The menu host in scope: the nearest scope's view of its tree's host, whose rows run against that scope as its
 *  registry's `trigger` does. Null outside every `<ActionsProvider>` and canvas. */
export function useMenuHost(): MenuHost | null {
  return useContext(MenuHostContext);
}

/** Runs every release, then rethrows the first error one threw. */
function releaseAll(releases: readonly (() => void)[]): void {
  const errors: unknown[] = [];
  for (const release of releases) {
    try { release(); } catch (error) { errors.push(error); }
  }
  if (errors.length) throw errors[0];
}

/** Declares every def, or none when one throws. */
function defineAll(host: MenuHost, defs: readonly MenuDef[], owner: string | null): (() => void)[] {
  const releases: (() => void)[] = [];
  try {
    for (const def of defs) releases.push(host.define(def, owner));
  } catch (error) {
    try { releaseAll(releases); } catch { /* The declaration's error is the one to report. */ }
    throw error;
  }
  return releases;
}

/** Declare menus for the calling component's lifetime. Memoize `defs`. */
export function useMenus(defs: readonly MenuDef[], owner: string | null = null): void {
  const host = useMenuHost();
  useEffect(() => {
    if (!host) return;
    const releases = defineAll(host, defs, owner);
    return () => releaseAll(releases);
  }, [host, defs, owner]);
}
