/** A packet diagram compiled to rows of bit fields. */
import { maxOf } from '@weasel-js/geom';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { spanMark } from '../marks/boxes';
import { textMark } from '../marks/text';
import type { PlotMark } from '../marks/types';
import { scaledText, type PlotMeasure } from '../measure';
import { bandScale, type BandScale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import { packetFieldBits } from './bits';
import type { PacketData, PacketField } from './types';
import { appendMarks } from '../marks/append';

/** Where a packet's rows landed: a band per bit of a row across, and each row's box from `boxTop(row)` down. */
export interface PacketLayout {
  /** Over a row's bits, keyed `'0'` to one less than the bits per row. */
  bits: BandScale;
  bitsPerRow: number;
  rows: number;
  /** The top of row `row`'s field boxes, under its bit numbers. */
  boxTop(row: number): number;
  boxHeight: number;
  rowScale: number;
}

/** One row's share of a field: its first and last bit there. */
export interface PacketPiece {
  row: number;
  lo: number;
  hi: number;
}

const BOX = 32;
const GAP = 6;
const INSET = 2;

/** The most bits a row holds: at 128 a bit's box is about 6 px across an 800 px chart, as narrow as a bit number stays legible. */
export const PACKET_MAX_BITS_PER_ROW = 128;

/** The last bit a packet draws, so 4096 bits, 512 bytes: 128 rows at the default 32 bits a row. */
export const PACKET_MAX_BIT = 4095;

/** The bits per row `data` lays out: its own, held to 1 to {@link PACKET_MAX_BITS_PER_ROW}, else 32. */
export const packetBitsPerRow = (data: PacketData): number => {
  const n = Math.floor(data.bitsPerRow ?? 32);
  return Number.isNaN(n) ? 32 : Math.min(PACKET_MAX_BITS_PER_ROW, Math.max(1, n));
};

/** The last bit of `field` that is drawn, its own cut at {@link PACKET_MAX_BIT}; `null` for a field that runs
 *  backward or starts past the last bit. A fractional end is read as the bit it falls in. */
function lastBit(field: PacketField): number | null {
  const { first, last } = packetFieldBits(field);
  const end = Math.min(last, PACKET_MAX_BIT);
  return field.start >= 0 && field.end >= field.start && end >= first ? end : null;
}

/** A field cut where it wraps: one piece per row it covers, up to {@link PACKET_MAX_BIT}, a fractional bit read as the
 *  bit it falls in. None for a field that runs backward or starts past it. */
export function packetPieces(field: PacketField, bitsPerRow: number): PacketPiece[] {
  if (!Number.isSafeInteger(bitsPerRow) || bitsPerRow < 1) {
    throw new RangeError(`packetPieces: bitsPerRow must be a positive integer, got ${bitsPerRow}`);
  }
  const end = lastBit(field);
  if (end === null) return [];
  const start = packetFieldBits(field).first;
  const pieces: PacketPiece[] = [];
  for (let row = Math.floor(start / bitsPerRow); row <= Math.floor(end / bitsPerRow); row++) {
    pieces.push({ row, lo: Math.max(start, row * bitsPerRow), hi: Math.min(end, (row + 1) * bitsPerRow - 1) });
  }
  return pieces;
}

/** Lays out `data`'s rows in `size` below `top`. */
export function packetLayout(data: PacketData, size: { width: number; height: number }, top: number, theme: PlotTheme, measure: PlotMeasure): PacketLayout {
  const bitsPerRow = packetBitsPerRow(data);
  const ends = data.fields.map(lastBit).filter((end) => end !== null);
  const rows = ends.length === 0 ? 0 : Math.floor(maxOf(ends) / bitsPerRow) + 1;
  const line = measure('0', theme.font).height;
  const bits = bandScale({
    domain: Array.from({ length: bitsPerRow }, (_, i) => String(i)),
    range: [PAD, Math.max(PAD + 1, size.width - PAD)], paddingInner: 0, paddingOuter: 0,
  });
  const pitch = line + INSET + BOX + GAP;
  const wantedHeight = rows * pitch - GAP;
  const rowScale = rows > 0 ? Math.min(1, Math.max(0, size.height - top - PAD) / wantedHeight) : 1;
  return {
    bits, bitsPerRow, rows, rowScale,
    boxTop: (row) => top + (row * pitch + line + INSET) * rowScale,
    boxHeight: BOX * rowScale,
  };
}

/** `label` set to fit a piece's box `room` wide and `height` tall: at the row's scale, or smaller where that is too
 *  big, and written whole; `null` where it would come out under 1 px. */
function fittedLabel(label: string, room: number, height: number, rowScale: number, theme: PlotTheme, measure: PlotMeasure) {
  const full = measure(label, theme.font);
  const scale = Math.min(rowScale, full.width > 0 ? room / full.width : rowScale, full.height > 0 ? height / full.height : rowScale);
  return theme.font.fontSize * scale >= 1 ? scaledText(theme.font, measure, scale) : null;
}

function fieldMarks(field: PacketField, i: number, layout: PacketLayout, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const { bits, bitsPerRow, boxHeight, rowScale } = layout;
  const marks: PlotMark[] = [];
  if (rowScale === 0) return marks;
  // Scaled from the full size, as the row pitch is, so a bit number fits the room the pitch left for it.
  const numbers = scaledText(theme.font, measure, rowScale);
  const font = { font: numbers.font, color: theme.text, measure: numbers.measure };
  let widest: { x0: number; x1: number; y: number } | null = null;
  for (const { row, lo, hi } of packetPieces(field, bitsPerRow)) {
    const x0 = bits.start(String(lo % bitsPerRow));
    const x1 = bits.start(String(hi % bitsPerRow)) + bits.bandwidth;
    const y = layout.boxTop(row);
    const box = spanMark({ key: `field:${i}:${row}`, x0, x1, y, height: boxHeight, color: seriesColor(theme, i), opacity: 0.3, datum: { field: i } });
    box.data.stroke = { paint: { color: theme.axis }, width: 1 };
    marks.push(box);
    if (widest === null || x1 - x0 > widest.x1 - widest.x0) widest = { x0, x1, y };
    const numberAt = { y: y - INSET * rowScale, baseline: 'bottom' } as const;
    const first = String(lo), last = String(hi);
    const firstWidth = numbers.measure(first, numbers.font).width, lastWidth = numbers.measure(last, numbers.font).width;
    const room = x1 - x0;
    if (hi !== lo && firstWidth + lastWidth + 3 * INSET <= room) {
      marks.push(textMark({ ...font, ...numberAt, key: `bit:${i}:${row}:start`, text: first, x: x0 + INSET, anchor: 'start' }));
      marks.push(textMark({ ...font, ...numberAt, key: `bit:${i}:${row}:end`, text: last, x: x1 - INSET, anchor: 'end' }));
    } else if (firstWidth <= room) {
      marks.push(textMark({ ...font, ...numberAt, key: `bit:${i}:${row}:start`, text: first, x: (x0 + x1) / 2 }));
    }
  }
  const label = widest && fittedLabel(field.label, widest.x1 - widest.x0 - 2 * INSET, boxHeight, rowScale, theme, measure);
  if (widest !== null && label) {
    marks.push(textMark({
      ...label, color: theme.text, key: `field:label:${i}`, text: field.label, x: (widest.x0 + widest.x1) / 2, y: widest.y + boxHeight / 2,
      datum: { edit: 'label', field: i },
    }));
  }
  return marks;
}

/** Lays out a packet in a box of `size`: its title, then its fields along rows of bits, each a box per row it covers
 *  with its label in the widest, set smaller where it would not fit there, and the bit numbers at each piece's ends
 *  above it. */
export function compilePacket(
  data: PacketData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; layout: PacketLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const layout = packetLayout(data, size, top, theme, measure);
  data.fields.forEach((field, i) => appendMarks(marks, fieldMarks(field, i, layout, theme, measure)));
  return { marks, layout };
}
