import type { ClusterRow, DataNode, Row } from '@weasel-js/diagram';

/** Whether `node` is drawn as its header alone. */
export const isFolded = (node: DataNode): boolean => node.collapsed === true && node.rows?.[0]?.kind === 'header';

/** The rows `node` is drawn with: its header alone when it is collapsed. */
export const drawnRows = (node: DataNode): readonly Row[] => (isFolded(node) ? node.rows!.slice(0, 1) : node.rows ?? []);

/** A row's text on one line, `undefined` for a row that holds none. A header's is its title, then its `aside` after a space. */
export function rowText(row: Row | ClusterRow): string | undefined {
  if (row.kind === 'label') return row.text;
  if (row.kind === 'header') return headerText(row);
  return row.kind === 'field' ? `${row.label}: ${row.value}` : undefined;
}

/** A node's text, one line per text row; a row of another kind is left out. A collapsed node is drawn as its header alone, so that is all it writes, and `folded` is
 *  called for the rows it hides. */
export function rowLines(node: DataNode, folded: () => void): string[] {
  if (node.rows === undefined) return [...(node.lines ?? [])];
  if (isFolded(node) && node.rows.length > 1) folded();
  const lines: string[] = [];
  for (const row of drawnRows(node)) {
    const text = rowText(row);
    if (text !== undefined) lines.push(text);
  }
  return lines;
}

/** A header row's text: its title, then its `aside` after a space. */
const headerText = (row: Extract<Row, { kind: 'header' }>): string => (row.aside !== undefined && row.aside !== '' ? `${row.text} ${row.aside}` : row.text);

/** `node`'s rows, its lines as label rows where it has none, and a header as the label row of its text. */
export function labelRows(node: DataNode): Row[] {
  if (node.rows === undefined) return (node.lines ?? []).map((text) => ({ kind: 'label', text }));
  return node.rows.map((row) => (row.kind === 'header' ? { kind: 'label', text: headerText(row) } : row));
}
