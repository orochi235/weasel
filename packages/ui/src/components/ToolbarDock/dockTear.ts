import { DEFAULT_INSET } from 'windease';
import { dragPlacement, floatingItem } from '../FloatingPanel/dragPlacement';
import { blockFrame, clientToBlock, realRect, rectInLocalUnits, type BlockFrame } from '../../overlays/blockFrame';
import { barElement, dropAt, locateBar, measureDocks, ownElements, type DockBox, type DockDropMark, type DockPoint } from './dockDrop';
import { canEnter, dockRows, floatOf, homeDock, isVerticalEdge, startCount, type BarTarget, type DockBar, type DockEdge, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';

/** How far across its dock row a docked bar is dragged before it lifts off to float, in pixels. */
export const TEAR_PX = 24;

/** Marks the strip a drag shows along an empty dock the bar may enter, holding the dock's id. */
export const DOCK_EMPTY = 'data-dock-empty';

/** An empty dock's strip, as drawn now. */
interface EmptyBox {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A point or a box in the floating layer's own px, which a floating place is written in. */
interface LayerPoint {
  x: number;
  y: number;
}

/** What a handle's drag keeps from the moment the bar lifts to its end, in the floating layer's px. */
export interface DockHold {
  /** The bar's place in the floating layer as it lifted. */
  from: FloatPlace;
  /** Its size then: the room its slot keeps while it floats. */
  size: { w: number; h: number };
}

/**
 * What a drag reads afresh at each step, so it always answers to the docks as drawn now. Boxes are in client px, as the
 * pointer is; `container` is in the floating layer's px.
 */
export interface DockScene {
  boxes: DockBox[];
  /** The strips of the empty docks the bar may enter. */
  empties: EmptyBox[];
  /** The extent across its dock of the row the bar sits in; null for a bar that floats. */
  row: { vertical: boolean; start: number; end: number } | null;
  container: { w: number; h: number };
}

/** Where a drag would put a bar now: a slot in a dock, a floating place, both for a floating bar over a dock, or neither. */
export interface DockTearStep {
  drop: { target: BarTarget; mark: DockDropMark | null } | null;
  float: FloatPlace | null;
}

/** How the floating layer's own px map to the screen now. */
const frameOf = (layer: HTMLElement): BlockFrame => blockFrame(layer);

/** `p`, a client point, in the floating layer's px. */
export function toLayer(layer: HTMLElement, p: { x: number; y: number }): LayerPoint {
  return clientToBlock(p, frameOf(layer));
}

/** A client rect as a box in the layer's px. */
function boxInLayer(r: DOMRectReadOnly, frame: BlockFrame): { x: number; y: number; w: number; h: number } {
  const local = rectInLocalUnits(r, frame.left, frame.top, frame);
  return { x: local.x - frame.insetLeft, y: local.y - frame.insetTop, w: local.width, h: local.height };
}

/** The layer's own size, in its px. */
function layerSize(layer: HTMLElement, frame: BlockFrame): { w: number; h: number } {
  const { w, h } = boxInLayer(realRect(layer), frame);
  return { w, h };
}

/** Where the bar `id` sits in `layer` now, as a free floating place keeping `orientation`. */
export function floatHere(root: HTMLElement, layer: HTMLElement, id: string, orientation: FloatPlace['orientation']): FloatPlace {
  const el = barElement(root, id);
  const at = el ? boxInLayer(el.getBoundingClientRect(), frameOf(layer)) : { x: 0, y: 0 };
  return { x: at.x, y: at.y, anchor: null, orientation };
}

/** Where Alt+Enter floats a docked bar: where it is drawn, keeping its dock's orientation. Null for a bar in no dock. */
export function floatWhereDrawn(root: HTMLElement, layer: HTMLElement, layout: ToolbarLayout, docks: readonly DockSpec[], id: string): FloatPlace | null {
  const at = locateBar(layout, id);
  if (!at) return null;
  return floatHere(root, layer, id, isVerticalEdge(docks.find((d) => d.id === at.dock)?.edge) ? 'vertical' : 'horizontal');
}

/** The row `id` sits in among `boxes`, across its dock, or null for a bar in none. */
function rowOf(boxes: readonly DockBox[], id: string): DockScene['row'] {
  for (const dock of boxes) {
    const at = dock.rows.find((r) => r.bars.some((b) => b.id === id));
    if (at) return { vertical: dock.vertical, start: dock.mirrored ? -at.end : at.start, end: dock.mirrored ? -at.start : at.end };
  }
  return null;
}

/** What lifting bar `id` keeps: where it is drawn in `layer`, and its size, both in the layer's px. */
export function holdBar(root: HTMLElement, layer: HTMLElement, docks: readonly DockSpec[], id: string, layout: ToolbarLayout): DockHold {
  const row = rowOf(measureDocks(root, docks), id);
  const orientation = floatOf(layout, id)?.orientation ?? (row?.vertical ? 'vertical' : 'horizontal');
  const el = barElement(root, id);
  const box = el ? boxInLayer(el.getBoundingClientRect(), frameOf(layer)) : { x: 0, y: 0, w: 0, h: 0 };
  return { from: { x: box.x, y: box.y, anchor: null, orientation }, size: { w: box.w, h: box.h } };
}

/** The docks `bar` may enter that draw no bar, hidden ones aside, shown as strips to drop on. */
export function emptyDocks(docks: readonly DockSpec[], bar: DockBar, layout: ToolbarLayout, drawn: ReadonlySet<string>): string[] {
  return docks.filter((d) => canEnter(bar, d) && !dockRows(layout, d.id)?.some((row) => row.some((id) => drawn.has(id)))).map((d) => d.id);
}

/** Measures what a drag of bar `id` reads at one step: the docks, the empty docks' strips and the row the bar sits in. */
export function measureScene(root: HTMLElement, layer: HTMLElement, docks: readonly DockSpec[], id: string): DockScene {
  const boxes = measureDocks(root, docks);
  return { boxes, empties: measureEmpties(root), row: rowOf(boxes, id), container: layerSize(layer, frameOf(layer)) };
}

/**
 * How far in from its own side of `layer` each edge drawn under `root` reaches, in the layer's px. A left or right edge
 * is measured from whichever side it is drawn on, as right to left a left dock is drawn on the right.
 */
export function measureEdges(root: HTMLElement, layer: HTMLElement): Partial<Record<DockEdge, number>> {
  const frame = frameOf(layer);
  const { w, h } = layerSize(layer, frame);
  const out: Partial<Record<DockEdge, number>> = {};
  for (const el of ownElements(root, `[data-dock-edge]:not([${DOCK_EMPTY}])`)) {
    const edge = el.getAttribute('data-dock-edge') as DockEdge;
    const r = boxInLayer(el.getBoundingClientRect(), frame);
    if (edge === 'top') out.top = r.y + r.h;
    else if (edge === 'bottom') out.bottom = h - r.y;
    else out[edge] = r.x < w - (r.x + r.w) ? r.x + r.w : w - r.x;
  }
  return out;
}

/** The strips under `root` that mark empty docks, as drawn now. */
function measureEmpties(root: HTMLElement): EmptyBox[] {
  return ownElements(root, `[${DOCK_EMPTY}]`).map((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { id: el.getAttribute(DOCK_EMPTY)!, left, top, right, bottom };
  });
}

function emptyDropAt(empties: readonly EmptyBox[], p: DockPoint): DockTearStep['drop'] {
  const hit = empties.find((e) => p.clientX >= e.left && p.clientX < e.right && p.clientY >= e.top && p.clientY < e.bottom);
  return hit ? { target: { dock: hit.id, row: 0, index: 0, newRow: true }, mark: { dock: hit.id, row: 0 } } : null;
}

/** One step of a drag, as {@link tearStep} reads it. */
export interface DockTearInput {
  scene: DockScene;
  hold: DockHold;
  floating: boolean;
  /** The bar and the docks on offer now: one the host took away or closed to the bar since the press takes no drop. */
  bar: DockBar;
  docks: readonly DockSpec[];
  /** The pointer on screen. */
  p: DockPoint;
  /** How far the pointer has travelled since the press, in the floating layer's px. */
  travel: LayerPoint;
}

/**
 * One move of a drag. A docked bar that may float lifts once the pointer is more than `TEAR_PX` across from its row,
 * and follows the pointer, keeping where it was held and caught by the corners the way a floating panel is. Within
 * `TEAR_PX` of a dock row it may enter, it drops into the dock again, as a floating bar does; a floating bar keeps
 * following the pointer while it does. `torn` carries the lift from move to move. A bar no longer allowed to float
 * offers no floating place, and one that may no longer run vertical floats horizontal.
 */
export function tearStep({ scene, hold, floating, bar, docks, p, travel }: DockTearInput, torn: { now: boolean }): DockTearStep {
  const enters = (id: string) => docks.some((d) => d.id === id && canEnter(bar, d));
  const offered = (id: string) => docks.some((d) => d.id === id);
  const boxes = scene.boxes.filter((d) => offered(d.id));
  const empties = scene.empties.filter((e) => enters(e.id));
  // The strips are laid out clear of every drawn dock and of each other, so testing them first only wins over new-row zones.
  const drop = emptyDropAt(empties, p) ?? dropAt(boxes, bar, p, bar.float ? TEAR_PX : undefined);
  const row = scene.row;
  if (bar.float && row && !torn.now) {
    const cross = row.vertical ? p.clientX : p.clientY;
    torn.now = cross < row.start - TEAR_PX || cross > row.end + TEAR_PX;
  }
  if (!bar.float || (!floating && !torn.now)) return { drop, float: null };
  const ctx = { container: scene.container, item: floatingItem(hold.size), options: { inset: DEFAULT_INSET } };
  const at = dragPlacement(hold.from, travel.x, travel.y, ctx);
  const float = { x: at.x, y: at.y, anchor: at.anchor, orientation: bar.vertical ? hold.from.orientation : 'horizontal' } as const;
  return { drop, float };
}

/**
 * Where Alt+Enter docks a floating bar: after the start bars of the last row of the dock it would go to by default,
 * hidden ones included, so it stays the last start bar when they draw again. `index` counts the whole row.
 */
export function homeTarget(layout: ToolbarLayout, docks: readonly DockSpec[], bar: DockBar): BarTarget | null {
  const home = homeDock(docks, bar);
  if (!home) return null;
  const rows = dockRows(layout, home.id) ?? [];
  const last = rows.length - 1;
  return last < 0 ? { dock: home.id, row: 0, index: 0, newRow: true } : { dock: home.id, row: last, index: startCount(layout, rows[last]!) };
}
