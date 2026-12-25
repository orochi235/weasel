/**
 * Screen-space preview layer for `usePenTool`. Reads the pen's state each
 * frame and renders the in-progress path: finished
 * subpaths (faded), the current subpath (bright + anchor dots + handles),
 * a rubber-band segment from the latest anchor to the cursor, and a
 * close-hint ring on the first anchor when the tool flags it as hot.
 *
 * Runs in screen space so anchor/handle sizes stay constant under zoom.
 * All world-space coords go through `viewWorldToScreen` with the layer's `view`
 * argument.
 */

import { CHROME_COLORS, chromeColorFrom } from '@weasel-js/core';
import { PATH_TOOL_COLORS } from '../chromeColors';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from '@weasel-js/core';
import type { KitSettingsStore } from '@weasel-js/react';
import type { PenScratch, PenDraftAnchor, PenSubpath } from './usePenTool';
import { planeViewIn } from './penTargets';
import { PATH_C, PATH_L, PATH_M, type PolygonPath, anchorsToPath, circlePath, transformPath, viewWorldToScreen } from '@weasel-js/geom';

/** Appearance of the pen tool's in-progress path. */
export interface PenPreviewStyle {
  anchorFill?: string;
  anchorStroke?: string;
  handleStroke?: string;
  rubberBandStroke?: string;
  closeHintFill?: string;
  finishedSubpathStroke?: string;
}

/** Options for `createPenPreviewLayer`. */
export interface CreatePenPreviewLayerOptions {
  /** The pen's state. One object for the pen's life, changed in place, so
   *  the layer reads the same one on every frame. */
  state: PenScratch;
  style?: PenPreviewStyle;
  /** The kit settings whose `targets.pen*RadiusPx` size the dots, read each frame. */
  kitSettings?: () => KitSettingsStore;
}

/** `style`, with each color it leaves out the one `data`, the draw envelope, gives a handle. */
function styleIn(data: unknown, style: PenPreviewStyle | undefined): Required<PenPreviewStyle> {
  const ink = chromeColorFrom(data, CHROME_COLORS.handle);
  return {
    anchorFill: ink,
    anchorStroke: ink,
    handleStroke: ink,
    rubberBandStroke: ink,
    closeHintFill: ink,
    finishedSubpathStroke: chromeColorFrom(data, PATH_TOOL_COLORS.penDone),
    ...style,
  };
}

export const ANCHOR_RADIUS_PX = 4;
export const HANDLE_DOT_RADIUS_PX = 3;
export const CLOSE_HINT_RADIUS_PX = 8;

/** How near the pen's first anchor, in screen px, a click closes the subpath. */
export const PEN_CLOSE_HIT_PX = 8;

/** The radius, in screen px, the pen draws an anchor's dot at under `kit`. */
export const penAnchorRadiusPx = (kit: KitSettingsStore | undefined): number => kit?.get('targets.penAnchorRadiusPx') ?? ANCHOR_RADIUS_PX;

const radiiOf = (kit: KitSettingsStore | undefined) => ({
  anchor: penAnchorRadiusPx(kit),
  handleDot: kit?.get('targets.penHandleDotRadiusPx') ?? HANDLE_DOT_RADIUS_PX,
  closeHint: kit?.get('targets.penCloseHintRadiusPx') ?? CLOSE_HINT_RADIUS_PX,
});

type View = { x: number; y: number; scale: { x: number; y: number } };
type Point = { x: number; y: number };
type Style = Required<PenPreviewStyle>;
type Radii = ReturnType<typeof radiiOf>;

/** A pen subpath as a screen-space `PolygonPath`: the path the pen commits,
 *  corners included, mapped through `view`. A view scaling its axes apart
 *  maps the corners' resolved curves, as the committed path draws. */
function subpathToPath(sp: PenSubpath, view: View): PolygonPath | null {
  if (sp.anchors.length === 0) return null;
  const { x: sx, y: sy } = view.scale;
  return transformPath(anchorsToPath([sp.anchors], [sp.closed]), [sx, 0, 0, sy, -view.x * sx, -view.y * sy], { expandCorners: true }) as PolygonPath;
}

function segmentPath(ax: number, ay: number, bx: number, by: number): PolygonPath {
  return {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L]),
    coords: new Float32Array([ax, ay, bx, by]),
    fillRule: 'nonzero',
  };
}

function strokedPath(path: PolygonPath, color: string): DrawCommand {
  return { kind: 'path', path, stroke: { paint: { kind: 'solid', color }, width: 1 } };
}

function subpathOutline(sp: PenSubpath, view: View, color: string): DrawCommand | null {
  const path = subpathToPath(sp, view);
  return path === null ? null : strokedPath(path, color);
}

/** The segment from the latest anchor to the cursor: a curve through its
 *  out-handle when it has one, else a line. */
function rubberBand(last: PenDraftAnchor, cursor: Point, view: View, color: string): DrawCommand {
  const { x: sx, y: sy } = viewWorldToScreen(view, last);
  const { x: cx, y: cy } = viewWorldToScreen(view, cursor);
  if (!last.outHandle) return strokedPath(segmentPath(sx, sy, cx, cy), color);
  const { x: c1x, y: c1y } = viewWorldToScreen(view, last.outHandle);
  return strokedPath({
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_C]),
    coords: new Float32Array([sx, sy, c1x, c1y, cx, cy, cx, cy]),
    fillRule: 'nonzero',
  }, color);
}

/** A handle's line from its anchor at screen (ax, ay), and its dot. */
function handleMarks(ax: number, ay: number, handle: Point, view: View, r: number, color: string): DrawCommand[] {
  const { x: hx, y: hy } = viewWorldToScreen(view, handle);
  return [
    strokedPath(segmentPath(ax, ay, hx, hy), color),
    { kind: 'path', path: circlePath(hx, hy, r), fill: { paint: { kind: 'solid', color } } },
  ];
}

/** A dot on every anchor of the current subpath, and the handles of the
 *  anchor at `active`: the one whose handle is being dragged, else the latest. */
function anchorMarks(anchors: PenDraftAnchor[], active: number, view: View, r: Radii, style: Style): DrawCommand[] {
  const out: DrawCommand[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const { x: ax, y: ay } = viewWorldToScreen(view, a);
    out.push({
      kind: 'path',
      path: circlePath(ax, ay, r.anchor),
      fill: { paint: { kind: 'solid', color: style.anchorFill } },
      stroke: { paint: { kind: 'solid', color: style.anchorStroke }, width: 1 },
    });
    if (i === active) {
      if (a.outHandle) out.push(...handleMarks(ax, ay, a.outHandle, view, r.handleDot, style.handleStroke));
      if (a.inHandle) out.push(...handleMarks(ax, ay, a.inHandle, view, r.handleDot, style.handleStroke));
    }
  }
  return out;
}

function closeHint(first: PenDraftAnchor, view: View, r: number, color: string): DrawCommand {
  const { x: fx, y: fy } = viewWorldToScreen(view, first);
  return {
    kind: 'path',
    path: circlePath(fx, fy, r),
    stroke: { paint: { kind: 'solid', color }, width: 1.5 },
  };
}

/** The draw commands for the pen's state `s`, finished subpaths first. */
function penPreviewCommands(s: PenScratch, view: View, r: Radii, style: Style): DrawCommand[] {
  const out: DrawCommand[] = [];
  for (const sp of s.finishedSubpaths) {
    const cmd = subpathOutline(sp, view, style.finishedSubpathStroke);
    if (cmd) out.push(cmd);
  }
  const cur = s.current;
  if (!cur) return out;
  // A press now would close: outline it closed, through the first anchor's in-handle, as the commit builds it.
  const closeHinted = s.closeHintActive && cur.anchors.length >= 3;
  const outline = subpathOutline(s.closingDrag || closeHinted ? { ...cur, closed: true } : cur, view, style.rubberBandStroke);
  if (outline) out.push(outline);
  if (!closeHinted && cur.anchors.length > 0 && s.cursor && s.draggingHandleAt === null) {
    out.push(rubberBand(cur.anchors[cur.anchors.length - 1], s.cursor, view, style.rubberBandStroke));
  }
  out.push(...anchorMarks(cur.anchors, s.draggingHandleAt ?? cur.anchors.length - 1, view, r, style));
  if (closeHinted) {
    out.push(closeHint(cur.anchors[0], view, r.closeHint, style.closeHintFill));
  }
  return out;
}

/** Render layer that draws the pen tool's path as it is being placed —
 *  committed anchors, the rubber band to the cursor, and the close hint. Draws
 *  nothing when the pen is idle. */
export function createPenPreviewLayer(
  opts: CreatePenPreviewLayerOptions,
): RenderLayer<unknown> {
  return {
    id: 'penPreview',
    label: 'Pen preview',
    space: 'screen',
    // The draft is held in its plane's world, drawn through that plane's view.
    draw: (data, view) => penPreviewCommands(
      opts.state, planeViewIn(view, opts.state.plane), radiiOf(opts.kitSettings?.()), styleIn(data, opts.style),
    ),
  };
}
