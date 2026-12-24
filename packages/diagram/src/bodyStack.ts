/**
 * Where a body's rows go inside its box, from heights already measured: what a
 * fresh layout and one read back from a body's trait both stack with.
 */
import type { BodySpec, Row, RowBox } from './body';
import { DEFAULT_BODY_GAP, HEADER_ASIDE_GAP, HEADER_PAD } from './bodyMeasure';
import { contentBox, type Bounds } from './outline';
import type { HeaderBand } from './types';

/** The space between a body's outline and its rows when it names none. */
export const DEFAULT_BODY_PADDING = 8;
/** Where a body's rows sit when it is taller than they need and names no place. */
export const DEFAULT_BODY_ALIGN: NonNullable<BodySpec['verticalAlign']> = 'center';

/** `rows` with its header taken off the front. Throws on a header anywhere else. */
export function splitHeader(rows: readonly Row[]): { header?: Extract<Row, { kind: 'header' }>; rows: readonly Row[] } {
  const late = rows.findIndex((r, i) => i > 0 && r.kind === 'header');
  if (late !== -1) throw new Error(`body: a 'header' row must be the first row, but row ${late} is one`);
  const first = rows[0];
  return first?.kind === 'header' ? { header: first, rows: rows.slice(1) } : { rows };
}

/** Where each of `spec`'s rows sits inside `bounds`: `heights[i]` is row `i`'s, and `band`
 *  says where a header's text sits in its band. A header's box is its text's line box. */
export function stackRows(spec: BodySpec, bounds: Bounds, heights: readonly number[], band?: HeaderBand): RowBox[] {
  const padding = spec.padding ?? DEFAULT_BODY_PADDING;
  const gap = spec.gap ?? DEFAULT_BODY_GAP;
  const { header, rows } = splitHeader(spec.rows);
  const out: RowBox[] = [];
  let below = bounds;
  if (header !== undefined) {
    const tall = Math.min(heights[0] ?? 0, bounds.height);
    const pad = header.pad ?? HEADER_PAD;
    const text = band?.text ?? { y: pad, height: Math.max(tall - pad * 2, 0) };
    const inner = Math.max(bounds.width - padding * 2, 0);
    const asideWidth = header.aside === undefined ? undefined : Math.min(band?.aside?.width ?? 0, inner);
    const aside = asideWidth === undefined ? undefined : {
      x: bounds.x + bounds.width - padding - asideWidth, y: bounds.y + (band?.aside?.y ?? text.y),
      width: asideWidth, height: band?.aside?.height ?? text.height,
    };
    out.push({
      row: header, index: 0, x: bounds.x + padding, y: bounds.y + text.y, height: text.height,
      width: asideWidth === undefined ? inner : Math.max(inner - asideWidth - HEADER_ASIDE_GAP, 0),
      ...(aside === undefined ? {} : { aside }),
    });
    below = { x: bounds.x, y: bounds.y + tall, width: bounds.width, height: bounds.height - tall };
  }
  const first = header === undefined ? 0 : 1;
  const own = heights.slice(first, first + rows.length);
  const inner = contentBox(spec.outline, below);
  const width = Math.max(inner.width - padding * 2, 0);
  const used = own.reduce((sum, h) => sum + h, 0) + gap * Math.max(own.length - 1, 0);
  const slack = Math.max(inner.height - padding * 2 - used, 0);
  const share = { top: 0, center: 0.5, bottom: 1 }[spec.verticalAlign ?? DEFAULT_BODY_ALIGN];
  let y = inner.y + padding + slack * share;
  for (const [i, row] of rows.entries()) {
    const index = i + first;
    const h = own[i]!;
    out.push(row.kind === 'divider'
      ? { row, index, x: inner.x + (row.inset ?? 0), y, width: Math.max(inner.width - 2 * (row.inset ?? 0), 0), height: h }
      : rowBox(row, index, inner.x + padding, width, y, h));
    y += h + gap;
  }
  return out;
}

/** A row other than a divider: the padded width, or a sized slot's width centered in it. */
function rowBox(row: Row, index: number, x: number, width: number, y: number, height: number): RowBox {
  const w = row.kind === 'slot' && row.width !== undefined ? Math.min(row.width, width) : width;
  return { row, index, x: x + (width - w) / 2, y, width: w, height };
}

/** Slot `slot` of the `slots` equal ones a `ports` row standing at `box` is cut into, from the top. */
export function rowSlot(box: Bounds, slot: number, slots: number): { y: number; height: number } {
  const height = box.height / slots;
  return { y: box.y + slot * height, height };
}
