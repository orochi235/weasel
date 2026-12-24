import { useMemo, useSyncExternalStore } from 'react';
import type { ChartScene } from './chartDocument';
import { onChartReplaced } from './chartPersistence';

function replacedCounter(scene: ChartScene) {
  let count = 0;
  return {
    subscribe: (changed: () => void) => onChartReplaced(scene, () => { count += 1; changed(); }),
    get: () => count,
  };
}

/** How many times New, Open, Import, or an undo or redo across one has replaced `scene`'s chart, so what opens for
 *  what a chart holds reads it afresh. It changes in the render that first shows the new chart's nodes. */
export function useReplacedCount(scene: ChartScene): number {
  const counter = useMemo(() => replacedCounter(scene), [scene]);
  return useSyncExternalStore(counter.subscribe, counter.get);
}
