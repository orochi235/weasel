/**
 * What each selected node gives a Boolean operation: its path, its outline
 * (a text node's glyphs), or the region its ink covers once a stroke is counted.
 */
import type { Affine, Path, Scale2 } from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import type { PathPaint, PaintedPath } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { strokeRegion, strokeRegionOfLocal } from '@weasel-js/core';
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
  // A stroke with no paint draws no line, whatever heads it carries.
  if (!stroke?.paint) return unstroked();
  if (strokes === 'ignore' || (strokes === 'unfilled' && fill !== null)) return { path };
  const opts = scale === undefined ? {} : { scale };
  const ribbon = local ? strokeRegionOfLocal(local, stroke, frame, opts) : strokeRegion(path, stroke, frame, opts);
  if (ribbon.commands.length === 0) return unstroked();
  return { path: fill !== null ? pathUnion(path, ribbon) : ribbon, paint: { fill: fill ?? { paint: stroke.paint } } };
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
  if (strokes === 'ignore') {
    const whole = outline.path();
    return inksAnything(whole) ? { path: whole } : undefined;
  }
  const inks = outline.parts().flatMap((p) => inkOf(p, strokes, adapter.getStrokeFrame?.(id), scale) ?? []);
  if (inks.length === 0) return undefined;
  const paint = inks.find((ink) => ink.paint)?.paint;
  const whole = inks.length === 1 ? inks[0]!.path : pathUnion(...inks.map((ink) => ink.path));
  if (!inksAnything(whole)) return undefined;
  return paint ? { path: whole, paint } : { path: whole };
}

const inksAnything = (path: Path): boolean => path.kind === 'rect' || path.commands.length > 0;
