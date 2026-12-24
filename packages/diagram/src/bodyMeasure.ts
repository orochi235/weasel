/**
 * What each row of a body measures to, from the text that is painted in it.
 */
import type { MeasureRowText, Row, RowPort, RowTextStyle } from './body';
import { FALLBACK_LINE, estimatedWidth, measureRowText } from './rowMeasure';
import type { HeaderBand } from './types';

/** The space between a body's rows when it names none. */
export const DEFAULT_BODY_GAP = 4;
/** The space above and below a header row's text, inside its band. */
export const HEADER_PAD = 4;
/** The least room between a header's title and its `aside`. */
export const HEADER_ASIDE_GAP = 8;
/** The height a divider row takes; its rule runs through the middle. */
export const DIVIDER_HEIGHT = 4;

const estimateLine: MeasureRowText = (text, style) => ({
  width: estimatedWidth(text, style),
  height: style.fontSize === undefined ? FALLBACK_LINE : Math.ceil(style.fontSize * 1.2),
});

function measureText(s: string, style: RowTextStyle | undefined, measure: MeasureRowText = estimateLine): ReturnType<MeasureRowText> {
  return measureRowText(s, style ?? {}, measure);
}

const fieldText = (label: string, value: string): string => `${label}: ${value}`;

/** A row's content as one string: empty for a row that carries no text. */
export function rowText(row: Row): string {
  if (row.kind === 'label' || row.kind === 'header') return row.text;
  if (row.kind === 'field') return fieldText(row.label, row.value);
  return '';
}

/** A header's band, and where its text's line box sits in it: centered on the caps when the face's
 *  metrics are known, else on the line box. */
export function headerBand(row: Extract<Row, { kind: 'header' }>, measure: MeasureRowText | undefined): { width: number } & HeaderBand {
  const t = measureText(row.text, row.style, measure);
  const pad = row.pad ?? HEADER_PAD;
  const height = t.height + pad * 2;
  const text = { y: t.capCenter === undefined ? pad : height / 2 - t.capCenter, height: t.height };
  if (row.aside === undefined) return { width: t.width, height, text };
  const aside = measureText(row.aside, row.style, measure).width;
  return { width: t.width + HEADER_ASIDE_GAP + aside, height, text, aside: { width: aside } };
}

/** How many equal slots a `ports` row is cut into, top to bottom: the longer side's count. */
export const portSlots = (row: Extract<Row, { kind: 'ports' }>): number =>
  Math.max(row.left?.length ?? 0, row.right?.length ?? 0, 1);

/** What each row is worth on its own, before padding and gaps. */
export function measureRow(row: Row, measure: MeasureRowText | undefined): { width: number; height: number } {
  const text = (s: string, style?: RowTextStyle) => measureText(s, style, measure);

  switch (row.kind) {
    case 'header': {
      const { width, height } = headerBand(row, measure);
      return { width, height };
    }
    case 'label':
      return text(row.text, row.style);
    case 'field': {
      const { width, height } = text(rowText(row), row.style);
      const room = row.room === undefined ? 0 : text(fieldText(row.label, row.room), row.style).width;
      return { width: Math.max(width, room), height };
    }
    case 'ports': {
      const side = (ports: readonly RowPort[] = []) => {
        const labels = ports.flatMap((p) => (p.label === undefined ? [] : [text(p.label)]));
        return { width: Math.max(0, ...labels.map((l) => l.width)), height: Math.max(FALLBACK_LINE, ...labels.map((l) => l.height)) };
      };
      const left = side(row.left);
      const right = side(row.right);
      return {
        width: left.width + DEFAULT_BODY_GAP * 2 + right.width,
        // Every slot is as tall as the tallest label, since the row is cut into equal ones.
        height: row.height ?? portSlots(row) * Math.max(left.height, right.height),
      };
    }
    case 'slot':
      return { width: row.width ?? 0, height: row.height };
    case 'divider':
      return { width: 0, height: DIVIDER_HEIGHT };
  }
}

/** How big one port label is: measured as a `label` row with no style. */
export const labelSize = (measure: MeasureRowText | undefined) => (text: string) =>
  measureRow({ kind: 'label', text }, measure);
