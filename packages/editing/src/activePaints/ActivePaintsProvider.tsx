import { createContext, useContext, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';
import type { PaintSlot } from '@weasel-js/paint';
import type { ToolOptionValues } from '@weasel-js/routing';
import {
  createActivePaints, type ActivePaint, type ActivePaintPair, type ActivePaints, type ActivePaintsState,
} from './activePaints';

/** What {@link useActivePaints} answers: the active paints now, and every edit to them. */
export type ActivePaintsValue = ActivePaints & ActivePaintsState;

/** Props for {@link ActivePaintsProvider}. */
export interface ActivePaintsProviderProps {
  /** The active paints to share. Default: ones made from the props below. */
  paints?: ActivePaints;
  /** Where the fill and stroke are kept, as the shared `fill` and `stroke` tool options. Default: a store of
   *  its own. */
  values?: ToolOptionValues;
  /** The fill while `values` holds none. Default: `defaults`' fill. Read once, when the paints are made. */
  initialFill?: ActivePaint;
  /** The stroke while `values` holds none. Default: `defaults`' stroke. Read once, when the paints are made. */
  initialStroke?: ActivePaint;
  /** Default `'fill'`. Read once, when the paints are made. */
  initialFocus?: PaintSlot;
  /** What a reset sets, and the none toggle restores where it took no paint. Default `DEFAULT_ACTIVE_PAINTS`.
   *  Read when used, so a new one takes effect without new paints. */
  defaults?: Partial<ActivePaintPair>;
  children: ReactNode;
}

const ActivePaintsContext = createContext<ActivePaints | null>(null);

/** Shares one set of active paints with everything below it. The paints it makes are new only when `values`
 *  is; they write their starting paints into `values` once the provider commits. */
export function ActivePaintsProvider({
  paints: given, values, initialFill, initialStroke, initialFocus, defaults, children,
}: ActivePaintsProviderProps) {
  const [start] = useState(() => {
    const initial: Partial<ActivePaintPair> = {};
    if (initialFill !== undefined) initial.fill = initialFill;
    if (initialStroke !== undefined) initial.stroke = initialStroke;
    return { initial, focus: initialFocus };
  });
  const defaultsRef = useLatest(defaults);
  const paints = useMemo(
    () => given ?? createActivePaints({
      values, ...start, initial: { ...defaults, ...start.initial }, defaults: () => defaultsRef.current, seed: false,
    }),
    [given, values, start, defaultsRef],
  );
  useLayoutEffect(() => {
    if (paints === given) return;
    paints.seed();
    // Held for the provider's life, so a paint another writer puts in `values` reaches the none toggle.
    return paints.subscribe(() => {});
  }, [paints, given]);
  return <ActivePaintsContext.Provider value={paints}>{children}</ActivePaintsContext.Provider>;
}

/** The active paints of the `<ActivePaintsProvider>` above, re-rendering when they or their focus change. */
export function useActivePaints(): ActivePaintsValue {
  const paints = useContext(ActivePaintsContext);
  if (!paints) throw new Error('useActivePaints must be used inside <ActivePaintsProvider>');
  const state = useSyncExternalStore(paints.subscribe, paints.get);
  return useMemo(() => ({ ...paints, ...state }), [paints, state]);
}
