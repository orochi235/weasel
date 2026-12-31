/**
 * The draw commands path edit paints for the open path, in screen space: its
 * outline, then each anchor's handles and marker.
 */
import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole } from 'core/selection/chromeColors';
import type { DrawCommand } from '@weasel-js/renderer';
import {
  circlePath, drawsBeforeMove, linePath, pathToAnchors, resolveCorners, squarePath, worldCoords, type PenAnchor, type PolygonPath, type View, type Point, viewWorldToScreen,
} from '@weasel-js/geom';
import type { AnchorMarkerShape } from './pathRepresentation';

/** Appearance of the outline and of the anchor and handle markers. */
export interface PathEditingOverlayStyle {
  anchorSizePx?: number;
  handleDotRadiusPx?: number;
  anchorFill?: string;
  anchorStroke?: string;
  handleStroke?: string;
  /** Fill of the control-point circle. */
  handleDotFill?: string;
  /** Fill of a selected anchor square. Defaults to the anchor stroke color. */
  anchorFillSelected?: string;
  /** The open path's outline, drawn over its own fill and stroke so the path
   *  shows however its paint and its markers cover it. */
  outlineStroke?: string;
  outlineWidthPx?: number;
  /** Radius of the dot an unselected anchor shrinks to where anchors sit
   *  closer together on screen than a marker is wide. */
  denseDotRadiusPx?: number;
  /** Stroke of the marquee rubber band. */
  marqueeStroke?: string;
  /** Fill of the marquee rubber band. */
  marqueeFill?: string;
}

/** The path-edit overlay's sizes where a {@link PathEditingOverlayStyle} leaves one out. */
export const PATH_OVERLAY_SIZES = {
  anchorSizePx: 8,
  handleDotRadiusPx: 5,
  outlineWidthPx: 1,
  denseDotRadiusPx: 1.5,
} as const;

/** The path-edit overlay's look: `style`, with each field it leaves out at {@link PATH_OVERLAY_SIZES}'s or in the
 *  color the view drawing gives it. `source` is what the layer's `draw` is handed. */
export function pathOverlayStyleOf(source: unknown, style: PathEditingOverlayStyle = {}): Required<PathEditingOverlayStyle> {
  const color = (role: ChromeColorRole): string => chromeColorFrom(source, role);
  const anchor = color(CHROME_COLORS.anchor);
  const anchorStroke = style.anchorStroke ?? anchor;
  return {
    anchorSizePx: style.anchorSizePx ?? PATH_OVERLAY_SIZES.anchorSizePx,
    handleDotRadiusPx: style.handleDotRadiusPx ?? PATH_OVERLAY_SIZES.handleDotRadiusPx,
    outlineWidthPx: style.outlineWidthPx ?? PATH_OVERLAY_SIZES.outlineWidthPx,
    denseDotRadiusPx: style.denseDotRadiusPx ?? PATH_OVERLAY_SIZES.denseDotRadiusPx,
    anchorFill: style.anchorFill ?? color(CHROME_COLORS.anchorFill),
    handleStroke: style.handleStroke ?? color(CHROME_COLORS.control),
    handleDotFill: style.handleDotFill ?? color(CHROME_COLORS.controlFill),
    outlineStroke: style.outlineStroke ?? anchor,
    marqueeStroke: style.marqueeStroke ?? anchor,
    marqueeFill: style.marqueeFill ?? color(CHROME_COLORS.anchorMarqueeFill),
    anchorStroke,
    anchorFillSelected: style.anchorFillSelected ?? anchorStroke,
  };
}

/** `path`, its corners expanded, with every coordinate carried to screen
 *  through `view`: a radius left on it would stay in world units. */
function onScreen(path: PolygonPath, view: View): PolygonPath {
  const resolved = resolveCorners(path);
  const world = worldCoords(resolved);
  const { origin: _measuredFrom, ...drawn } = resolved;
  const origin = drawsBeforeMove(resolved.commands)
    ? viewWorldToScreen(view, resolved.origin ?? { x: 0, y: 0 })
    : undefined;
  const x = origin ? (resolved.origin?.x ?? 0) : view.x;
  const y = origin ? (resolved.origin?.y ?? 0) : view.y;
  const coords = new Float32Array(world.length);
  for (let i = 0; i < coords.length; i += 2) {
    coords[i] = (world[i] - x) * view.scale.x;
    coords[i + 1] = (world[i + 1] - y) * view.scale.y;
  }
  return { ...drawn, coords, ...(origin ? { origin } : {}) };
}

/** Whether `sub[i]` sits closer to a neighbor along its subpath than `px` on screen. */
function crowded(sub: readonly Point[], closed: boolean, i: number, px: number): boolean {
  const n = sub.length;
  const near = (j: number): boolean => {
    if (!closed && (j < 0 || j >= n)) return false;
    const q = sub[(j + n) % n];
    return q !== sub[i] && Math.hypot(q.x - sub[i].x, q.y - sub[i].y) < px;
  };
  return near(i - 1) || near(i + 1);
}

/** The on-screen neighbors of `sub[i]` along its subpath, null past an open end. */
function neighbors(sub: readonly Point[], closed: boolean, i: number): [Point | null, Point | null] {
  const n = sub.length;
  const prev = i > 0 || closed ? sub[(i - 1 + n) % n] : null;
  const next = i < n - 1 || closed ? sub[(i + 1) % n] : null;
  return [prev, next];
}

/**
 * The open path's outline, handle lines, anchor markers, and control dots.
 * A selected anchor's marker is filled, an
 * unselected one's hollow, or a dot where its neighbors crowd it. The marker
 * is a square, or the shape `markers` gives the anchor's flat index. Flat
 * indices count the way `enumerateAnchors` does, as the selection does.
 */
export function anchorMarkerCommands(
  path: PolygonPath,
  view: View,
  selected: ReadonlySet<number>,
  style: Required<PathEditingOverlayStyle>,
  markers: readonly (AnchorMarkerShape | null)[] | null = null,
): DrawCommand[] {
  const out: DrawCommand[] = [{
    kind: 'path',
    path: onScreen(path, view),
    stroke: { paint: { kind: 'solid', color: style.outlineStroke }, width: style.outlineWidthPx },
  }];
  const { anchors, closed } = pathToAnchors(path);
  const markersInOrder: DrawCommand[] = [];
  const controlDots: DrawCommand[] = [];
  let flat = 0;
  function drawHandle(anchor: Point, handle: Point): void {
    out.push({ kind: 'path', path: linePath(anchor, handle), stroke: { paint: { kind: 'solid', color: style.handleStroke }, width: 1 } });
    controlDots.push({
      kind: 'path',
      path: circlePath(handle.x, handle.y, style.handleDotRadiusPx),
      fill: { paint: { kind: 'solid', color: style.handleDotFill } },
    });
  }

  anchors.forEach((sub: PenAnchor[], s) => {
    const screen = sub.map((a) => viewWorldToScreen(view, a));
    sub.forEach((a, i) => {
      const shape = markers?.[flat] ?? null;
      const isSelected = selected.has(flat++);
      const at = screen[i];
      if (a.inHandle) drawHandle(at, viewWorldToScreen(view, a.inHandle));
      if (a.outHandle) drawHandle(at, viewWorldToScreen(view, a.outHandle));
      if (!isSelected && crowded(screen, closed[s], i, style.anchorSizePx)) {
        markersInOrder.push({
          kind: 'path',
          path: circlePath(at.x, at.y, style.denseDotRadiusPx),
          fill: { paint: { kind: 'solid', color: style.anchorStroke } },
        });
        return;
      }
      markersInOrder.push({
        kind: 'path',
        path: shape ? shape(at, style.anchorSizePx, ...neighbors(screen, closed[s], i)) : squarePath(at.x, at.y, style.anchorSizePx),
        fill: { paint: { kind: 'solid', color: isSelected ? style.anchorFillSelected : style.anchorFill } },
        stroke: { paint: { kind: 'solid', color: style.anchorStroke }, width: 1 },
      });
    });
  });
  return out.concat(markersInOrder, controlDots);
}
