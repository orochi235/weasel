/**
 * The fillet widgets path edit shows on the open path: one inside each corner
 * anchor, at the middle of its cut, pushed a fixed distance further in on
 * screen so that it clears the anchor square at a zero radius. The overlay
 * paints it and the hit-test presses it, as `fillet:N`, from this one
 * placement, and both leave out widgets crowded together on screen or lying
 * wholly under the path's anchors and handles, which a press reaches first.
 */
import {
  cornerCuts, cornerFrames, cornerShapeK, cornerShapePieces, PathBuilder, standoff, viewWorldToScreen,
  type CornerFrame, type Point, type PolygonPath, type Scale2, type View,
} from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { CHROME_COLORS, enumerateAnchors, type PathEditExtension } from '@weasel-js/core';
import { DEFAULT_FILLET_SHAPE } from './editFillet';
import { pressableSquares } from './hitSquares';

/** Chrome-caps id the fillet widgets are drawn and hit-tested under. On by
 *  default. */
export const PATH_FILLETS_CHROME_ID = 'path-edit.fillets';

/** Screen distance from the middle of a corner's cut to its widget. */
export const FILLET_WIDGET_STANDOFF_PX = 14;

/** Below this half-angle short of straight, an anchor is too flat to offer a
 *  widget; a freehand stroke would otherwise wear one at every vertex. */
const MIN_WIDGET_TURN = 0.05;

/** Half the side of a widget's glyph, in screen pixels. */
const GLYPH_HALF_PX = 4.5;

/** Width of a widget's outline, in screen pixels. */
const GLYPH_STROKE_PX = 1;

/** Hit radius of a widget, in screen px: out to the mitered tips of its outline, so every part of it drawn presses
 *  it. */
const WIDGET_HIT_RADIUS_PX = (GLYPH_HALF_PX + GLYPH_STROKE_PX / 2) * Math.SQRT2;

/** The corner anchors of `path` that show a widget. */
export function filletWidgetFrames(path: PolygonPath): CornerFrame[] {
  return cornerFrames(path).filter((f) => f.halfAngle < Math.PI / 2 - MIN_WIDGET_TURN);
}

/** A corner's widget: its frame, and the middle of its cut in world coords, the anchor itself while the corner
 *  has no radius. */
export interface FilletWidget {
  frame: CornerFrame;
  middle: Point;
}

/** The widget of every corner anchor of `path` that shows one. Under a view of `scale`, the widgets that land
 *  within two hit radii of another along both screen axes, where their square hit areas overlap, are left out, every
 *  one of a crowded group alike. With `anchorHitPx`, how far on screen the path's anchors and handles take a press, so
 *  are the widgets wholly under those, which are pressed first; one of them crowds no other. */
export function filletWidgets(path: PolygonPath, scale?: Scale2, anchorHitPx?: number): FilletWidget[] {
  const middles = new Map<number, Point>();
  for (const cut of cornerCuts(path)) {
    middles.set(cut.index, { x: (cut.start.x + cut.end.x) / 2, y: (cut.start.y + cut.end.y) / 2 });
  }
  const all = filletWidgetFrames(path)
    .map((frame) => ({ frame, middle: middles.get(frame.index) ?? { x: frame.x, y: frame.y } }));
  if (!scale) return all;
  const onScreen = (p: Point): Point => ({ x: p.x * scale.x, y: p.y * scale.y });
  const shown = pressableSquares(
    { points: all.map((w) => onScreen(filletWidgetAt(w, scale))), half: WIDGET_HIT_RADIUS_PX },
    anchorHitPx === undefined ? undefined : { points: anchorPoints(path).map(onScreen), half: anchorHitPx },
  );
  return all.filter((_w, i) => shown.has(i));
}

/** Every anchor and control handle of `path`, as path edit offers them to a press. */
function anchorPoints(path: PolygonPath): Point[] {
  return enumerateAnchors(path).flatMap((a) => [a, ...(a.controlIn ? [a.controlIn] : []), ...(a.controlOut ? [a.controlOut] : [])]);
}

/** The widget's position in world coords under a view of `scale`. */
export function filletWidgetAt(widget: FilletWidget, scale: Scale2): Point {
  const at = standoff(widget.middle, widget.frame.bisector, FILLET_WIDGET_STANDOFF_PX, scale);
  return { x: at.x, y: at.y };
}

/** How the widgets are drawn. */
export interface FilletWidgetStyle {
  /** Default: path edit's anchor fill. */
  fill?: string;
  /** Default: path edit's anchor stroke. */
  stroke?: string;
}

/** A square glyph centered at `c` whose corner facing along `toward` is
 *  cut by the superellipse of parameter `k`: the shape the corner has, drawn
 *  small and turned to face it. */
function cornerGlyph(c: Point, toward: Point, k: number): PolygonPath {
  const h = GLYPH_HALF_PX;
  const r2 = Math.SQRT1_2;
  const e1 = { x: (toward.x - toward.y) * r2, y: (toward.x + toward.y) * r2 };
  const e2 = { x: (toward.x + toward.y) * r2, y: (toward.y - toward.x) * r2 };
  const at = (a: number, b: number): Point => ({ x: c.x + a * e1.x + b * e2.x, y: c.y + a * e1.y + b * e2.y });
  const cut = 1.2 * h;
  const outer = at(h, h);
  const b = new PathBuilder().moveTo(at(-h, -h).x, at(-h, -h).y).lineTo(at(h, -h).x, at(h, -h).y);
  const start = at(h, h - cut);
  b.lineTo(start.x, start.y);
  for (const piece of cornerShapePieces(k, { start, end: at(h - cut, h), outer })) {
    if (piece.kind === 'line') b.lineTo(piece.to.x, piece.to.y);
    else b.curveTo(piece.c1.x, piece.c1.y, piece.c2.x, piece.c2.y, piece.to.x, piece.to.y);
  }
  const last = at(-h, h);
  return b.lineTo(last.x, last.y).close().build();
}

/**
 * The widget of every corner anchor of `path`, in screen space: a small
 * square whose corner toward the anchor is cut in the corner's shape. A
 * corner with no spec draws as {@link DEFAULT_FILLET_SHAPE}, the shape an
 * untuned drag gives it. With `anchorHitPx`, the screen-px reach of the path's
 * anchors and handles, a widget wholly under them is left out.
 */
export function filletWidgetCommands(
  path: PolygonPath, view: View, style: FilletWidgetStyle = {}, anchorHitPx?: number,
): DrawCommand[] {
  const out: DrawCommand[] = [];
  const fill = { paint: { kind: 'solid' as const, color: style.fill ?? CHROME_COLORS.anchorFill.fallback } };
  const stroke = { paint: { kind: 'solid' as const, color: style.stroke ?? CHROME_COLORS.anchor.fallback }, width: GLYPH_STROKE_PX };
  for (const widget of filletWidgets(path, view.scale, anchorHitPx)) {
    const { frame } = widget;
    const at = viewWorldToScreen(view, filletWidgetAt(widget, view.scale));
    // The glyph faces the anchor as the screen shows it, which a nonuniform scale turns off the bisector.
    const anchor = viewWorldToScreen(view, { x: frame.x, y: frame.y });
    const bx = anchor.x - at.x, by = anchor.y - at.y;
    const bl = Math.hypot(bx, by) || 1;
    const k = cornerShapeK(frame.spec?.shape ?? DEFAULT_FILLET_SHAPE);
    out.push({ kind: 'path', path: cornerGlyph(at, { x: bx / bl, y: by / bl }, k), fill, stroke });
  }
  return out;
}

/** The fillet widgets as a path-edit extension: drawn, and pressed as
 *  `fillet:N`, while chrome-caps shows {@link PATH_FILLETS_CHROME_ID}. */
export function createFilletWidgetsExtension(style: FilletWidgetStyle = {}): PathEditExtension {
  return {
    id: 'fillet',
    marks: (ctx) => (ctx.isVisible(PATH_FILLETS_CHROME_ID)
      ? filletWidgetCommands(ctx.path, ctx.view, { fill: ctx.color(CHROME_COLORS.anchorFill), stroke: ctx.color(CHROME_COLORS.anchor), ...style }, ctx.anchorHitPx)
      : []),
    parts: (target) => filletWidgets(target.path, target.scale, target.anchorHitPx).map(({ frame, middle }) => ({
      ...middle,
      hitKind: `fillet:${frame.index}`,
      chromeId: PATH_FILLETS_CHROME_ID,
      hitRadiusPx: WIDGET_HIT_RADIUS_PX,
      standoff: { px: FILLET_WIDGET_STANDOFF_PX, normal: frame.bisector },
    })),
  };
}
