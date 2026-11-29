import type { DataNode, Row } from '@weasel-js/diagram';

/** A node's text, one line per text row. A header is its title, then its `aside` after a space. A divider is left out
 *  quietly, since it holds no text; `dropped` is called for a port row or slot, which do. A collapsed node is drawn as
 *  its header alone, so that is all it writes, and `folded` is called for the rows it hides. */
export function rowLines(node: DataNode, dropped: () => void, folded: () => void): string[] {
  if (node.rows === undefined) return [...(node.lines ?? [])];
  const collapsed = node.collapsed === true && node.rows[0]?.kind === 'header';
  if (collapsed && node.rows.length > 1) folded();
  const lines: string[] = [];
  for (const row of collapsed ? node.rows.slice(0, 1) : node.rows) {
    if (row.kind === 'label') lines.push(row.text);
    else if (row.kind === 'header') lines.push(headerText(row));
    else if (row.kind === 'field') lines.push(`${row.label}: ${row.value}`);
    else if (row.kind !== 'divider') dropped();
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
