/**
 * A built body's rows laid out again from what its trait records, with nothing measured: what its painter, its
 * resize, and its ports read, so all three agree at any size.
 */
import type { Row, RowBox } from './body';
import { rowSlot, stackRows } from './bodyStack';
import type { Bounds } from './outline';
import type { BodyDivider, DiagramNode, PortSpec } from './types';

/** The divider row `d` records. */
export const dividerRow = (d: BodyDivider): Row => (d.inset === undefined ? { kind: 'divider' } : { kind: 'divider', inset: d.inset });

/** The rows `trait` records that hold no text, by place. */
export function textlessRows(trait: DiagramNode): Map<number, Row> {
  return new Map<number, Row>([
    ...(trait.body?.dividers ?? []).map((d) => [d.index, dividerRow(d)] as const),
    ...(trait.fixed?.rows ?? []).map(({ index, row }) => [index, row] as const),
  ]);
}

/** Where a built body's rows go when it is at `box`, from the row heights its trait records, a row of text as a
 *  slot of its height. Null for a body that records none. */
export function recordedLayout(trait: DiagramNode, box: Bounds): RowBox[] | null {
  const layout = trait.body ?? trait.fixed;
  if (layout?.heights === undefined || trait.outline === undefined) return null;
  const textless = textlessRows(trait);
  const rows = layout.heights.map((height, i): Row => {
    if (i === 0 && trait.header !== undefined) return { kind: 'header', text: '', ...(trait.header.aside ? { aside: '' } : {}) };
    return textless.get(i) ?? { kind: 'slot', height };
  });
  const spec = { outline: trait.outline, rows, padding: layout.padding, gap: layout.gap, verticalAlign: layout.verticalAlign };
  return stackRows(spec, box, layout.heights, trait.header);
}

/** `ports`, which are `trait`'s, as they stand with the body at `box`: a row port's anchor is level with its slot in
 *  the row as laid out at that size. A body that records no row heights keeps the anchors it was built with. */
export function portsAt(trait: DiagramNode, ports: readonly PortSpec[], box: Bounds): readonly PortSpec[] {
  if (box.height <= 0 || !ports.some((p) => p.row !== undefined)) return ports;
  const rows = recordedLayout(trait, box);
  if (rows === null) return ports;
  return ports.map((port): PortSpec => {
    const row = port.row === undefined ? undefined : rows[port.row.index];
    if (row === undefined) return port;
    const { y, height } = rowSlot(row, port.row!.slot, port.row!.slots);
    return { ...port, at: { ...port.at, v: (y + height / 2 - box.y) / box.height } };
  });
}
