import type { DrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import type { Dims, RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import { viewToTransform } from 'core/viewport/view';
import { worldToScreen } from 'core/viewport/viewTransform';
import { rotatePoint } from 'core/geometry/rotatedRect';
import { PATH_L, PATH_M, PATH_Z, transformPath, type PolygonPath } from '@weasel-js/geom';
import type {
  DebugFlags,
  DebugSnapshot,
  DebugStroke,
  DebugStrokes,
  DebugTheme,
  RecordedViewport,
} from './types';
import { DEFAULT_DEBUG_STROKES, DEFAULT_DEBUG_THEME, withDebugDefaults } from './defaultTheme';
import { stampPaint } from './frameStats';
import { debugText, emitPanels, holdDebugFont, framePanelLines, layersPanelLines, panelChars, rectPath, type OverlayPanels } from './overlayPanels';

/** What `createDebugOverlayLayer` paints from: a sink to snapshot and the features to draw. */
export interface CreateDebugOverlayLayerOptions {
  sink: { snapshot(): DebugSnapshot };
  config: DebugFlags;
}

export const DEBUG_OVERLAY_ID = 'debug-overlay';

/**
 * Screen-space `RenderLayer` that paints the sink's snapshot. Appended at
 * the top of the Canvas's layer stack when `debug` is enabled. World-space
 * coords in the snapshot are projected through `view` here, since the
 * layer itself runs at identity transform.
 *
 * The frame panel's rate comes from the snapshot's `paints`, the paints its
 * sink saw open. A snapshot without them has the layer count its own draws.
 * While a stack is subscribed to it, the layer holds the overlay's face in the
 * canvas font registry.
 */
export function createDebugOverlayLayer({
  sink,
  config,
}: CreateDebugOverlayLayerOptions): RenderLayer<unknown> {
  // Stamps of this layer's own draws, for a snapshot that counts no paints; kept for the life of the layer.
  const fpsHistory: number[] = [];
  return {
    id: DEBUG_OVERLAY_ID,
    label: 'Debug overlay',
    space: 'screen',
    alwaysOn: true,
    // Mounted is subscribed: the overlay's face is held for as long as a stack shows the layer. It never notifies.
    subscribe: () => holdDebugFont(),
    draw: (_data, view, dims) => {
      const snapshot = sink.snapshot();
      if (snapshot.paints) return buildDebugOverlayCommands(snapshot, config, view, dims, snapshot.paints);
      if (config.fps) stampPaint(fpsHistory, typeof performance !== 'undefined' ? performance.now() : Date.now());
      else fpsHistory.length = 0;
      return buildDebugOverlayCommands(snapshot, config, view, dims, fpsHistory);
    },
  };
}

/**
 * The debug overlay's draw commands for one snapshot, in screen space (CSS
 * pixels of a `dims`-sized canvas looking through `view`). What the overlay
 * layer paints each frame, and what `renderDebugSnapshot` rasterizes.
 *
 * `frameTimes` are `performance.now()` stamps of recent paints, oldest first;
 * the frame panel derives its rate from them and shows none without two.
 */
export function buildDebugOverlayCommands(
  snapshot: DebugSnapshot,
  config: DebugFlags,
  view: View,
  dims: Dims,
  frameTimes: readonly number[] = [],
): DrawCommand[] {
  const theme: DebugTheme = withDebugDefaults(DEFAULT_DEBUG_THEME, config.theme);
  const strokes: DebugStrokes = withDebugDefaults(DEFAULT_DEBUG_STROKES, config.strokes);
  const s = snapshot;
  const t = viewToTransform(view);
  const out: DrawCommand[] = [];

  const panels: OverlayPanels = {};
  if (config.viewport && s.viewport) panels.viewport = emitViewport(out, s.viewport, view, dims, theme, strokes);
  if (config.hitboxes) emitHitboxes(out, s, view, t, theme, strokes);
  if (config.bounds) emitBounds(out, s, view, t, theme, strokes);
  if (config.highlight?.length) emitHighlight(out, s, new Set(config.highlight), view, t, theme, strokes);
  if (config.handles) emitHandles(out, s, t, theme, strokes);
  if (config.origins) emitOrigins(out, s, t, theme);
  if (config.snap) emitSnap(out, s, t, theme, strokes);
  if (config.ids) emitIds(out, s, t, theme);
  if (config.layers) panels.layers = layersPanelLines(s);
  if (config.fps) panels.frame = framePanelLines(frameTimes, s.frame, panelChars(dims));
  emitPanels(out, panels, dims, theme);
  return out;
}

// --- emitters (screen-space) ---

function approxCircleScreen(cx: number, cy: number, r: number, segments = 24): PolygonPath {
  return approxEllipseScreen(cx, cy, r, r, segments);
}

function approxEllipseScreen(cx: number, cy: number, rx: number, ry: number, segments = 24): PolygonPath {
  // Commands: M + (segments-1) L + Z. Coords: (segments) × 2 — pairs for
  // the moveTo and the (segments-1) lineTos. PATH_Z consumes no coords.
  const cmds = new Uint8Array(segments + 1);
  const coords = new Float32Array(segments * 2);
  cmds[0] = PATH_M;
  coords[0] = cx + rx;
  coords[1] = cy;
  for (let i = 1; i < segments; i++) {
    cmds[i] = PATH_L;
    const theta = (i / segments) * Math.PI * 2;
    coords[i * 2] = cx + rx * Math.cos(theta);
    coords[i * 2 + 1] = cy + ry * Math.sin(theta);
  }
  cmds[segments] = PATH_Z;
  return { kind: 'polygon', commands: cmds, coords, fillRule: 'nonzero' };
}

/** A world rect turned `rotation` about its center, as the screen quad it
 *  lands on. */
function rotatedRectScreen(
  r: { x: number; y: number; width: number; height: number; rotation: number },
  t: ReturnType<typeof viewToTransform>,
): PolygonPath {
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  const coords = new Float32Array(8);
  const corners = [[r.x, r.y], [r.x + r.width, r.y], [r.x + r.width, r.y + r.height], [r.x, r.y + r.height]];
  corners.forEach(([x, y], i) => {
    const w = rotatePoint(x, y, cx, cy, r.rotation);
    const [sx, sy] = worldToScreen(w.x, w.y, t);
    coords[i * 2] = sx;
    coords[i * 2 + 1] = sy;
  });
  return {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
    coords,
    fillRule: 'nonzero',
  };
}

function strokeOf(s: DebugStroke, color: string) {
  return {
    paint: { kind: 'solid' as const, color },
    width: s.width,
    ...(s.dash && s.dash.length > 0 ? { dash: [...s.dash] } : {}),
  };
}

function emitHitboxes(
  out: DrawCommand[],
  s: DebugSnapshot,
  view: View,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
  strokes: DebugStrokes,
): void {
  const fill = { kind: 'solid' as const, color: theme.hitboxFill };
  const stroke = strokeOf(strokes.hitbox, theme.hitboxStroke);
  for (const h of s.hitboxes) {
    if (h.shape.kind === 'rect' && h.shape.rotation) {
      const path = rotatedRectScreen({ ...h.shape, rotation: h.shape.rotation }, t);
      out.push({ kind: 'path', path, fill: { paint: fill }, stroke });
    } else if (h.shape.kind === 'rect') {
      const [sx, sy] = worldToScreen(h.shape.x, h.shape.y, t);
      const sw = h.shape.width * view.scale.x;
      const sh = h.shape.height * view.scale.y;
      out.push({ kind: 'path', path: rectPath(sx, sy, sw, sh), fill: { paint: fill }, stroke });
    } else if (h.shape.kind === 'circle') {
      const [cx, cy] = worldToScreen(h.shape.cx, h.shape.cy, t);
      const rx = h.shape.r * Math.abs(view.scale.x);
      const ry = h.shape.r * Math.abs(view.scale.y);
      out.push({ kind: 'path', path: approxEllipseScreen(cx, cy, rx, ry), fill: { paint: fill }, stroke });
    } else if (h.shape.kind === 'polygon' && h.shape.points.length > 2) {
      const pts = h.shape.points;
      const coords = new Float32Array(pts.length * 2);
      pts.forEach((p, i) => {
        const [sx, sy] = worldToScreen(p.x, p.y, t);
        coords[i * 2] = sx;
        coords[i * 2 + 1] = sy;
      });
      const commands = new Uint8Array(pts.length + 1).fill(PATH_L);
      commands[0] = PATH_M;
      commands[pts.length] = PATH_Z;
      out.push({ kind: 'path', path: { kind: 'polygon', commands, coords, fillRule: 'nonzero' }, fill: { paint: fill }, stroke });
    } else if (h.shape.kind === 'path') {
      const path = transformPath(h.shape.path, [t.zoom.x, 0, 0, t.zoom.y, t.panX, t.panY], { expandCorners: true });
      out.push({ kind: 'path', path, fill: { paint: fill }, stroke });
    }
  }
}

function emitBounds(
  out: DrawCommand[],
  s: DebugSnapshot,
  view: View,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
  strokes: DebugStrokes,
): void {
  const stroke = strokeOf(strokes.bounds, theme.bounds);
  for (const b of s.bounds) {
    const [sx, sy] = worldToScreen(b.bounds.x, b.bounds.y, t);
    const sw = b.bounds.width * view.scale.x;
    const sh = b.bounds.height * view.scale.y;
    out.push({ kind: 'path', path: rectPath(sx, sy, sw, sh), stroke });
  }
}

function emitHighlight(
  out: DrawCommand[],
  s: DebugSnapshot,
  ids: ReadonlySet<string>,
  view: View,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
  strokes: DebugStrokes,
): void {
  const stroke = strokeOf(strokes.highlight, theme.highlight);
  for (const b of s.bounds) {
    if (!ids.has(b.id)) continue;
    const [sx, sy] = worldToScreen(b.bounds.x, b.bounds.y, t);
    out.push({ kind: 'path', path: rectPath(sx, sy, b.bounds.width * view.scale.x, b.bounds.height * view.scale.y), stroke });
  }
}

function emitHandles(
  out: DrawCommand[],
  s: DebugSnapshot,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
  strokes: DebugStrokes,
): void {
  const stroke = strokeOf(strokes.handle, theme.handle);
  for (const h of s.handles) {
    const [cx, cy] = worldToScreen(h.position.x, h.position.y, t);
    const horiz: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L]),
      coords: new Float32Array([cx - 4, cy, cx + 4, cy]),
      fillRule: 'nonzero',
    };
    const vert: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L]),
      coords: new Float32Array([cx, cy - 4, cx, cy + 4]),
      fillRule: 'nonzero',
    };
    out.push({ kind: 'path', path: horiz, stroke });
    out.push({ kind: 'path', path: vert, stroke });
  }
}

function emitOrigins(
  out: DrawCommand[],
  s: DebugSnapshot,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
): void {
  const fill = { kind: 'solid' as const, color: theme.origin };
  for (const o of s.origins) {
    const [cx, cy] = worldToScreen(o.point.x, o.point.y, t);
    out.push({ kind: 'path', path: approxCircleScreen(cx, cy, 3), fill: { paint: fill } });
  }
}

function emitSnap(
  out: DrawCommand[],
  s: DebugSnapshot,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
  strokes: DebugStrokes,
): void {
  const color = theme.snap;
  for (const c of s.snap) {
    const [cx, cy] = worldToScreen(c.point.x, c.point.y, t);
    const cmd: PathDrawCommand = {
      kind: 'path',
      path: approxCircleScreen(cx, cy, 4),
      ...(c.accepted
        ? { fill: { paint: { kind: 'solid' as const, color } } }
        : { stroke: strokeOf(strokes.snap, color) }),
    };
    out.push(cmd);
  }
}

function emitIds(
  out: DrawCommand[],
  s: DebugSnapshot,
  t: ReturnType<typeof viewToTransform>,
  theme: DebugTheme,
): void {
  // Pulls from the bounds stream — every consumer that records bounds
  // (selection overlay's handle math, the kit's per-node debug shim) gets
  // an id label for free.
  for (const b of s.bounds) {
    const [x0, y0] = worldToScreen(b.bounds.x, b.bounds.y, t);
    const [x1, y1] = worldToScreen(b.bounds.x + b.bounds.width, b.bounds.y + b.bounds.height, t);
    out.push(debugText(b.id, Math.min(x0, x1) + 2, Math.min(y0, y1) + 1, theme.idText, 10));
  }
}

/** Draw the viewport record's outline and anchor, and answer its readout line for the panel layout. */
function emitViewport(
  out: DrawCommand[],
  rec: RecordedViewport,
  view: View,
  dims: Dims,
  theme: DebugTheme,
  strokes: DebugStrokes,
): string[] {
  const t = viewToTransform(view);
  const stroke = strokeOf(strokes.viewport, theme.viewport);
  // Where the viewport the gesture started from sits in the current camera.
  // Sized as the canvas was when the gesture started, not as it is now.
  const { from, to } = rec;
  const { width, height } = rec.size ?? dims;
  const [fx, fy] = worldToScreen(from.x, from.y, t);
  out.push({
    kind: 'path',
    path: rectPath(fx, fy, (width / from.scale.x) * view.scale.x, (height / from.scale.y) * view.scale.y),
    stroke,
  });
  if (rec.anchor) {
    const [ax0, ay0] = worldToScreen(rec.anchor.x, rec.anchor.y, viewToTransform(from));
    const [ax1, ay1] = worldToScreen(rec.anchor.x, rec.anchor.y, t);
    out.push({ kind: 'path', path: approxCircleScreen(ax0, ay0, 2.5), fill: { paint: { kind: 'solid', color: theme.viewport } } });
    if (Math.hypot(ax1 - ax0, ay1 - ay0) > 0.5) {
      out.push({ kind: 'path', path: segment(ax0, ay0, ax1, ay1), stroke });
    }
    out.push({ kind: 'path', path: approxCircleScreen(ax1, ay1, 6), stroke: strokeOf({ width: strokes.viewport.width }, theme.viewport) });
  }
  const zoom = (a: number, b: number) => `×${(b / a).toFixed(3)}  ${a.toFixed(3)} → ${b.toFixed(3)}`;
  if (rec.kind === 'pan') {
    return [`pan   Δ ${signed((from.x - to.x) * to.scale.x)} ${signed((from.y - to.y) * to.scale.y)} px`];
  }
  const x = zoom(from.scale.x, to.scale.x), y = zoom(from.scale.y, to.scale.y);
  if (from.scale.x === from.scale.y && to.scale.x === to.scale.y) return [`zoom  ${x}`];
  const line = `zoom  x ${x}   y ${y}`;
  return line.length <= panelChars(dims) ? [line] : [`zoom  x ${x}`, `zoom  y ${y}`];
}

function signed(v: number): string {
  const r = Math.abs(v) < 0.05 ? 0 : v;
  return `${r >= 0 ? '+' : '\u2212'}${Math.abs(r).toFixed(1)}`.padStart(8);
}

function segment(x0: number, y0: number, x1: number, y1: number): PolygonPath {
  return {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L]),
    coords: new Float32Array([x0, y0, x1, y1]),
    fillRule: 'nonzero',
  };
}
