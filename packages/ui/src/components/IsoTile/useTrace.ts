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
  const [tell] = useState(() => (key: string | null) => heard.current?.(key));
  // Two holds of one listener: the layout one hears a parent's layout effect focus a tile, and the passive one outlasts
  // it on unmount, when the chart's tiles release their claims in layout cleanup.
  useLayoutEffect(() => trace.subscribe(tell), [trace, tell]);
  useEffect(() => trace.subscribe(tell), [trace, tell]);
  return { trace, traced: traced === undefined ? live : traced };
}
