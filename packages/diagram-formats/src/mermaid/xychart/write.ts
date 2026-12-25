/** A plot page holding an xychart as Mermaid `xychart-beta` text. */
import { xyValueDomain, type XyChartData } from '@weasel-js/plot';
import type { ExportResult, PlotPage } from '../../document';
import { mermaidQuoted } from '../common/text';
import { plotToWrite } from '../plotCoverage';

/** A category bare where Mermaid reads it back the same, else quoted. */
const category = (s: string): string => (/^[\w.-]+$/.test(s) ? s : mermaidQuoted(s));

const titled = (title: string | undefined): string => (title !== undefined ? ` ${mermaidQuoted(title)}` : '');

const RANGE_DROPPED = 'Mermaid axis ranges run between two numbers; ranges with an end that is not one were dropped.';

function xAxisLine(x: NonNullable<XyChartData['x']>, warn: (m: string) => void): string | null {
  if (x.kind === 'range' && Number.isFinite(x.min) && Number.isFinite(x.max)) return `x-axis${titled(x.title)} ${x.min} --> ${x.max}`;
  if (x.kind === 'range') {
    warn(RANGE_DROPPED);
    return x.title !== undefined ? `x-axis${titled(x.title)}` : null;
  }
  if (x.categories.length === 0) return x.title !== undefined ? `x-axis${titled(x.title)}` : null;
  return `x-axis${titled(x.title)} [${x.categories.map(category).join(', ')}]`;
}

/** The y axis line. Where one end is set, the other is written as the value the chart is drawn at, so the range drawn
 *  is the range read back. */
function yAxisLine(data: XyChartData & { y: NonNullable<XyChartData['y']> }, warn: (m: string) => void): string | null {
  const { y } = data;
  const set = [y.min, y.max].filter((v) => v !== undefined);
  let range: readonly [number, number] | undefined;
  if (!set.every(Number.isFinite)) warn(RANGE_DROPPED);
  else if (set.length === 2) range = [y.min!, y.max!];
  else if (set.length === 1) {
    range = xyValueDomain(data);
    warn('Mermaid holds both ends of the y axis or neither; the automatic end was written as the value it is drawn at.');
  }
  if (range === undefined && y.title === undefined) return null;
  return `y-axis${titled(y.title)}${range !== undefined ? ` ${range[0]} --> ${range[1]}` : ''}`;
}

/** Writes `page`'s xychart as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidXychart(page: PlotPage): ExportResult {
  const { data, warnings } = plotToWrite(page, 'xychart', 'an xychart');
  const warn = (m: string) => warnings.add(m);
  const lines = [data.orientation === 'horizontal' ? 'xychart-beta horizontal' : 'xychart-beta'];
  if (data.title !== undefined) lines.push(`  title ${mermaidQuoted(data.title)}`);
  const x = data.x && xAxisLine(data.x, warn);
  if (x) lines.push(`  ${x}`);
  const y = data.y && yAxisLine({ ...data, y: data.y }, warn);
  if (y) lines.push(`  ${y}`);
  for (const s of data.series) {
    if (s.values.some((v) => !Number.isFinite(v))) warn('Mermaid holds no missing values; they were written as 0.');
    lines.push(`  ${s.kind}${titled(s.name)} [${s.values.map((v) => (Number.isFinite(v) ? v : 0)).join(', ')}]`);
  }
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}
