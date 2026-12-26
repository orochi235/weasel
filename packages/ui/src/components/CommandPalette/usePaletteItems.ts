import { useEffect, useMemo, useReducer, useState } from 'react';
import { actionScopeOf, useActionsRegistry, useOptionalDepRegistry } from '@weasel-js/routing/react';
import {
  actionItems,
  matchActionItem,
  type Action,
  type ActionItem,
  type ActionEnabledResult,
  type ActionsRegistry,
  type DepRegistry,
} from '@weasel-js/routing';
import { itemDepsFor, itemEligibleFor, itemEnabledFor } from '../ActionBar/itemEnabled';

export interface PaletteItems {
  registry: ActionsRegistry | null;
  /** The entries whose label or a tag contains `query`, in registration order. */
  filtered: readonly ActionItem[];
  /** `item`'s `enabled` state as last read. */
  enabledOf(item: ActionItem): ActionEnabledResult;
  /** Whether `item` can run now, asked live as `trigger` will ask it; a refusal rereads every row's state, so the row
   *  shows its reason. */
  admit(item: ActionItem): ActionEnabledResult;
  /** The tag that found `item`, when its label did not. */
  tagOf(item: ActionItem): string | undefined;
}

/** A key naming `item`'s row apart from every other entry's, kept across a reread of the registry. An
 *  `ActionItem.key` cannot be one: a plain action registered as `align:left` and `align`'s variant `left` share it. */
export function paletteRowKey(item: ActionItem): string {
  return `${item.key === item.action.id ? 'action' : 'variant'}|${item.key}`;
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
  // Bumped by a refused `admit`, so the states read again with nothing in the registry changed.
  const [stamp, bumpStamp] = useReducer((n: number) => n + 1, 0);

  // Keyed by `paletteRowKey`: two entries can share an `ActionItem.key`. A string, so an equal entry another read of
  // the registry built finds its state too.
  const enabledByRow = useMemo<ReadonlyMap<string, ActionEnabledResult>>(() => {
    void stamp;
    const m = new Map<string, ActionEnabledResult>();
    for (const item of allItems) m.set(paletteRowKey(item), enabledNow(item, registry, depReg));
    return m;
  }, [allItems, registry, depReg, stamp]);

  const { filtered, tags } = useMemo(() => {
    const byTag = new Map<string, string>();
    const kept = allItems.filter((i) => {
      const hit = matchActionItem(i, query);
      if (hit?.by === 'tag') byTag.set(paletteRowKey(i), hit.tag);
      return hit !== null;
    });
    return { filtered: kept, tags: byTag };
  }, [allItems, query]);

  return {
    registry,
    filtered,
    enabledOf: (item) => enabledByRow.get(paletteRowKey(item)) ?? ENABLED,
    admit: (item) => {
      const now = enabledNow(item, registry, depReg);
      if (!now.enabled) bumpStamp();
      return now;
    },
    tagOf: (item) => tags.get(paletteRowKey(item)),
  };
}

/** Whether `item` can run now, asked where the registry runs it: its active scope, which can be a scope below the
 *  palette's. */
function enabledNow(item: ActionItem, registry: ActionsRegistry | null, depReg: DepRegistry | null): ActionEnabledResult {
  const scope = actionScopeOf(registry);
  if (!itemEligibleFor(item, scope, depReg)) return { enabled: false };
  return itemEnabledFor(item, itemDepsFor(item, scope, depReg));
}
