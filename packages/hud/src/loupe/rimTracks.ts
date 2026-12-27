import {
  ellipseShape, lineShape, polygonFromPoints, rectContainsPoint, unionRects, type PolygonPath, type TrackShape,
} from '@weasel-js/geom';
import type { WidgetBounds } from '../widget';

/** Px from a lens's outer edge to the centerline of the controls that ring it. */
export const RIM_GAP = 14;
/** How thick a band of controls is across its track. */
export const BAND = 20;
/** Px from the dock's center a press or a leader reaches. */
export const PIN_DOCK_REACH = BAND / 2 + 2;

/** Px kept between the zoom's end, past which it takes presses half a band further, and the mode switch. */
const ZOOM_CLEAR = BAND / 2 + 1;
/** Px kept between the mode switch and the pin's center. */
const PIN_CLEAR = PIN_DOCK_REACH + 1;
/** Px past a lens's edge its controls draw within. */
const RING_ROOM = RIM_GAP + BAND + 24;
/** Px from the track to the centerline the zoom's stop labels are set along, away from the lens. */
export const LABEL_GAP = BAND / 2 + 9;
/** Px from the track to the far side of those labels. */
const LABEL_REACH = LABEL_GAP + 8;

/** Which control a track carries. */
export type RimPart = 'zoom' | 'mode';

/** Where on a ring of radius `r` the controls lie, as degrees clockwise from 12 o'clock, both tracks counterclockwise:
 *  the zoom from the lower left through 6 o'clock, the mode switch on toward 4 o'clock, then the pin. Set apart by
 *  angle, and on a small ring by as many px as keep one control's presses off the next. */
function arcsOn(r: number) {
  const apart = (degrees: number, px: number) => Math.max(degrees, (Math.asin(Math.min(1, px / r)) * 180) / Math.PI);
  const mode = [170, 102] as const;
  return { zoom: [266, mode[0] + apart(6, ZOOM_CLEAR)], mode, pin: mode[1] - apart(10, PIN_CLEAR) } as const;
}

/** Where along a row `w` px long under or over a rect lens each track runs, in px. */
function spansOn(w: number) {
  const mode = [w * 0.66, w * 0.96] as const;
  return { zoom: [w * 0.04, Math.min(w * 0.6, mode[0] - ZOOM_CLEAR)], mode } as const;
}

/** Which half of a round lens, or which edge of a rect one, the controls stand at. */
export type RimSide = 'below' | 'above';

interface Point { x: number; y: number }
interface Size { width: number; height: number }

/** Where the controls round one lens stand: what every one of them is drawn, hit, and pressed by. */
export interface Rim {
  readonly side: RimSide;
  /** The track `part` lies along. `out` moves it that many px further from the lens, keeping each fraction abreast of
   *  the same one on the track itself: where labels set along it stand. */
  track(part: RimPart, out?: number): TrackShape;
  /** Where the pin docks: on the ring just past the mode switch, or past the end of a rect lens's row. */
  readonly dock: Point;
  /** The room the lens and its controls take. */
  readonly bounds: WidgetBounds;
  /** Whether `p` is on the lens or its ring. */
  covers(p: Point): boolean;
}

/** Px past a lens's edge that is still on its ring. */
const ON_RING = BAND + 8;

const grown = (b: WidgetBounds, by: number): WidgetBounds => ({ x: b.x - by, y: b.y - by, width: b.width + by * 2, height: b.height + by * 2 });

/**
 * The controls round a lens whose window is `b`, on a canvas of `canvas` px: an arc concentric with a round lens, a row
 * along a rect one. They stand below it where they and their labels fit there, else above it where they fit there.
 * Where neither fits, and at the left and right edges, they are held inside the canvas, over the lens if need be, so a
 * control is always in reach. `held` keeps them on the side given. A canvas of no size is one not known yet, which
 * holds nothing.
 */
export function rimOf(b: WidgetBounds, round: boolean, canvas: Size, held?: RimSide): Rim {
  const known = canvas.width > 0 && canvas.height > 0;
  const reach = RIM_GAP + LABEL_REACH;
  const side = held ?? (known && b.y + b.height + reach > canvas.height && b.y - reach >= 0 ? 'above' : 'below');
  const edges = known ? canvas : { width: Infinity, height: Infinity };
  return round ? ringRim(b, side, edges, known) : rowRim(b, side, edges, known);
}

/** {@link rimOf} a round lens: its ring, moved in from the canvas's edges, and shrunk where the canvas is too small. */
function ringRim(b: WidgetBounds, side: RimSide, { width, height }: Size, known: boolean): Rim {
  const across = LABEL_REACH + PIN_DOCK_REACH;
  const r = Math.max(BAND, Math.min(b.width / 2 + RIM_GAP, (width - across) / 2, height - across));
  const lens = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const inset = r + LABEL_REACH;
  const c = known ? {
    x: Math.max(inset, Math.min(lens.x, width - r - PIN_DOCK_REACH)),
    y: side === 'below' ? Math.min(lens.y, height - inset) : Math.max(lens.y, inset),
  } : lens;
  const arcs = arcsOn(r);
  const turn = (arcs.pin * Math.PI) / 180;
  const down = side === 'below' ? 1 : -1;
  const own = grown(b, RING_ROOM), ring = grown({ x: c.x - r, y: c.y - r, width: r * 2, height: r * 2 }, RING_ROOM - RIM_GAP);
  return {
    side,
    track(part, out = 0) {
      const [start, end] = arcs[part];
      const at = { center: c, radiusX: r + out, radiusY: r + out };
      return ellipseShape(side === 'below' ? { ...at, start, end, direction: 'ccw' }
        : { ...at, start: (540 - start) % 360, end: (540 - end) % 360, direction: 'cw' });
    },
    dock: { x: c.x + r * Math.sin(turn), y: c.y - down * r * Math.cos(turn) },
    bounds: unionRects([own, ring])!,
    covers: (p) => Math.hypot(p.x - lens.x, p.y - lens.y) <= b.width / 2 + ON_RING || Math.hypot(p.x - c.x, p.y - c.y) <= r - RIM_GAP + ON_RING,
  };
}

/** {@link rimOf} a rect lens: a row along its edge, shortened where the canvas ends before it. */
function rowRim(b: WidgetBounds, side: RimSide, { width, height }: Size, known: boolean): Rim {
  const y = side === 'below' ? Math.min(b.y + b.height + RIM_GAP, height - LABEL_REACH) : known ? Math.max(b.y - RIM_GAP, LABEL_REACH) : b.y - RIM_GAP;
  const dock = { x: Math.min(b.x + b.width + RIM_GAP, width - PIN_DOCK_REACH), y };
  const left = known ? Math.max(b.x, 0) : b.x;
  const spans = spansOn(Math.max(BAND, dock.x - RIM_GAP - left));
  const down = side === 'below' ? 1 : -1;
  const near = grown(b, ON_RING);
  return {
    side,
    track(part, out = 0) {
      const [from, to] = spans[part];
      return lineShape({ x: left + from, y: y + down * out }, { x: left + to, y: y + down * out });
    },
    dock,
    bounds: grown(b, RING_ROOM),
    covers: (p) => rectContainsPoint(near, p.x, p.y),
  };
}

/** The stretch of `track` from fraction `f0` to `f1`, thickened to `BAND` across it, as one closed shape. */
export function bandPath(track: TrackShape, f0: number, f1: number, samples = 16): PolygonPath {
  const half = BAND / 2;
  const at = Array.from({ length: samples + 1 }, (_, i) => track.at(f0 + ((f1 - f0) * i) / samples));
  const side = (s: number) => at.map(({ point: p, normal: n }) => ({ x: p.x + n.x * half * s, y: p.y + n.y * half * s }));
  return polygonFromPoints([...side(1), ...side(-1).reverse()]);
}
