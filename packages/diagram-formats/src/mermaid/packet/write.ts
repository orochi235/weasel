/** A plot page holding a packet diagram as Mermaid `packet-beta` text. */
import type { ExportResult, PlotPage } from '../../document';
import { settingLines } from '../common/setting';
import { mermaidQuoted, oneLine } from '../common/text';
import { plotToWrite } from '../plotCoverage';

const range = (start: number, end: number): string => (start === end ? `${start}` : `${start}-${end}`);

/** Bits per row as Mermaid takes them, `undefined` for its default of 32: rounded to a whole number from 1 as a chart draws them, with
 *  a warning, and dropped, with one, where no such number is near. */
function bitsPerRow(given: number | undefined, warn: (m: string) => void): number | undefined {
  if (given === undefined || given === 32) return undefined;
  const n = Math.max(1, Math.floor(given));
  if (n !== given) warn('Mermaid bits per row are whole numbers from 1; others were rounded to one or dropped.');
  return Number.isSafeInteger(n) ? n : undefined;
}

/** Writes `page`'s packet diagram as Mermaid, a gap as an unlabeled field (`""`), since Mermaid rejects a field that does
 *  not start where the one before ends, and a field with no label as a blank one (`" "`), so it reads back as a field. Throws on a page holding another kind of chart. */
export function writeMermaidPacket(page: PlotPage): ExportResult {
  const { data, warnings } = plotToWrite(page, 'packet', 'a packet diagram');
  const bits = bitsPerRow(data.bitsPerRow, (m) => warnings.add(m));
  const lines = [...(bits !== undefined ? settingLines(undefined, 'packet', 'bitsPerRow', bits) : []), 'packet-beta'];
  const title = data.title === undefined ? '' : oneLine(data.title, 'packet', (m) => warnings.add(m)).trim();
  if (title) lines.push(`  title ${title}`);
  let after = -1;
  for (const f of data.fields) {
    const whole = Number.isInteger(f.start) && Number.isInteger(f.end);
    if (!whole || f.end < f.start || f.start <= after) {
      warnings.add('Mermaid reads fields in order of their bits, never overlapping; fields that run backward or overlap were dropped.');
      continue;
    }
    if (f.start > after + 1) lines.push(`  ${range(after + 1, f.start - 1)}: ""`);
    const bits = f.relative ? `+${f.end - f.start + 1}` : range(f.start, f.end);
    lines.push(`  ${bits}: ${f.label === '' ? '" "' : mermaidQuoted(f.label)}`);
    after = f.end;
  }
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}
