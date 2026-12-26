import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTileTrace, type TileTrace } from './tileTrace';

/** The props both tile charts take for tracing. */
export interface TileTraceProps {
  /** A trace shared with other charts, from `useTileTrace`: hovering or focusing a tile in any of them traces its key
   *  in all. Not given, the chart keeps its own. */
  trace?: TileTrace;
  /** A key to show traced whatever is hovered or focused, or `null` to show none. To share a trace between charts, pass
   *  `trace` instead. */
  traced?: string | null;
  /** Hears each change of the chart's trace, in this chart or another sharing it: a tile's key as it is hovered or
   *  focused, `null` once neither. */
  onTrace?: (key: string | null) => void;
}

/** The trace a chart's tiles claim keys on, and the key it shows: `traced` where given, the trace's own otherwise. */
export function useTrace({ trace: shared, traced, onTrace }: TileTraceProps): { trace: TileTrace; traced: string | null } {
  const own = useTileTrace();
  const trace = shared ?? own;
  const live = useSyncExternalStore(trace.subscribe, trace.current, trace.current);
  const heard = useRef(onTrace);
  useLayoutEffect(() => { heard.current = onTrace; });
  // The last key told to `onTrace`, from the trace's key at mount, so mounting onto an active trace stays silent.
  const told = useRef(trace.current());
  const [tell] = useState(() => (key: string | null) => {
    if (key === told.current) return;
    told.current = key;
    heard.current?.(key);
  });
  // Two holds of one listener: the layout one hears a parent's layout effect focus a tile, and the passive one outlasts
  // it on unmount, when the chart's tiles release their claims in layout cleanup. On a new trace, the tiles' layout
  // effects claim on it before this one subscribes, so it tells whatever the new trace already holds.
  useLayoutEffect(() => {
    const off = trace.subscribe(tell);
    tell(trace.current());
    return off;
  }, [trace, tell]);
  useEffect(() => trace.subscribe(tell), [trace, tell]);
  return { trace, traced: traced === undefined ? live : traced };
}
