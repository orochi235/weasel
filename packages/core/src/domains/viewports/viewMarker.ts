import { CHROME_COLORS, chromeColorFrom } from 'core/selection/chromeColors';
import { lerp, polygonContainsPoint, pointSegmentDistance2, polygonFromPoints } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { liveSources, type RenderLayer } from 'core/layers/render';
import { aimSpace2d, isRectAim, type AimOutline, type AimSpace, type ViewAim } from './aim';

/** An aim handed in by value (another surface's view, a 3D pane), with the writer that moves it. */
export interface AimSource {
  aim(): ViewAim | null;
  setAim?(aim: ViewAim): void;
  /** Tells a marker drawing this aim that it changed, so the marker repaints. Without it the marker
   *  repaints only when something else asks for a redraw. Returns an unsubscribe. */
  subscribe?(listener: () => void): () => void;
}

/** How a marker's outline is stroked, in screen px. */
export interface ViewMarkerStyle {
  stroke?: string;
  width?: number;
  dash?: readonly number[];
}

/** One view's aim, drawn inside another view's frame. */
export interface ViewMarkerProps {
  /** Unique among the markers on one surface. */
  id: string;
  /** Whose aim: a view id on this surface, `null` for the root view, or an aim by value. */
  source: string | null | AimSource;
  /** Whose frame it is drawn in, after that view's layers: a view id, or `null` for the root. */
  target: string | null;
  /** Screen px. Default: the theme's `canvas-view-marker` color, width 1, dash [2, 3]. */
  style?: ViewMarkerStyle;
  /** Default true: dragging the marker edits the source's aim. A source with no writer is never interactive.
   *  A marker grabs its interior plus {@link VIEW_MARKER_HIT_SLOP_PX} while it covers at most three quarters
   *  of its frame, and past that only a band that wide either side of its rim, so the frame keeps its presses. */
  interactive?: boolean;
}

/** The line a {@link ViewMarkerProps.style} fills in from. Its color is the theme's, `CHROME_COLORS.viewMarker`. */
export const VIEW_MARKER_DEFAULT_STYLE: Required<Omit<ViewMarkerStyle, 'stroke'>> = { width: 1, dash: [2, 3] };

/** What a marker resolves aims through: the surface's views. */
export interface ViewMarkerHost {
  aimOf(id: string | null): ViewAim | null;
  setAim(id: string | null, aim: ViewAim): boolean;
  /** Whether a write to view `id`'s aim would go anywhere, read at each press and move: `false` for no such
   *  view, or one controlled with no handler to report it to. A marker on a view that answers `false` is not
   *  interactive, so a press on it falls through. */
  canSetAim(id: string | null): boolean;
}

/** The aim `source` names: a view's through `host`, or one handed in by value. */
export function markerSourceAim(source: ViewMarkerProps['source'], host: ViewMarkerHost): ViewAim | null {
  return source === null || typeof source === 'string' ? host.aimOf(source) : source.aim();
}

/** The source object `source` names, or `undefined` for a view id. */
const objectSource = (source: ViewMarkerProps['source']): AimSource | undefined =>
  (source !== null && typeof source === 'object' ? source : undefined);

/** A screen-space layer, id `view-marker:<id>`, drawing `props`'s source aim in the frame it is handed. Its
 *  subscription follows the source: each draw, or {@link ViewMarkerLayer.resubscribe}, that finds `props` naming
 *  another source object moves every listener from the old one onto it. */
export function createViewMarkerLayer(props: () => ViewMarkerProps, host: ViewMarkerHost): ViewMarkerLayer {
  const { id } = props();
  const listed = (source: ViewMarkerProps['source']): readonly AimSource[] => {
    const object = objectSource(source);
    return object ? [object] : NO_SOURCES;
  };
  const sources = liveSources(() => listed(props().source));
  const resubscribe = (): void => { sources.reconcile(listed(props().source)); };
  return {
    id: `view-marker:${id}`,
    label: `View marker ${id}`,
    space: 'screen',
    subscribe: sources.subscribe,
    resubscribe,
    draw: (data, view, dims): DrawCommand[] => {
      const { source, target, style } = props();
      sources.reconcile(listed(source));
      if (source === target) return [];
      const aim = markerSourceAim(source, host);
      const outline = aim?.outlineIn(aimSpace2d(target, view, dims));
      if (!outline) return [];
      const d = VIEW_MARKER_DEFAULT_STYLE;
      return [{
        kind: 'path',
        path: polygonFromPoints(outline),
        stroke: {
          paint: { kind: 'solid', color: style?.stroke ?? chromeColorFrom(data, CHROME_COLORS.viewMarker) },
          width: style?.width ?? d.width,
          dash: [...(style?.dash ?? d.dash)],
        },
      }];
    },
  };
}

const NO_SOURCES: readonly AimSource[] = [];

/** A marker's layer, with the call that moves its subscription onto the source its props name now. */
export interface ViewMarkerLayer extends RenderLayer<unknown> {
  /** Follow the source the props name now: a caller handing the marker a new source object calls it once that is
   *  committed. A draw calls it too. */
  resubscribe(): void;
}

/** A press on a marker, held for the drag: where it started, and the aim it started from. */
export interface ViewMarkerGrab {
  readonly markerId: string;
  /** Pan the source so the world point under the press ends up under `world`, a point in the target's world. */
  moveTo(world: { x: number; y: number }): void;
}

/** A press this many screen px outside the outline still counts. */
export const VIEW_MARKER_HIT_SLOP_PX = 4;

/** The share of its frame a marker can cover and still grab its interior. */
const INTERIOR_MAX_COVER = 0.75;

/** The writer that moves the aim `props` names, or `null` while it may not be moved: not interactive, its own
 *  target, or a source with no writer. */
function markerWriter(props: ViewMarkerProps, host: ViewMarkerHost): ((aim: ViewAim) => void) | null {
  const { source, target, interactive } = props;
  if (interactive === false || source === target) return null;
  if (source === null || typeof source === 'string') {
    return host.canSetAim(source) ? (aim) => { host.setAim(source, aim); } : null;
  }
  return source.setAim?.bind(source) ?? null;
}

/**
 * The grab for a press at frame px `at` in `space`, the marker's target, or
 * `null` when the marker is not interactive, its source has no writer or no
 * aim, or `at` is not on its outline or within {@link VIEW_MARKER_HIT_SLOP_PX} of it — of its rim alone, for a
 * marker covering most of its frame (see {@link ViewMarkerProps.interactive}). A surface with views
 * calls this itself; a canvas with none, such as a detached minimap, calls it to route a press to its marker.
 *
 * `current` reads the marker's props as they are now, by its id, or `null` once it is gone. Given, each move asks
 * it first: the grab ends if its marker is missing or its id, source, or target changes. An {@link AimSource} made
 * anew, as a re-render does with a literal, is the same source while its aim names the same view at the same size,
 * and is moved through its own writer; to point a marker at another view of that size, change its id. Writes require
 * the marker to be interactive and its source to be writable at the time of the move. Without `current`, the grab
 * writes through the props it was pressed with for the whole drag.
 */
export function grabViewMarker(
  props: ViewMarkerProps,
  host: ViewMarkerHost,
  space: AimSpace,
  at: { x: number; y: number },
  current?: () => ViewMarkerProps | null,
  visibleFrame?: AimOutline,
): ViewMarkerGrab | null {
  const { id, source, target } = props;
  const pressed = markerWriter(props, host);
  if (!pressed) return null;
  const startAim = markerSourceAim(source, host);
  const outline = startAim?.outlineIn(space);
  if (!startAim || !outline) return null;
  const { width: fw, height: fh } = space.size;
  const frame = visibleFrame ?? frameOutline({ x: 0, y: 0, width: fw, height: fh });
  const available = polygonArea(frame);
  if (available === 0) return null;
  const clipped = clipAimOutline(outline, frame);
  if (!outlineHolds(outline, clipped, frame, at, INTERIOR_MAX_COVER * available)) return null;
  let ended = false;
  return {
    markerId: id,
    moveTo: (world) => {
      if (ended) return;
      let write: ((aim: ViewAim) => void) | null = pressed;
      if (current) {
        const now = current();
        if (!now || now.id !== id || now.target !== target || !sameSource(now.source, source, startAim)) {
          ended = true;
          return;
        }
        write = markerWriter(now, host);
      }
      if (!write) return;
      const to = space.project(world);
      const next = to && startAim.pannedIn(space, at, to);
      if (next) write(next);
    },
  };
}

/** Whether `now` is still the source `pressed` was, whose aim was `startAim` at the press. */
function sameSource(now: ViewMarkerProps['source'], pressed: ViewMarkerProps['source'], startAim: ViewAim): boolean {
  if (now === pressed) return true;
  if (now === null || pressed === null || typeof now === 'string' || typeof pressed === 'string') return false;
  const aim = now.aim();
  return aim !== null && sameAimedView(aim, startAim);
}

/** Whether two aims are one view's, as far as a pan leaves it: where each lies is not compared. */
function sameAimedView(a: ViewAim, b: ViewAim): boolean {
  if (a.viewId !== b.viewId || a.kind !== b.kind) return false;
  if (!isRectAim(a) || !isRectAim(b)) return true;
  const close = (p: number, q: number) => Math.abs(p - q) <= 1e-6 * Math.max(p, q);
  const { extent: p } = a;
  const { extent: q } = b;
  return close(p.width, q.width) && close(p.height, q.height)
    && (p.flip?.x ?? false) === (q.flip?.x ?? false) && (p.flip?.y ?? false) === (q.flip?.y ?? false);
}

/** @internal The polygon of a rectangular frame, with its interior on the positive side of each edge. */
export function frameOutline({ x, y, width, height }: { x: number; y: number; width: number; height: number }): AimOutline {
  return width <= 0 || height <= 0 ? [] : [
    { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
  ];
}

/** @internal Clip an outline against the directed edges of a convex frame (Sutherland–Hodgman). */
export function clipAimOutline(outline: AimOutline, frame: AimOutline): AimOutline {
  type Pt = { x: number; y: number };
  if (frame.length < 3) return [];
  let poly = outline;
  for (let edge = 0; edge < frame.length; edge++) {
    const from = frame[edge]!;
    const to = frame[(edge + 1) % frame.length]!;
    const inside = (p: Pt) => (to.x - from.x) * (p.y - from.y) - (to.y - from.y) * (p.x - from.x);
    const out: Pt[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const da = inside(a);
      const db = inside(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
      }
    }
    poly = out;
    if (poly.length === 0) break;
  }
  return poly;
}

function polygonArea(outline: AimOutline): number {
  let twice = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!;
    const b = outline[(i + 1) % outline.length]!;
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

type OutlinePoint = AimOutline[number];

function outlineHolds(
  outline: AimOutline, clipped: AimOutline, frame: AimOutline, p: OutlinePoint, maxInterior: number,
): boolean {
  if (clipped.length === 0) return false;
  if (polygonArea(clipped) <= maxInterior && polygonContainsPoint(clipped.flatMap((q) => [q.x, q.y]), p.x, p.y)) return true;
  return outline.some((a, i) => visibleEdgeHolds(a, outline[(i + 1) % outline.length]!, frame, p));
}

function visibleEdgeHolds(a: OutlinePoint, b: OutlinePoint, frame: AimOutline, p: OutlinePoint): boolean {
  let start = 0;
  let end = 1;
  for (let i = 0; i < frame.length; i++) {
    const from = frame[i]!;
    const to = frame[(i + 1) % frame.length]!;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const da = dx * (a.y - from.y) - dy * (a.x - from.x);
    const db = dx * (b.y - from.y) - dy * (b.x - from.x);
    if (da < 0 && db < 0) return false;
    if (da < 0) start = Math.max(start, da / (da - db));
    else if (db < 0) end = Math.min(end, da / (da - db));
    if (start > end) return false;
  }
  return pointSegmentDistance2(p.x, p.y, lerp(a.x, b.x, start), lerp(a.y, b.y, start),
    lerp(a.x, b.x, end), lerp(a.y, b.y, end)) <= VIEW_MARKER_HIT_SLOP_PX ** 2;
}
