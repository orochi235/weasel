import type { WidgetBounds } from '../../widget';
import { rectContainsPointHalfOpen } from '@weasel-js/geom';

/** What part of a window a point falls in — which decides what a drag
 *  starting there does and which cursor to show. */
export type WindowZone =
  | 'title' | 'close' | 'content'
  | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/** The window frame's fixed dimensions. Override per window to make the grab
 *  zones larger, or the chrome smaller. */
export interface WindowMetrics {
  /** Titlebar height in CSS px. */
  titleH: number;
  /** Grab-zone thickness on each side, and the frame inset, in CSS px. */
  edge: number;
  /** Side length of the square close box. */
  closeSize: number;
  /** Height in CSS px of the grip strip a bare window with a passing interior
   *  moves by, top resize band included. */
  grip: number;
}

/** Frame dimensions a window uses unless its options override them. */
export const DEFAULT_WINDOW_METRICS: WindowMetrics = { titleH: 24, edge: 6, closeSize: 14, grip: 14 };

/**
 * The eight resize zones a drag can start in, plus title/close/content. The close box comes first, so the box as drawn
 * always closes even where it reaches into the north band; then corners, edges, titlebar and interior. `closes` is
 * false for a window with no titlebar, which has no close box.
 */
export function zoneAt(
  b: WidgetBounds,
  m: WindowMetrics,
  x: number,
  y: number,
  closes = true,
): WindowZone | null {
  if (!rectContainsPointHalfOpen(b, x, y)) return null;
  // Only the part of the box inside the titlebar.
  if (closes && y < b.y + m.titleH && rectContainsPointHalfOpen(closeBoxOf(b, m), x, y)) return 'close';

  const west  = x < b.x + m.edge;
  const east  = x >= b.x + b.width - m.edge;
  const north = y < b.y + m.edge;
  const south = y >= b.y + b.height - m.edge;

  if (north && west) return 'nw';
  if (north && east) return 'ne';
  if (south && west) return 'sw';
  if (south && east) return 'se';
  if (north) return 'n';
  if (south) return 's';
  if (west) return 'w';
  if (east) return 'e';

  if (y < b.y + m.titleH) return 'title';
  return 'content';
}

/** The close box of a window at `b`: square, centered in the titlebar, one edge in from the right. */
export function closeBoxOf(b: WidgetBounds, m: WindowMetrics): WidgetBounds {
  return {
    x: b.x + b.width - m.edge - m.closeSize,
    y: b.y + (m.titleH - m.closeSize) / 2,
    width: m.closeSize,
    height: m.closeSize,
  };
}

/** Interior rect: below the titlebar, inside the frame on the other three sides. */
export function windowContentRect(b: WidgetBounds, m: WindowMetrics): WidgetBounds {
  return {
    x: b.x + m.edge,
    y: b.y + m.titleH,
    width: b.width - m.edge * 2,
    height: b.height - m.titleH - m.edge,
  };
}

/**
 * Bounds after dragging `zone` by `(dx, dy)` from `start`. West/north
 * clamping holds the opposite edge; clamping the extent alone would walk the
 * window sideways once it bottoms out.
 */
export function applyWindowDrag(
  start: WidgetBounds,
  zone: WindowZone,
  dx: number,
  dy: number,
  minW: number,
  minH: number,
): WidgetBounds {
  if (zone === 'title') return { ...start, x: start.x + dx, y: start.y + dy };
  if (zone === 'content' || zone === 'close') return { ...start };

  let { x, y, width: w, height: h } = start;
  const right = start.x + start.width;
  const bottom = start.y + start.height;

  if (zone === 'w' || zone === 'nw' || zone === 'sw') {
    w = Math.max(minW, start.width - dx);
    x = right - w;
  } else if (zone === 'e' || zone === 'ne' || zone === 'se') {
    w = Math.max(minW, start.width + dx);
  }

  if (zone === 'n' || zone === 'nw' || zone === 'ne') {
    h = Math.max(minH, start.height - dy);
    y = bottom - h;
  } else if (zone === 's' || zone === 'sw' || zone === 'se') {
    h = Math.max(minH, start.height + dy);
  }

  return { x, y, width: w, height: h };
}

/** CSS cursor for a zone, for the host to apply on hover. */
export function cursorForZone(zone: WindowZone): string {
  switch (zone) {
    case 'n': case 's': return 'ns-resize';
    case 'e': case 'w': return 'ew-resize';
    case 'ne': case 'sw': return 'nesw-resize';
    case 'nw': case 'se': return 'nwse-resize';
    case 'title': return 'move';
    default: return 'default';
  }
}
