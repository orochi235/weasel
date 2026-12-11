/** A plot page holding a sankey as Mermaid `sankey-beta` text: front matter for its title, then a CSV row per link. */
import type { ExportResult, PlotPage } from '../../document';
import { Warnings } from '../../graphRead';
import { titleLines, warnDroppedPageName } from '../common/lines';
import { distinctSpellings } from '../common/spellings';
import { oneLine } from '../common/text';

/** A field bare where it reads back the same, else quoted, a quote inside doubled. A row starting `%%` or `acc` would
 *  read as a comment or accessibility text. */
const quoted = (s: string): string => (/[",]/.test(s) || s !== s.trim() || /^(?:%%|acc)/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Writes `page`'s sankey as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidSankey(page: PlotPage): ExportResult {
  const data = page.data;
  if (data.kind !== 'sankey') throw new Error(`Mermaid writes this chart as a sankey only; the page holds a ${(data as { kind: string }).kind}`);
  const warnings = new Warnings();
  warnDroppedPageName({ ...(page.name !== undefined ? { name: page.name } : {}), data }, (m) => warnings.add(m));
  const names = distinctSpellings(
    data.links.flatMap((l) => [l.source, l.target]), (s) => oneLine(s, 'sankey', (m) => warnings.add(m)),
    () => warnings.add('Mermaid would read some node names as one once written; they were numbered to stay apart.'), ' ',
  );
  const field = (s: string) => quoted(names.get(s) ?? s);
  const rows = data.links.map((l) => {
    const ok = Number.isFinite(l.value) && l.value >= 0;
    if (!ok) warnings.add('Mermaid holds flows of zero or more; others were written as 0.');
    return `${field(l.source)},${field(l.target)},${ok ? l.value : 0}`;
  });
  return { text: `${[...titleLines(data.title), 'sankey-beta', '', ...rows].join('\n')}\n`, warnings: warnings.all() };
}
