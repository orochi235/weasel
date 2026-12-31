/** The debug overlay's text panels — the frame stats, the layer list and the viewport readout — laid out together
 *  against the canvas, and the rect path every box is drawn with. */
import type { DrawCommand } from '@weasel-js/renderer';
import { textCommandFromRuns, type TextDrawCommand } from '@weasel-js/renderer';
import { getOwn } from '@weasel-js/registry';
import { measureTextBounds } from '@weasel-js/text';
import { isCanvasFont, registerCanvasFont } from '@weasel-js/font';
import type { Dims } from 'core/layers/render';
import type { DebugSnapshot, DebugTheme, FrameStats, RecordedViewport } from './types';

export function rectPath(x: number, y: number, w: number, h: number): { kind: 'rect'; x: number; y: number; width: number; height: number } {
  return { kind: 'rect', x, y, width: w, height: h };
}

/** The face of every line the overlay sets. */
export const DEBUG_FONT = 'ui-monospace, Menlo, monospace';
const PANEL_FONT_SIZE = 11;
const COLUMN_GAP = 5;
const LINE_H = 14;
const PAD_X = 6;
const PAD_Y = 4;
/** Space between a panel and the canvas's edge, and between two panels. */
const MARGIN = 8;

/**
 * Hold {@link DEBUG_FONT} in the canvas font registry, so overlay text draws in an app that registered no fonts.
 * Returns the release. The registry counts holds: the face leaves when the last is released, unless the app holds it
 * too. Whatever shows the overlay holds it while it does; building commands holds nothing.
 */
export function holdDebugFont(): () => void {
  return registerCanvasFont(DEBUG_FONT);
}

/** One line of overlay text, in {@link DEBUG_FONT}, which whatever shows the overlay holds. */
export function debugText(text: string, x: number, y: number, color: string, fontSize: number): TextDrawCommand {
  return textCommandFromRuns(x, y, [{ text, fill: { paint: { kind: 'solid', color } } }], { fontFamily: DEBUG_FONT, fontSize });
}

type Measure = (text: string) => number;
type Cell = { text: string; x: number };
type Row = { cells: readonly Cell[]; width: number };
type FrameRow = Record<'label' | 'count' | 'value' | 'unit', string>;

function textRow(text: string, measure: Measure): Row {
  return { cells: [{ text, x: 0 }], width: measure(text) };
}

function fitLabel(label: string, width: number, measure: Measure): string {
  if (measure(label) <= width) return label;
  if (measure('…') > width) return '';
  const chars = Array.from(label);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (measure(chars.slice(0, mid).join('') + '…') <= width) low = mid;
    else high = mid - 1;
  }
  return chars.slice(0, low).join('') + '…';
}

function panelWidth(rows: readonly Row[]): number {
  return rows.reduce((width, row) => Math.max(width, row.width), 0) + 2 * PAD_X;
}

function panelHeight(rows: number): number {
  return rows * LINE_H + 2 * PAD_Y;
}

function rowsThatFit(height: number): number {
  return Math.max(0, Math.floor((height - 2 * PAD_Y) / LINE_H));
}

function emitTextPanel(
  out: DrawCommand[], rows: readonly Row[], x: number, y: number, color: string, bg: string,
): void {
  if (!rows.length) return;
  out.push({
    kind: 'path',
    path: rectPath(x, y, panelWidth(rows), panelHeight(rows.length)),
    fill: { paint: { kind: 'solid', color: bg } },
  });
  rows.forEach((row, i) => {
    for (const cell of row.cells) {
      if (cell.text) out.push(debugText(cell.text, x + PAD_X + cell.x, y + PAD_Y + i * LINE_H, color, PANEL_FONT_SIZE));
    }
  });
}

const decimal = (value: number | null): string => value === null ? '—' : value.toFixed(2).replace('-', '−');

function frameRows(history: readonly number[], frame: FrameStats | null): FrameRow[] {
  const span = history.length >= 2 ? history[history.length - 1]! - history[0]! : 0;
  const interval = span > 0 ? span / (history.length - 1) : null;
  const rows: FrameRow[] = [
    { label: 'fps', count: '', value: decimal(interval ? 1000 / interval : null), unit: '' },
    { label: 'frame', count: '', value: decimal(interval), unit: 'ms' },
  ];
  if (!frame) return rows;
  rows.push({ label: '', count: 'draws', value: 'cpu', unit: '' });
  rows.push({ label: 'paint', count: String(frame.drawCalls) + (frame.partial ? '+' : ''), value: decimal(frame.paintMs), unit: 'ms' });
  const workers = frame.workers ?? [];
  let next = 0;
  for (let i = 0; i <= frame.layers.length; i++) {
    while (workers[next]?.beforeLayer === i) {
      const worker = workers[next++]!;
      rows.push({ label: 'worker ' + worker.id, count: String(worker.drawCalls ?? '—'), value: decimal(worker.ms), unit: 'ms' });
    }
    const layer = frame.layers[i];
    if (!layer) break;
    rows.push({ label: layer.id, count: String(layer.drawCalls), value: decimal(layer.ms), unit: 'ms' });
    for (const member of layer.members ?? []) rows.push({ label: '  ' + member.id, count: '—', value: decimal(member.buildMs), unit: 'ms' });
  }
  return rows;
}

function frameColumns(rows: readonly FrameRow[], width: number, measure: Measure): Row[] {
  const widest = (key: keyof FrameRow) => rows.reduce((w, row) => Math.max(w, measure(getOwn(row, key) ?? '')), 0);
  const values = widest('value');
  const minimumLabel = Math.min(widest('label'), measure('frame'));
  let counts = widest('count');
  let units = widest('unit');
  const suffix = () => values + (counts ? counts + COLUMN_GAP : 0) + (units ? units + COLUMN_GAP : 0);
  if (minimumLabel + COLUMN_GAP + suffix() > width) counts = 0;
  if (minimumLabel + COLUMN_GAP + suffix() > width) units = 0;
  const labels = Math.max(0, Math.min(widest('label'), width - suffix() - COLUMN_GAP));
  const countX = labels ? labels + COLUMN_GAP : 0;
  const valueX = countX + (counts ? counts + COLUMN_GAP : 0);
  const unitX = valueX + values + COLUMN_GAP;
  return rows.map(({ label, count, value, unit }) => {
    const cells: Cell[] = [
      { text: fitLabel(label, labels, measure), x: 0 },
      { text: counts ? count : '', x: countX + counts - measure(count) },
      { text: value, x: valueX + values - measure(value) },
      { text: units ? unit : '', x: unitX },
    ];
    return { cells, width: cells.reduce((w, cell) => cell.text ? Math.max(w, cell.x + measure(cell.text)) : w, 0) };
  });
}

function layerRows(layers: DebugSnapshot['layers'], width: number, measure: Measure): Row[] {
  return layers.flatMap(({ id, index, space }) => {
    const prefix = `[${index}]`;
    if (measure(prefix) > width) return [];
    const label = fitLabel(id, width, (text) => measure(`${prefix} ${text}`));
    const short = label ? `${prefix} ${label}` : prefix;
    const full = `${prefix} ${id} (${space})`;
    return [textRow(measure(full) <= width ? full : short, measure)];
  });
}

function signed(value: number): string {
  const v = Math.abs(value) < 0.05 ? 0 : value;
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
}

function viewportForms({ kind, from, to }: RecordedViewport): string[][] {
  if (kind === 'pan') {
    const x = signed((from.x - to.x) * to.scale.x);
    const y = signed((from.y - to.y) * to.scale.y);
    return [[`pan Δ ${x} ${y} px`], [`pan x ${x} px`, `pan y ${y} px`], [`x ${x}`, `y ${y}`]];
  }
  const axis = (label: string, a: number, b: number) => ({
    label, factor: `×${(b / a).toFixed(3)}`, from: a.toFixed(3), to: b.toFixed(3),
  });
  const uniform = from.scale.x === from.scale.y && to.scale.x === to.scale.y;
  const axes = uniform ? [axis('', from.scale.x, to.scale.x)]
    : [axis('x ', from.scale.x, to.scale.x), axis('y ', from.scale.y, to.scale.y)];
  const full = axes.map((a) => `${a.label}${a.factor}  ${a.from} → ${a.to}`);
  return [
    [`zoom  ${full.join('   ')}`],
    full.map((row) => `zoom  ${row}`),
    axes.flatMap((a) => [`zoom ${a.label}${a.factor}`, `${a.label}${a.from} → ${a.to}`]),
    axes.flatMap((a) => [`${a.label}${a.factor}`, `${a.label}${a.from}`, `→ ${a.to}`]),
  ];
}

export interface OverlayPanels {
  frame?: { history: readonly number[]; stats: FrameStats | null };
  layers?: DebugSnapshot['layers'];
  viewport?: RecordedViewport;
}

function overflow(frame: number, layers: number, width: number, measure: Measure): Row | undefined {
  if (!frame && !layers) return undefined;
  const full = frame && layers ? `… ${frame} frame rows, ${layers} layer rows hidden`
    : layers ? `… ${layers} layer rows hidden` : `… ${frame} more`;
  const short = frame && layers ? `… ${frame}F ${layers}L` : `… ${frame || layers} more`;
  const compact = frame && layers ? `+${frame}/${layers}` : `+${frame || layers}`;
  const text = [full, short, compact].find((form) => measure(form) <= width);
  return text === undefined ? undefined : textRow(text, measure);
}

function fitLayerRows(rows: readonly Row[], count: number, capacity: number, width: number, measure: Measure): Row[] {
  const shown = rows.slice(0, capacity);
  if (shown.length === count || !capacity || (capacity === 1 && shown.length === 1)) return shown;
  const kept = Math.min(shown.length, capacity - 1);
  const notice = overflow(0, count - kept, width, measure);
  return notice ? [...shown.slice(0, kept), notice] : shown;
}

function fitFrameRows(source: readonly FrameRow[], capacity: number, hiddenLayers: number, width: number, measure: Measure): Row[] {
  const primary = source.slice(0, 2).filter((row) => measure(row.value) <= width).slice(0, capacity);
  const stats = source.slice(2).filter((row) => measure(row.value) <= width);
  const paired = stats.length >= 2 && stats[0] === source[2] && stats[1] === source[3];
  const free = capacity - primary.length;
  const total = source.length + hiddenLayers;
  let additional = paired && free >= 2 ? stats.slice(0, free) : [];
  if (primary.length + additional.length < total && additional.length === free && free > 0) {
    if (additional.length > 2) additional.pop();
    else if (additional.length === 2 && hiddenLayers) additional = [];
  }
  const rows = frameColumns([...primary, ...additional], width, measure);
  const notice = overflow(source.length - rows.length, hiddenLayers, width, measure);
  if (notice && rows.length < capacity) rows.push(notice);
  return rows;
}

function layoutPanels(out: DrawCommand[], panels: OverlayPanels, dims: Dims, theme: DebugTheme, measure: Measure): void {
  const width = dims.width - 2 * (MARGIN + PAD_X);
  const bottom = dims.height - MARGIN;
  const totalHeight = bottom - MARGIN;
  if (width <= 0 || rowsThatFit(totalHeight) === 0) return;
  const viewportText = panels.viewport && viewportForms(panels.viewport)
    .find((rows) => rows.length <= rowsThatFit(totalHeight) && rows.every((row) => measure(row) <= width));
  const viewport = (viewportText || []).map((text) => textRow(text, measure));
  const viewportY = bottom - panelHeight(viewport.length);
  const viewportRight = viewport.length ? MARGIN + panelWidth(viewport) : 0;
  const limitAt = (x: number) => viewport.length && x < viewportRight + MARGIN ? viewportY - MARGIN : bottom;

  const frameSource = panels.frame ? frameRows(panels.frame.history, panels.frame.stats) : [];
  const capacity = rowsThatFit(limitAt(MARGIN) - MARGIN);
  let frame = fitFrameRows(frameSource, capacity, 0, width, measure);
  const layerSource = panels.layers ?? [];
  const layers = layerRows(layerSource, width, measure);
  const right = dims.width - MARGIN;
  const layersAt = (y: number) => {
    const unrestricted = fitLayerRows(layers, layerSource.length, rowsThatFit(bottom - y), width, measure);
    const limit = limitAt(right - panelWidth(unrestricted));
    return limit === bottom ? unrestricted
      : fitLayerRows(layers, layerSource.length, rowsThatFit(limit - y), width, measure);
  };
  const topLayers = layersAt(MARGIN);
  const stacked = frame.length > 0 && topLayers.length > 0
    && right - panelWidth(topLayers) < 2 * MARGIN + panelWidth(frame);
  if (stacked) {
    const reserve = rowsThatFit(limitAt(right - panelWidth(topLayers)) - 2 * MARGIN - panelHeight(1));
    if (reserve > 0) frame = fitFrameRows(frameSource, Math.min(capacity, reserve), 0, width, measure);
  }
  const layerY = stacked && frame.length ? 2 * MARGIN + panelHeight(frame.length) : MARGIN;
  const visibleLayers = stacked ? layersAt(layerY) : topLayers;
  if (stacked && !visibleLayers.length) frame = fitFrameRows(frameSource, capacity, layerSource.length, width, measure);

  emitTextPanel(out, visibleLayers, right - panelWidth(visibleLayers), layerY, theme.layerText, theme.layerTextBg);
  emitTextPanel(out, frame, MARGIN, MARGIN, theme.fpsText, theme.fpsTextBg);
  emitTextPanel(out, viewport, MARGIN, viewportY, theme.viewport, theme.layerTextBg);
}

/** Measure and fit each panel before positioning its text or background. */
export function emitPanels(out: DrawCommand[], panels: OverlayPanels, dims: Dims, theme: DebugTheme): void {
  if (!panels.frame && !panels.layers?.length && !panels.viewport) return;
  const release = isCanvasFont(DEBUG_FONT) ? undefined : holdDebugFont();
  const style = { fontFamily: DEBUG_FONT, fontSize: PANEL_FONT_SIZE };
  const widths = new Map<string, number>([['', 0]]);
  const measure = (text: string): number => {
    const cached = widths.get(text);
    if (cached !== undefined) return cached;
    const width = measureTextBounds(text, style).width || Array.from(text).reduce(
      (total, char) => total + (char.codePointAt(0)! > 0x2ff ? PANEL_FONT_SIZE : 6.6), 0,
    );
    widths.set(text, width);
    return width;
  };
  try {
    layoutPanels(out, panels, dims, theme, measure);
  } finally {
    release?.();
  }
}
