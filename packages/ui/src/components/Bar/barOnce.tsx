import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';

/** The item of a bar a cell draws, as the path of item keys from the outermost bar, and whether it is a measuring copy. */
interface BarItemPlace {
  /** Null in a lane outside any item. */
  path: string | null;
  lane: boolean;
}

const ItemContext = createContext<BarItemPlace | null>(null);

/** Which once-on-mount defaults of a bar's items have been spent, by item path: kept by the outermost bar. */
const SpentContext = createContext<Map<string, true> | null>(null);

const SEP = '\u0000';

/** Draws `children` as the item `itemKey` of the bar around them. */
export function BarItemScope({ itemKey, children }: { itemKey: string; children: ReactNode }) {
  const outer = useContext(ItemContext);
  const path = outer?.path == null ? itemKey : `${outer.path}${SEP}${itemKey}`;
  return <ItemContext.Provider value={{ path, lane: outer?.lane === true }}>{children}</ItemContext.Provider>;
}

/** Marks what a bar draws out of sight to measure: nothing in it acts on a once-on-mount default. */
export function BarLaneScope({ children }: { children: ReactNode }) {
  const outer = useContext(ItemContext);
  return <ItemContext.Provider value={{ path: outer?.path ?? null, lane: true }}>{children}</ItemContext.Provider>;
}

/**
 * Holds what a bar's items remember across the remounts the bar causes, as a cell folding into More and back, for the
 * bar whose item keys are `keys`. The outermost bar keeps the record; each bar forgets an item of its own once it
 * leaves.
 */
export function BarOnceScope({ keys, children }: { keys: readonly string[]; children: ReactNode }) {
  const outer = useContext(SpentContext);
  const [own] = useState(() => new Map<string, true>());
  const spent = outer ?? own;
  const place = useContext(ItemContext);
  const prefix = place?.path == null ? '' : `${place.path}${SEP}`;
  const keysKey = keys.join(SEP);
  useLayoutEffect(() => {
    const kept = new Set(keysKey.split(SEP));
    for (const path of spent.keys()) {
      if (!path.startsWith(prefix)) continue;
      const rest = path.slice(prefix.length);
      const at = rest.indexOf(SEP);
      if (!kept.has(at < 0 ? rest : rest.slice(0, at))) spent.delete(path);
    }
  }, [spent, prefix, keysKey]);
  return <SpentContext.Provider value={spent}>{children}</SpentContext.Provider>;
}

/** A default a component acts on once on mount, as a menu's `defaultOpen`: whether it is still to come, and setting it. */
export interface BarOnce {
  readonly pending: boolean;
  /** Spends it (false), or sets it to come again (true), as when what it opens loses its last row without the reader
   *  closing it. */
  set: (pending: boolean) => void;
}

/**
 * A once-on-mount default that holds across the remounts a bar causes: `want` on the caller's mount, then pending until
 * spent. A remount of the same item of a bar, as its cell folds into More or comes back, keeps it spent, until the
 * item leaves the bar. In the copy a bar draws out of sight to measure, never pending. Outside a bar, each mount is the
 * caller's.
 */
export function useBarOnce(want: boolean): BarOnce {
  const place = useContext(ItemContext);
  const spent = useContext(SpentContext);
  const key = spent !== null ? (place?.path ?? null) : null;
  const lane = place?.lane === true;
  const [state] = useState(() => ({ pending: want && !lane && !(key !== null && spent!.has(key)) }));
  const latest = useLatest({ key, spent, lane });
  const [once] = useState((): BarOnce => ({
    get pending() {
      return state.pending && !latest.current.lane;
    },
    set(pending) {
      const { key: at, spent: record, lane: copy } = latest.current;
      if (copy) return;
      state.pending = pending;
      if (at === null || record === null) return;
      if (pending) record.delete(at);
      else record.set(at, true);
    },
  }));
  return once;
}
