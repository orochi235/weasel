/** The debug overlay's text panels — the frame stats, the layer list and the viewport readout — laid out together
 *  against the canvas, and the rect path every box is drawn with. */
import type { DrawCommand } from '@weasel-js/renderer';
import { textCommandFromRuns, type TextDrawCommand } from '@weasel-js/renderer';
import { codePointFloor } from '@weasel-js/registry';
import { registerCanvasFont } from '@weasel-js/font';
import type { Dims } from 'core/layers/render';
import type { DebugSnapshot, DebugTheme, FrameStats } from './types';

export function rectPath(x: number, y: number, w: number, h: number): { kind: 'rect'; x: number; y: number; width: number; height: number } {
  return { kind: 'rect', x, y, width: w, height: h };
}

/** The face of every line the overlay sets. */
export const DEBUG_FONT = 'ui-monospace, Menlo, monospace';
const PANEL_FONT_SIZE = 11;
const MONO_CHAR_W = 6.6;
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

function panelWidth(lines: readonly string[]): number {
  let maxLen = 0;
  for (const l of lines) maxLen = Math.max(maxLen, l.length);
  return maxLen * MONO_CHAR_W + PAD_X * 2;
}

function panelHeight(lines: readonly string[]): number {
  return lines.length * LINE_H + PAD_Y * 2;
}

/** How many characters a row of a panel may hold on a canvas `dims` wide, within its margins. */
export function panelChars(dims: Dims): number {
  return Math.max(1, Math.floor((dims.width - MARGIN * 2 - PAD_X * 2) / MONO_CHAR_W));
}

/** `text` cut to `max` characters, its tail an ellipsis. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, codePointFloor(text, Math.max(0, max - 1)))}…`;
}

/** `lines` cut to rows of at most `max` characters: a row too long keeps its start. */
function clipLines(lines: readonly string[], max: number): readonly string[] {
  return lines.every((l) => l.length <= max) ? lines : lines.map((l) => clip(l, max));
}

/** A dark box holding monospace lines, its top-left at `(x, y)`. Width is
 *  estimated from the character count — there is no text measurer here, and a
 *  debug panel does not need one. */
function emitTextPanel(
  out: DrawCommand[],
  lines: readonly string[],
  x: number,
  y: number,
  color: string,
  bg: string,
): void {
  out.push({
    kind: 'path',
    path: rectPath(x, y, panelWidth(lines), lines.length * LINE_H + PAD_Y * 2),
    fill: { paint: { kind: 'solid', color: bg } },
  });
  for (let i = 0; i < lines.length; i++) {
    out.push(debugText(lines[i]!, x + PAD_X, y + PAD_Y + i * LINE_H, color, PANEL_FONT_SIZE));
  }
}

/** What a frame-panel row holds past its label: ` count value unit`. */
const NUMBER_COLUMNS = 1 + 5 + 1 + 7 + 3;

/** Fixed-width number, right-aligned, `decimals` places: `%{width}.{decimals}f`. */
function fixed(v: number, width: number, decimals: number): string {
  return v.toFixed(decimals).replace('-', '\u2212').padStart(width);
}

/** The frame panel's rows: rate, interval, and the last paint's cost, whole and per layer. */
export function framePanelLines(history: readonly number[], frame: FrameStats | null, maxChars = Infinity): string[] {
  const span = history.length >= 2 ? history[history.length - 1] - history[0] : 0;
  const interval = span > 0 ? span / (history.length - 1) : null;
  // Columns: label, draw-call count, value, unit — every row the same width,
  // so decimals line up down the panel.
  const rows: [label: string, count: number | string | null, value: number | null, unit: string][] = [
    ['fps', '', interval ? 1000 / interval : null, '  '],
    ['frame', '', interval, 'ms'],
  ];
  if (frame) {
    rows.push(['paint', frame.partial ? String(frame.drawCalls) + '+' : frame.drawCalls, frame.paintMs, 'ms']);
    const workers = frame.workers ?? [];
    let next = 0;
    for (let i = 0; i <= frame.layers.length; i++) {
      while (workers[next]?.beforeLayer === i) {
        const worker = workers[next++]!;
        rows.push(['worker ' + worker.id, worker.drawCalls, worker.ms, 'ms']);
      }
      const layer = frame.layers[i];
      if (!layer) break;
      rows.push([layer.id, layer.drawCalls, layer.ms, 'ms']);
      for (const member of layer.members ?? []) rows.push(['  ' + member.id, null, member.buildMs, 'ms']);
    }
  }
  let labelW = 0;
  for (const [label] of rows) labelW = Math.max(labelW, label.length);
  // A long layer id gives up its tail before the numbers do: they are what the panel is for.
  labelW = Math.min(labelW, Math.max(5, maxChars - NUMBER_COLUMNS));
  const line = (label: string, count: string, value: string, unit: string) =>
    `${clip(label, labelW).padEnd(labelW)} ${count.padStart(5)} ${value.padStart(7)} ${unit}`;
  const lines = rows.map(([label, count, value, unit]) =>
    line(label, count === null ? '—' : String(count), value === null ? '—' : fixed(value, 7, 2), unit));
  if (frame) lines.splice(2, 0, line('', 'draws', 'cpu', '  '));
  return lines;
}

/** The layer list's rows, one per layer drawn. */
export function layersPanelLines(s: DebugSnapshot): string[] {
  return s.layers.map((l) => `[${l.index}] ${l.id} (${l.space})`);
}

/** The text panels of one overlay frame, each as its rows; an absent one is not shown. */
export interface OverlayPanels {
  frame?: readonly string[];
  layers?: readonly string[];
  viewport?: readonly string[];
}

function rowsThatFit(height: number): number {
  return Math.max(0, Math.floor((height - PAD_Y * 2) / LINE_H));
}

function fitRows(lines: readonly string[], capacity: number, keep = 0): readonly string[] {
  if (capacity < keep || capacity === 0) return [];
  if (lines.length <= capacity) return lines;
  if (capacity === keep) return lines.slice(0, keep);
  const shown = capacity - 1;
  return [...lines.slice(0, shown), `… ${lines.length - shown} more`];
}

/** Fit panel rows within the canvas, reserving the bottom-left for viewport feedback. */
export function emitPanels(out: DrawCommand[], panels: OverlayPanels, dims: Dims, theme: DebugTheme): void {
  const chars = panelChars(dims);
  const bottom = dims.height - MARGIN;
  const viewport = clipLines(panels.viewport ?? [], chars);
  const viewportY = bottom - panelHeight(viewport);
  const hasViewport = viewport.length > 0 && viewportY >= MARGIN;
  const viewportRight = hasViewport ? MARGIN + panelWidth(viewport) : 0;
  const limitAt = (x: number) => x < viewportRight + MARGIN && hasViewport ? viewportY - MARGIN : bottom;
  const frameRows = panels.frame ?? [];
  const layerRows = clipLines(panels.layers ?? [], chars);
  const layersX = Math.max(MARGIN, dims.width - panelWidth(layerRows) - MARGIN);
  const stacked = frameRows.length > 0 && layersX < 2 * MARGIN + panelWidth(frameRows);
  const frameCapacity = rowsThatFit(limitAt(MARGIN) - MARGIN);
  const frameMinimum = Math.min(4, frameRows.length);
  const roomForLayers = stacked && layerRows.length > 0 && frameCapacity > frameMinimum + 1;
  const frame = fitRows(frameRows, frameCapacity - (roomForLayers ? 2 : 0), frameMinimum);
  const layersY = stacked && frame.length ? 2 * MARGIN + panelHeight(frame) : MARGIN;
  const layers = fitRows(layerRows, rowsThatFit(limitAt(layersX) - layersY));
  if (layers.length) emitTextPanel(out, layers, layersX, layersY, theme.layerText, theme.layerTextBg);
  if (frame.length) {
    const framePanel = stacked && !layers.length && layerRows.length && frameCapacity > frameMinimum
      ? [...frame.slice(0, frameCapacity - 1), clip(`… ${layerRows.length} layer rows hidden`, chars)]
      : frame;
    emitTextPanel(out, framePanel, MARGIN, MARGIN, theme.fpsText, theme.fpsTextBg);
  }
  if (hasViewport) emitTextPanel(out, viewport, MARGIN, viewportY, theme.viewport, theme.layerTextBg);
}
