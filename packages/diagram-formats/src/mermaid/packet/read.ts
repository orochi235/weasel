/** A Mermaid packet diagram as a one-page document holding a plot page. */
import type { PacketData, PacketField } from '@weasel-js/plot';
import type { ImportResult, PlotPage } from '../../document';
import { Warnings } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { chartTitle, readPageName, statementsOf, type Statement } from '../common/lines';
import { mermaidNumber, requireNumber } from '../common/number';
import { settingOf } from '../common/setting';
import { unquote } from '../xychart/parse';

/** The page a packet diagram is read onto. */
export const PACKET_PAGE = { width: 800, height: 400 } as const;

const FIELD = /^(?:(\d+)(?:\s*-\s*(\d+))?|\+(\d+))\s*:\s*("[^"]*"|'[^']*')$/;

/** `0-15: "label"`, `16: "label"` or `+8: "label"` as a field after one ending at `after`. Throws, naming the line, on
 *  a line that is not one, or a field that runs backward or overlaps the one before. */
function fieldOf(s: Statement, after: number): PacketField {
  const m = FIELD.exec(s.text);
  if (m === null) throw lineError('Mermaid', s.line, `"${s.text}" is not a packet field`);
  const label = unquote(m[4]!);
  if (m[3] !== undefined) {
    const count = requireNumber(m[3], s.line);
    if (count < 1) throw lineError('Mermaid', s.line, 'a field takes at least one bit');
    return { start: after + 1, end: after + count, label, relative: true };
  }
  const start = requireNumber(m[1]!, s.line);
  const end = m[2] !== undefined ? requireNumber(m[2], s.line) : start;
  if (end < start) throw lineError('Mermaid', s.line, `a field runs from its first bit to its last, and ${start}-${end} runs backward`);
  if (start <= after) throw lineError('Mermaid', s.line, `the field at ${start} overlaps the one before, which ends at bit ${after}`);
  return { start, end, label };
}

/** Bits per row as Mermaid takes them: a whole number from 1. */
function bitsOf(text: string): number | undefined {
  const n = mermaidNumber(text);
  return n !== undefined && Number.isSafeInteger(n) && n >= 1 ? n : undefined;
}

/** Reads a Mermaid `packet-beta` (or `packet`), an unlabeled field as a gap. Throws, naming the line, on text that is not one. */
export function readMermaidPacket(text: string): ImportResult {
  const src = statementsOf(text);
  if (!/^packet(?:-beta)?$/.test(src.header.text)) throw lineError('Mermaid', src.header.line, `"${src.header.text}" is not a packet header`);
  const warnings = new Warnings();
  let own: string | undefined;
  const fields: PacketField[] = [];
  let after = -1;
  for (const s of src.body) {
    const t = /^title(?:\s+(.*))?$/s.exec(s.text);
    if (t !== null) {
      own = t[1]?.trim() || undefined;
      continue;
    }
    const field = fieldOf(s, after);
    after = field.end;
    if (field.label !== '') fields.push(field);
  }
  const bits = settingOf(src, 'packet', 'bitsPerRow', bitsOf);
  const name = readPageName(bits.rest, warnings, own);
  const title = chartTitle(src, own);
  const data: PacketData = { kind: 'packet', ...(title !== undefined ? { title } : {}), ...(bits.value !== undefined ? { bitsPerRow: bits.value } : {}), fields };
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(name !== undefined ? { name } : {}), ...PACKET_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
