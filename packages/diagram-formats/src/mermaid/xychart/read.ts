/** A Mermaid xychart as a one-page document holding a plot page. */
import type { XyChartData, XySeries } from '@weasel-js/plot';
import type { ImportResult, PlotPage } from '../../document';
import { Warnings } from '@weasel-js/registry';
import { readPageName } from '../common/lines';
import { parseXyChart } from './parse';

/** The page an xychart is read onto. */
export const XYCHART_PAGE = { width: 800, height: 500 } as const;

/** Reads a Mermaid `xychart-beta` (or `xychart`) diagram. Throws, naming the line, on text that is not one. */
export function readMermaidXychart(text: string): ImportResult {
  const parsed = parseXyChart(text);
  const warnings = new Warnings();
  let own: string | undefined;
  let x: XyChartData['x'];
  let y: XyChartData['y'];
  const series: XySeries[] = [];
  for (const s of parsed.statements) {
    switch (s.kind) {
      case 'title': own = s.text; break;
      case 'x-axis':
        x = s.range !== undefined
          ? { kind: 'range', ...(s.title !== undefined ? { title: s.title } : {}), min: s.range[0], max: s.range[1] }
          : { kind: 'band', ...(s.title !== undefined ? { title: s.title } : {}), categories: s.categories ?? [] };
        break;
      case 'y-axis':
        y = { ...(s.title !== undefined ? { title: s.title } : {}), ...(s.range !== undefined ? { min: s.range[0], max: s.range[1] } : {}) };
        break;
      case 'bar':
      case 'line':
        series.push({ kind: s.kind, ...(s.name !== undefined ? { name: s.name } : {}), values: s.values });
        break;
    }
  }
  const named = readPageName(parsed.source, warnings, own);
  // A blank title statement leaves the front matter's title to name the chart, as it names the page.
  const title = own || parsed.source.title;
  const data: XyChartData = {
    kind: 'xychart',
    ...(title !== undefined && title !== '' ? { title } : {}),
    ...(parsed.orientation === 'horizontal' ? { orientation: 'horizontal' } : {}),
    ...(x !== undefined ? { x } : {}),
    ...(y !== undefined ? { y } : {}),
    series,
  };
  const name = title || named;
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(name ? { name } : {}), ...XYCHART_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
