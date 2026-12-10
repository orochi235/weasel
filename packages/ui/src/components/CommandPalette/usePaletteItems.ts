import { useEffect, useMemo, useState } from 'react';
import { actionScopeOf, useActionsRegistry, useOptionalDepRegistry } from '@weasel-js/routing/react';
import {
  actionItems,
  matchActionItem,
  type Action,
  type ActionItem,
  type ActionEnabledResult,
  type ActionsRegistry,
} from '@weasel-js/routing';
import { itemDepsFor, itemEligibleFor, itemEnabledFor } from '../ActionBar/itemEnabled';

export interface PaletteItems {
  registry: ActionsRegistry | null;
  /** The entries whose label or a tag contains `query`, in registration order. */
  filtered: readonly ActionItem[];
  enabledOf(item: ActionItem): ActionEnabledResult;
  /** The tag that found `item`, when its label did not. */
  tagOf(item: ActionItem): string | undefined;
}

const ENABLED: ActionEnabledResult = { enabled: true };

const NONE: readonly ActionItem[] = [];

interface Read {
  open: boolean;
  registry: ActionsRegistry | null;
  list: readonly Action[] | null;
  items: readonly ActionItem[];
}

/** What `registry` lists now, as `read` holds it: `read` itself when the list has not changed. */
function reread(read: Read, open: boolean, registry: ActionsRegistry | null): Read {
  const list = registry && open ? registry.list() : null;
  if (read.open === open && read.registry === registry && read.list === list) return read;
  return { open, registry, list, items: list ? list.flatMap(actionItems) : NONE };
}

/** The registry's entries and each one's `enabled` state, read when `open` turns true and again whenever the
 *  registry changes while open, narrowed to `query`. Once closed, the last list stays, so a dialog fading out still
 *  shows what it held. */
export function usePaletteItems(open: boolean, query: string): PaletteItems {
  const registry = useActionsRegistry();
  const depReg = useOptionalDepRegistry();

  const [read, setRead] = useState<Read>(() => reread({ open: false, registry: null, list: null, items: NONE }, open, registry));
  if (open && (!read.open || read.registry !== registry)) {
    setRead(reread(read, open, registry));
  } else if (!open && read.open) {
    setRead({ ...read, open });
  }
  // An action registered by an effect after this render, or unregistered while open, reaches the list here.
  useEffect(() => {
    if (!open || !registry) return;
    const update = () => setRead((cur) => (cur.open ? reread(cur, true, registry) : cur));
    update();
    return registry.subscribe(update);
  }, [open, registry]);
  const allItems = registry ? read.items : NONE;

  const enabledByKey = useMemo<ReadonlyMap<string, ActionEnabledResult>>(() => {
    const m = new Map<string, ActionEnabledResult>();
    // Asked where the registry runs them, its active scope, which can be a scope below the palette's.
    const scope = actionScopeOf(registry);
    for (const item of allItems) {
      if (!itemEligibleFor(item, scope, depReg)) {
        m.set(item.key, { enabled: false });
        continue;
      }
      m.set(item.key, itemEnabledFor(item, itemDepsFor(item, scope, depReg)));
    }
    return m;
  }, [allItems, registry, depReg]);

  const { filtered, tags } = useMemo(() => {
    const byTag = new Map<string, string>();
    const kept = allItems.filter((i) => {
      const hit = matchActionItem(i, query);
      if (hit?.by === 'tag') byTag.set(i.key, hit.tag);
      return hit !== null;
    });
    return { filtered: kept, tags: byTag };
  }, [allItems, query]);

  return {
    registry,
    filtered,
    enabledOf: (item) => enabledByKey.get(item.key) ?? ENABLED,
    tagOf: (item) => tags.get(item.key),
  };
}
