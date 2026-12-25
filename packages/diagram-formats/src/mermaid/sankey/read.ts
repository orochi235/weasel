/** A Mermaid sankey as a one-page document holding a plot page: each CSV row `source,target,value` a link. */
import type { SankeyData, SankeyLink } from '@weasel-js/plot';
import type { ImportResult, PlotPage } from '../../document';
import { Warnings } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { chartTitle, readPageName, statementsOf, type LineClaim } from '../common/lines';
import { mermaidNumber } from '../common/number';

/** The page a sankey is read onto. */
export const SANKEY_PAGE = { width: 900, height: 540 } as const;


/** One CSV row's fields, RFC 4180 quoting read: `"a, b"` holds its comma, and `""` inside quotes is one quote. */
export function csvFields(row: string, line: number): string[] {
  const out: string[] = [];
  let k = 0;
  for (;;) {
    while (row[k] === ' ' || row[k] === '\t') k++;
    let field = '';
    if (row[k] === '"') {
      for (k++; ; k++) {
        if (k >= row.length) throw lineError('Mermaid', line, 'a quoted field is never closed');
        if (row[k] === '"' && row[k + 1] === '"') field += row[k++];
        else if (row[k] === '"') break;
        else field += row[k];
      }
      k++;
      while (row[k] === ' ' || row[k] === '\t') k++;
      if (k < row.length && row[k] !== ',') throw lineError('Mermaid', line, `"${row.slice(k)}" follows a quoted field`);
    } else {
      const end = row.indexOf(',', k);
      field = row.slice(k, end < 0 ? row.length : end).trim();
      k = end < 0 ? row.length : end;
    }
    out.push(field);
    if (k >= row.length) return out;
    k++;
  }
}

/** Whether `row` ends inside a quoted field, so its CSV record goes on to the next line. */
function quoteOpen(row: string): boolean {
  let k = 0;
  for (;;) {
    while (row[k] === ' ' || row[k] === '\t') k++;
    if (row[k] === '"') {
      for (k++; ; k++) {
        if (k >= row.length) return true;
        if (row[k] === '"' && row[k + 1] === '"') k++;
        else if (row[k] === '"') break;
      }
    }
    const comma = row.indexOf(',', k);
    if (comma < 0) return false;
    k = comma + 1;
  }
}

/** Whether `row` is a whole link: three fields, a flow the third. */
function isLink(row: string, line: number): boolean {
  try {
    const fields = csvFields(row, line);
    const flow = fields.length === 3 ? mermaidNumber(fields[2]!) : undefined;
    return flow !== undefined && flow >= 0;
  } catch {
    return false;
  }
}

/** A CSV record as one statement: over several lines while a quoted field is open, and a line opening `accTitle` or
 *  `accDescr` where it is a whole link, which is then no accessibility text. Throws, naming the line the record opened
 *  on, on a quoted field never closed. */
const csvRecord: LineClaim = (raw, k, line) => {
  const first = raw[k]!.trim();
  if (/^acc(?:Title|Descr)\s*[:{]/.test(first)) return isLink(first, line) ? { text: first, last: k } : undefined;
  let last = k;
  while (quoteOpen(raw.slice(k, last + 1).join('\n').trim())) {
    if (last + 1 >= raw.length) throw lineError('Mermaid', line, 'a quoted field is never closed');
    last++;
  }
  return last > k ? { text: raw.slice(k, last + 1).join('\n').trim(), last } : undefined;
};

/** Reads a Mermaid `sankey-beta` (or `sankey`) diagram. Throws, naming the line, on text that is not one. */
export function readMermaidSankey(text: string): ImportResult {
  const src = statementsOf(text, csvRecord);
  if (!/^sankey(?:-beta)?$/.test(src.header.text)) throw lineError('Mermaid', src.header.line, `"${src.header.text}" is not a sankey header`);
  const links: SankeyLink[] = src.body.map(({ text: row, line }) => {
    const fields = csvFields(row, line);
    if (fields.length !== 3) throw lineError('Mermaid', line, `a row is source,target,value; this one has ${fields.length} field(s)`);
    const [source, target, value] = fields as [string, string, string];
    const flow = mermaidNumber(value);
    if (flow === undefined || flow < 0) throw lineError('Mermaid', line, `"${value}" is not a flow; it is a number not below zero`);
    return { source, target, value: flow };
  });
  const warnings = new Warnings();
  const name = readPageName(src, warnings);
  const title = chartTitle(src);
  const data: SankeyData = { kind: 'sankey', ...(title !== undefined ? { title } : {}), links };
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(name ? { name } : {}), ...SANKEY_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
