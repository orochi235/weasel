import { applyDiagramTheme, type ApplyDiagramThemeOptions, type DiagramTheme } from '@weasel-js/diagram';
import { plotMeasureOf, plotThemeOf } from '@weasel-js/diagram-formats';
import { plotRootOf, plotRootsIn, replacePlotData } from '@weasel-js/plot';
import type { ChartScene } from '../chartDocument';

// --8<-- [start:apply-chart-theme]
/** Whether `id` or anything under it is locked: redrawing a plot rewrites its root and every mark. */
function heldByLock(scene: ChartScene, id: string): boolean {
  return scene.isLocked(id as never) || scene.childrenOf(id as never).some((c) => heldByLock(scene, c));
}

/** Recolors the chart in `theme`, its shapes and its charts alike, as one undo entry. A plot with any part locked
 *  keeps its look whole, as a locked shape does. */
export function applyChartTheme(
  scene: ChartScene, theme: DiagramTheme, label = `Theme: ${theme.name}`, opts: ApplyDiagramThemeOptions = {},
): void {
  scene.batch(label, () => {
    applyDiagramTheme(scene, theme, label, opts);
    const plotTheme = plotThemeOf(theme);
    const measure = opts.measure === undefined ? {} : { measure: plotMeasureOf(opts.measure) };
    for (const id of plotRootsIn(scene as never)) {
      if (heldByLock(scene, id)) continue;
      replacePlotData(scene, id, plotRootOf(scene.get(id))!.data, { label, theme: plotTheme, ...measure });
    }
  }, opts.coalesceKey !== undefined ? { coalesceKey: opts.coalesceKey } : {});
}
// --8<-- [end:apply-chart-theme]
