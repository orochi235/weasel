import { useCallback, useRef, type CSSProperties, type RefObject } from 'react';
import { useFloatingPlacement } from '../FloatingPanel/useFloatingPlacement';
import type { BarOrientation } from '../Bar';
import { DOCK_BAR } from './dockDrop';
import { DOCK_EMPTY } from './dockTear';
import { floatStack, isVerticalEdge, type DockEdge, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';
import type { DockDragView } from './useDockDrag';
import s from './ToolbarDock.module.css';

/** Marks the layer floating bars sit in. */
export const DOCK_LAYER = 'data-dock-layer';

/** What {@link FloatingLayer} draws. */
export interface FloatingLayerProps {
  layerRef: RefObject<HTMLDivElement | null>;
  layout: ToolbarLayout;
  view: DockDragView | null;
  /** Empty docks the dragged bar may enter, each drawn as a strip it can drop on. */
  empties: readonly DockSpec[];
  /** Whether bar `id` draws anything in `orientation`. */
  drawn: (id: string, orientation: BarOrientation) => boolean;
  /** The ref that moves bar `id`, drawn once elsewhere, into the element floating it. */
  attach: (id: string) => (el: HTMLElement | null) => void;
}

/**
 * Where each floating bar is drawn, bottom of the stack first: its placement, or for the bar a drag has torn off,
 * under the pointer, keeping its place in the stack.
 */
export function floatPlaces(layout: ToolbarLayout, view: DockDragView | null): [string, FloatPlace][] {
  const places = floatStack(layout).map(([id, place]): [string, FloatPlace] => [id, view?.barId === id && view.float ? { ...view.float, z: place.z } : place]);
  if (view?.float && !Object.hasOwn(layout.floating, view.barId)) places.push([view.barId, view.float]);
  return places;
}

/**
 * The layer over the whole dock that floating bars sit in, and the bar a drag has torn off. It takes no pointer
 * events itself; the bars on it do.
 */
export function FloatingLayer({ layerRef, layout, view, empties, drawn, attach }: FloatingLayerProps) {
  return (
    <div ref={layerRef} className={s.layer} style={stripBudget(empties, view)} {...{ [DOCK_LAYER]: '' }}>
      {empties.map((dock) => (
        <div key={dock.id} className={s.empty} style={stripAt(empties, dock, view)} {...{ [DOCK_EMPTY]: dock.id }} data-dock-edge={dock.edge} data-dock-drop={view?.drop && 'dock' in view.drop && view.drop.dock === dock.id ? 'row' : undefined} />
      ))}
      {floatPlaces(layout, view).map(([id, place]) =>
        drawn(id, place.orientation) ? <FloatingBar key={id} id={id} place={place} layer={layerRef} dragging={view?.barId === id} attach={attach(id)} /> : null,
      )}
    </div>
  );
}

/**
 * Where `dock`'s strip lies, laid out as the root's grid lays out docks, with the top and bottom edges owning the
 * corners: past the docks drawn on its edge and the strips of the empty docks listed before it there; a top or bottom
 * strip inset along its edge by the reach of the drawn left and right docks, and a left or right one by the drawn top
 * and bottom docks and their strips too. So no strip covers another or a drawn dock. Left and right are logical, as
 * the grid's areas are.
 */
function stripBudget(empties: readonly DockSpec[], view: DockDragView | null): CSSProperties {
  const sides = empties.filter((dock) => isVerticalEdge(dock.edge)).length;
  const ends = empties.length - sides;
  const edges = view?.edges;
  const share = (unit: string, taken: number, count: number) =>
    `clamp(0px, (100${unit} - ${taken}px) / ${Math.max(1, count)}, var(--wzl-space-6))`;
  return {
    '--dock-empty-w': share('cqw', (edges?.left ?? 0) + (edges?.right ?? 0), sides),
    '--dock-empty-h': share('cqh', (edges?.top ?? 0) + (edges?.bottom ?? 0), ends + Number(sides > 0)),
  } as CSSProperties;
}

function stripAt(empties: readonly DockSpec[], dock: DockSpec, view: DockDragView | null): CSSProperties {
  const reach = (edge: DockEdge) => view?.edges[edge] ?? 0;
  const strips = (edge: DockEdge) => empties.filter((d) => d.edge === edge).length;
  const past = (edge: DockEdge) => `calc(${reach(edge)}px + ${strips(edge)} * var(--dock-empty-h))`;
  const k = empties.filter((d) => d.edge === dock.edge).indexOf(dock);
  const [start, end] = isVerticalEdge(dock.edge) ? [past('top'), past('bottom')] : [`${reach('left')}px`, `${reach('right')}px`];
  return { '--dock-empty-from': `${reach(dock.edge)}px`, '--dock-empty-k': k, '--dock-empty-start': start, '--dock-empty-end': end } as CSSProperties;
}

const IGNORE = () => {};

function FloatingBar({ id, place, layer, dragging, attach }: { id: string; place: FloatPlace; layer: RefObject<HTMLDivElement | null>; dragging: boolean; attach: (el: HTMLElement | null) => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const into = useCallback(
    (el: HTMLDivElement | null) => {
      ref.current = el;
      attach(el);
    },
    [attach],
  );
  // The dock's own drag moves the bar, so the hook only places it.
  const { style, placed } = useFloatingPlacement({ panelRef: ref, containerRef: layer, placement: place, onPlacementChange: IGNORE });
  const at = { '--dock-float-x': style.left, '--dock-float-y': style.top } as CSSProperties;
  return (
    <div ref={into} className={s.floating} style={at} {...{ [DOCK_BAR]: id }} data-dock-floating="" data-placed={placed ? '' : undefined} data-dock-dragging={dragging ? '' : undefined} />
  );
}
