import type { WidgetBounds } from '../../widget';
import { GRIP_DOTS_HEIGHT, type WindowShape } from './windowFrame';
import { DEFAULT_WINDOW_METRICS, type WindowMetrics, type WindowZone, windowContentRect, zoneAt } from './zones';
import { roundContentRect, roundInset, roundZoneAt, squareDrag } from './roundZones';

/** What a window's layout is read from, once, as it is made. */
export interface WindowLayoutOptions {
  round: boolean;
  titlebar: boolean;
  passing: boolean;
  metrics?: Partial<WindowMetrics>;
  minWidth?: number;
  minHeight?: number;
}

/** A window's fixed geometry: its frame shape, its smallest size, and where in a given box each zone lies. */
export interface WindowLayout {
  shape: WindowShape;
  minW: number;
  minH: number;
  /** `b` grown to the smallest size, and made square for a round window. */
  clampSize(b: WidgetBounds): WidgetBounds;
  zoneAt(b: WidgetBounds, x: number, y: number): WindowZone | null;
  contentRect(b: WidgetBounds): WidgetBounds;
  /** Holds an unclamped drag to the shape and the smallest size: square for a round window, absent otherwise. */
  fit?: (start: WidgetBounds, next: WidgetBounds, zone: WindowZone) => WidgetBounds;
}

export function windowLayoutFor(o: WindowLayoutOptions): WindowLayout {
  const { round, passing } = o;
  const chrome = !round && o.titlebar;
  const configured: WindowMetrics = { ...DEFAULT_WINDOW_METRICS, ...o.metrics };
  const gripped = !chrome && passing;
  const m = resolvedMetrics(configured, chrome, gripped && !round);
  const { minW, minH } = round ? roundMinima(o, m, passing) : rectMinima(o, m, chrome);
  const shape: WindowShape = { m, chrome, gripped, round, passing };
  if (round) {
    return {
      shape, minW, minH,
      clampSize(b) {
        const side = Math.max(minW, Math.min(b.width, b.height));
        return { x: b.x, y: b.y, width: side, height: side };
      },
      zoneAt: (b, x, y) => roundZoneAt(b, m, passing, x, y),
      contentRect: (b) => roundContentRect(b, m, passing),
      fit: (start, next, zone) => squareDrag(start, next, zone, minW),
    };
  }
  return {
    shape, minW, minH,
    clampSize: (b) => ({ x: b.x, y: b.y, width: Math.max(minW, b.width), height: Math.max(minH, b.height) }),
    zoneAt: (b, x, y) => zoneAt(b, m, x, y, chrome),
    contentRect: (b) => windowContentRect(b, m),
  };
}

/**
 * The metrics a window lays itself out in: the caller's, held to the geometry they must hold. Without a titlebar the
 * top inset is the resize band — or, when the interior passes and so cannot be the move handle, a grip strip whose
 * titlebar zone is that handle, deep enough below the band for its dots. A titlebar keeps a strip below the band.
 */
function resolvedMetrics(c: WindowMetrics, chrome: boolean, gripped: boolean): WindowMetrics {
  if (chrome) return { ...c, titleH: Math.max(c.titleH, c.edge + 1) };
  if (!gripped) return { ...c, titleH: c.edge };
  const grip = Math.max(c.grip, c.edge + GRIP_DOTS_HEIGHT);
  return { ...c, titleH: grip, grip };
}

/** A rect window's smallest size: the caller's, or what its bands take around a positive interior, whichever is
 *  larger; a titlebar also fits its close box across. */
function rectMinima(o: WindowLayoutOptions, m: WindowMetrics, chrome: boolean): { minW: number; minH: number } {
  const across = chrome ? m.edge * 2 + m.closeSize : m.edge * 2 + 1;
  return {
    minW: Math.max(o.minWidth ?? 80, across),
    minH: Math.max(o.minHeight ?? m.titleH + m.edge + 40, m.titleH + m.edge + 1),
  };
}

/** A round window's smallest side, both ways: the larger of the minima asked for (`minWidth` alone when no
 *  `minHeight` is given), and never less than its rim around a positive interior. */
function roundMinima(o: WindowLayoutOptions, m: WindowMetrics, passing: boolean): { minW: number; minH: number } {
  const asked = Math.max(o.minWidth ?? 80, o.minHeight ?? 0);
  const side = Math.max(asked, roundInset(m, passing) * 2 + 1);
  return { minW: side, minH: side };
}
