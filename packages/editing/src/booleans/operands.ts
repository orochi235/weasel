/**
 * What each selected node gives a Boolean operation: its path, its outline
 * (a text node's glyphs), or the region its ink covers once a stroke is counted.
 */
import { boundsOfPath, invert, transformPath, type Affine, type Path, type Rect, type Scale2 } from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import type { PathPaint, PaintedPath } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { strokePartsOfLocal } from '@weasel-js/core';
import type { BooleansReads } from './booleans';

/**
 * What a stroked operand gives a Boolean operation.
 *
 * - `'ignore'`: its path, as though it had no stroke.
 * - `'unfilled'`: the region its stroke covers when it has no fill, as a line
 *   or an open pencil stroke has none; its path when it is filled.
 * - `'include'`: what it paints — its fill and its stroke together, or the
 *   stroke alone when it has no fill. One that paints nothing, with no fill
 *   and no stroke whose ribbon covers anything, gives nothing.
 *
 * Under `'unfilled'` a stroke that inks nothing makes an operand no stroked
 * one, so it keeps its path even with no fill.
 *
 * Any mode but `'ignore'` needs {@link BooleansReads.getPaint}.
 */
export type BooleanStrokes = 'ignore' | 'unfilled' | 'include';

/** Options for `applyBooleanOp`. */
export interface BooleanOpOptions {
  /** Default `'ignore'`. */
  strokes?: BooleanStrokes;
  /** The view scale a `{ px }` stroke width resolves against: one number, or
   *  the view's own scale per axis. Default 1. */
  scale?: number | Scale2;
}

/** @internal */
export interface BooleanOperand {
  path: Path;
  /** Set when a stroke went into `path`: what a result standing in for this
   *  operand wears, the stroke being part of its shape now. */
  paint?: PathPaint;
  paintBox?: Rect;
  paintMap?: Affine;
  parts?: readonly BooleanPaintPart[];
}

/** An operand's painted region, with its original bounds-relative paint placement. */
export interface BooleanPaintPart extends PaintedPath {
  paintBox?: Rect;
  paintMap?: Affine;
}

function localPath(path: Path, frame: Affine | null | undefined): Path {
  const back = frame && invert(frame);
  return back ? transformPath(path, back, { expandCorners: true }) : path;
}

function paintedParts({ path, paint, parts, paintBox }: BooleanOperand): readonly BooleanPaintPart[] {
  return parts ?? (paint ? [{ path, ...paint, paintBox }] : []);
}

/** What `source` gives under `strokes`, or `undefined` when `'include'` finds it paints nothing. `local` is its path
 *  in `frame`, where the adapter gives it. */
function inkOf(
  source: PaintedPath,
  strokes: BooleanStrokes,
  frame: Affine | null | undefined,
  scale: number | Scale2 | undefined,
  local?: Path,
): BooleanOperand | undefined {
  const { path } = source;
  const fill = resolveFill(source.fill);
  const stroke = resolveStroke(source.stroke);
  const unstroked = (): BooleanOperand | undefined => (strokes === 'include' && fill === null ? undefined : { path });
  if (!stroke || strokes === 'ignore' || (strokes === 'unfilled' && fill !== null)) return unstroked();
  const drawn = local ?? localPath(path, frame);
  const box = boundsOfPath(drawn);
  const strokesAsParts = strokePartsOfLocal(drawn, stroke, frame, { scale });
  if (!strokesAsParts.length) return unstroked();
  const parts: BooleanPaintPart[] = fill ? [{ path, fill, paintBox: box }] : [];
  for (const part of strokesAsParts) {
    if (part.paint === 'line') parts.push({ path: part.path, fill: { paint: stroke.paint }, paintBox: box });
    else parts.push({ path: part.path, fill: { paint: part.paint }, paintBox: part.box, paintMap: part.map });
  }
  const main = parts[0]!;
  return {
    path: parts.length === 1 ? main.path : pathUnion(...parts.map((part) => part.path)),
    paint: { fill: main.fill },
    paintBox: main.paintBox,
    paintMap: main.paintMap,
    ...(parts.length > 1 && { parts }),
  };
}

/**
 * The operand behind `id`, or `undefined` for a node that is not one: a group,
 * an outline that inks nothing, a path that paints nothing under `'include'`,
 * anything the adapter has neither a path nor an outline for. Throws `NodeOutlineError` for an outline that cannot be built.
 */
export function resolveOperand(
  adapter: BooleansReads,
  id: NodeId,
  { strokes = 'ignore', scale }: BooleanOpOptions,
): BooleanOperand | undefined {
  const path = adapter.getWorldPath(id);
  if (path) {
    const paint = strokes === 'ignore' ? undefined : adapter.getPaint?.(id);
    return paint ? inkOf({ path, ...paint }, strokes, adapter.getStrokeFrame?.(id), scale, adapter.getLocalPath?.(id)) : { path };
  }
  const outline = adapter.getOutline?.(id);
  if (!outline) return undefined;
  const frame = adapter.getStrokeFrame?.(id);
  const parts = outline.parts().flatMap((source): readonly BooleanPaintPart[] => {
    const ink = inkOf(source, strokes, frame, scale);
    if (!ink) return [];
    const box = outline.paintBox ?? boundsOfPath(localPath(source.path, frame));
    return ink.paint ? paintedParts(ink).map((part) => part.paintMap ? part : { ...part, paintBox: box })
      : [{ ...source, paintBox: box }];
  });
  if (parts.length === 0) {
    if (strokes !== 'ignore') return undefined;
    const path = outline.path();
    return inksAnything(path) ? { path } : undefined;
  }
  const first = parts[0]!;
  const whole = parts.length === 1 ? first.path : pathUnion(...parts.map(({ path }) => path));
  if (!inksAnything(whole)) return undefined;
  return {
    path: whole,
    paint: { fill: first.fill, ...(first.stroke && { stroke: first.stroke }) },
    paintBox: first.paintBox,
    paintMap: first.paintMap,
    ...(parts.length > 1 && { parts }),
  };
}

const inksAnything = (path: Path): boolean => path.kind === 'rect' || path.commands.length > 0;
