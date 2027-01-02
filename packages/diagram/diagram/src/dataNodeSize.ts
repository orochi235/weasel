/** How big {@link diagramScene} draws a data node's box, before layout places it. */
import { growToFit } from './bodyFit';
import { DEFAULT_BODY_ALIGN, DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, measureBody, growToBody, type BodySpec, type MeasureRowText, type Row } from './body';
import type { DataNode, DiagramSceneOptions } from './dataTypes';
import { DEFAULT_FONT } from './edgeLabel';
import { measureInFace } from './faceMeasure';
import { themeFont } from './theme/resolve';

const MIN_WIDTH = 64;

/** Whether `n` is drawn collapsed: asked to be, and with a header to collapse to. */
export const folded = (n: DataNode): boolean => n.collapsed === true && n.rows?.[0]?.kind === 'header';

/** The rows `n` is built from: its header alone when it is collapsed. */
function rowsOf(n: DataNode): readonly Row[] {
  if (folded(n)) return n.rows!.slice(0, 1);
  return n.rows ?? (n.lines ?? []).map((text): Row => ({ kind: 'label', text }));
}

/** The body `n` is built as under `opts`. */
export function dataBodyOf(n: DataNode, opts: DiagramSceneOptions): BodySpec {
  return {
    outline: n.outline ?? opts.outline ?? 'rect',
    rows: rowsOf(n),
    padding: n.padding ?? opts.padding ?? DEFAULT_BODY_PADDING,
    gap: n.gap ?? opts.gap ?? DEFAULT_BODY_GAP,
    verticalAlign: n.verticalAlign ?? opts.verticalAlign ?? DEFAULT_BODY_ALIGN,
    ...(n.ports ? { ports: n.ports } : {}),
    ...(n.portLabels ? { portLabels: n.portLabels } : {}),
  };
}

/** `n`'s box at `at`: at least its `width` and `height`, grown to fit `body`. A collapsed node keeps the width
 *  its rows would give it open, so it does not jump on a toggle. */
export function grownDataNode(
  n: DataNode, body: BodySpec, at: { x: number; y: number }, opts: DiagramSceneOptions, measure: MeasureRowText,
): { x: number; y: number; width: number; height: number } {
  const floor = measureBody(body, measure);
  const least = { ...at, width: n.width ?? opts.minWidth ?? MIN_WIDTH, height: folded(n) ? 0 : n.height ?? 0 };
  if (!folded(n)) return growToFit(least, body, measure, floor);
  const width = Math.max(floor.minWidth, measureBody({ ...body, rows: n.rows! }, measure).minWidth);
  return growToBody(least, { minWidth: width, minHeight: floor.minHeight });
}

/** The measure `diagramScene` sizes text with under `opts`: `opts.measure` in its font, or the estimate. */
export function sceneMeasureOf(opts: DiagramSceneOptions): MeasureRowText {
  return measureInFace(opts.font ?? (opts.theme ? themeFont(opts.theme) : DEFAULT_FONT), opts.measure);
}

/**
 * The width and height `diagramScene` draws `n` at under `opts`: its `width` and `height` grown to fit
 * its rows. What a reader that places a node by its center needs, since `at` is the box's top-left.
 */
export function dataNodeSize(n: DataNode, opts: DiagramSceneOptions = {}): { width: number; height: number } {
  const { width, height } = grownDataNode(n, dataBodyOf(n, opts), { x: 0, y: 0 }, opts, sceneMeasureOf(opts));
  return { width, height };
}
