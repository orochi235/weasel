import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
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
  /** The fill while `values` holds none. Default: `defaults`' fill. */
  initialFill?: ActivePaint;
  initialStroke?: ActivePaint;
  /** Default `'fill'`. */
  initialFocus?: PaintSlot;
  /** What a reset sets, and the none toggle restores where it took no paint. Default `DEFAULT_ACTIVE_PAINTS`. */
  defaults?: Partial<ActivePaintPair>;
  children: ReactNode;
}

const ActivePaintsContext = createContext<ActivePaints | null>(null);

/** Shares one set of active paints with everything below it. */
export function ActivePaintsProvider({
  paints: given, values, initialFill, initialStroke, initialFocus, defaults, children,
}: ActivePaintsProviderProps) {
  const paints = useMemo(() => {
    if (given) return given;
    const initial: Partial<ActivePaintPair> = {};
    if (initialFill !== undefined) initial.fill = initialFill;
    if (initialStroke !== undefined) initial.stroke = initialStroke;
    return createActivePaints({ values, initial, defaults, focus: initialFocus });
  }, [given, values, initialFill, initialStroke, initialFocus, defaults]);
  return <ActivePaintsContext.Provider value={paints}>{children}</ActivePaintsContext.Provider>;
}

/** The active paints of the `<ActivePaintsProvider>` above, re-rendering when they or their focus change. */
export function useActivePaints(): ActivePaintsValue {
  const paints = useContext(ActivePaintsContext);
  if (!paints) throw new Error('useActivePaints must be used inside <ActivePaintsProvider>');
  const state = useSyncExternalStore(paints.subscribe, paints.get);
  return useMemo(() => ({ ...paints, ...state }), [paints, state]);
}
