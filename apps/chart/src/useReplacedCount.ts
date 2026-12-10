import type { HistoryStep } from '@weasel-js/core';
import { useEffect, useState } from 'react';
import type { ChartScene } from './chartDocument';
import { isChartReplacement } from './chartPersistence';

/** The history steps that apply an entry's ops, rather than only moving entries between stacks. */
const REPLACING_STEPS: ReadonlySet<HistoryStep['kind']> = new Set(['push', 'undo', 'redo', 'goto']);

/** How many times New, Open, Import, or an undo or redo across one has replaced `scene`'s chart, so the panels that
 *  open for what a chart holds read it afresh. */
export function useReplacedCount(scene: ChartScene): number {
  const [replaced, setReplaced] = useState(0);
  useEffect(() => scene.history.observe((step) => {
    if (!REPLACING_STEPS.has(step.kind)) return;
    if (step.entries.some((e) => isChartReplacement(e.label))) setReplaced((n) => n + 1);
  }), [scene]);
  return replaced;
}
