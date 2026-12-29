import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createPart, getOwn, isDev } from '@weasel-js/registry';
import type { BarOrientation } from '../Bar';
import { useMovedHosts } from '../../movedHosts';
import { DockBarContext } from './dockContext';
import { DOCK_BAR, DOCK_END, DOCK_ENDS, DOCK_ROOT } from './dockDrop';
import { DOCK_HOST, observeDockHost } from './dockVisibility';
import { FloatingLayer, floatPlaces } from './floatingLayer';
import { dockRows, homeDock, isVerticalEdge, resolveLayout, startCount, type DockBar, type DockEdge, type DockSpec, type ToolbarLayout } from './layout';
import { dockHandleKeys, useDockDrag, type DockDrag, type DockDragView } from './useDockDrag';
import s from './ToolbarDock.module.css';

/** Props for {@link ToolbarDock}. */
export interface ToolbarDockProps {
  /** The places toolbars may sit, each on an edge of the workspace. */
  docks: readonly DockSpec[];
  /** The toolbars on offer. */
  bars: readonly DockBar[];
  /** Where each bar sits. Reconciled with `docks` and `bars`, so a stale or partial layout is fine. */
  layout?: ToolbarLayout;
  /**
   * Called once with the layout a move settles on. To accept it, hand back a new `layout` object. The dock keeps
   * drawing the move until its next `layout`, so a host that ignores one goes on seeing it until then.
   */
  onLayoutChange?: (layout: ToolbarLayout) => void;
  /**
   * With `onLayoutChange`, gives each bar a drag handle. Alt+arrows move a docked bar, and Alt+Enter toggles a bar
   * that may float and has an eligible dock.
   */
  movable?: boolean;
  className?: string;
  /** The workspace the docks sit round. */
  children?: ReactNode;
}

const EDGES: readonly DockEdge[] = ['top', 'left', 'right', 'bottom'];

/**
 * Warn once per bar, its docks and the docks on offer, in dev, of a bar that can enter none of `docks` and may not
 * float. `warned` holds each bar warned of, by what it was warned against, and lets go of bars no longer in `bars`.
 */
function warnNowhere(warned: Map<string, string>, docks: readonly DockSpec[], bars: readonly DockBar[]): void {
  if (!isDev()) return;
  const ids = new Set(bars.map((b) => b.id));
  for (const id of warned.keys()) if (!ids.has(id)) warned.delete(id);
  for (const bar of bars) {
    if (bar.float || homeDock(docks, bar)) continue;
    const offered = docks.map((d) => `"${d.id}" (${d.edge})`).join(', ') || 'none';
    const key = `${bar.docks.join('\0')}\0\0${offered}`;
    if (warned.get(bar.id) === key) continue;
    warned.set(bar.id, key);
    console.warn(`weasel: ToolbarDock bar "${bar.id}" lists docks ${JSON.stringify(bar.docks)}, but none of them is a dock it may enter, and it may not float, so it is never drawn. The docks on offer are ${offered}; a left or right dock takes only a bar with \`vertical\`. Fix its \`docks\`, or give it \`vertical\` or \`float\`.`);
  }
}

/**
 * Toolbars laid out in docks round a workspace, which fills the middle. The host decides where bars may go: it
 * declares the docks, and each bar lists the docks it may sit in, so a user can only put a bar somewhere the app
 * offers. Each dock holds rows of bars: a top or bottom dock stacks its rows, and a left or right dock sets them side
 * by side as columns with each bar drawn vertical. A row packs its bars against its start, and those the layout lists
 * in `atEnd` against its far end, the right of a row (the left in a right-to-left one) or the bottom of a column: a
 * bar dragged into the far half of a row's open length joins its far end, and Alt+arrows cross from one end to the
 * other. Only a bar with `vertical` enters a left or right dock; a layout
 * placing any other there sends it to its home dock, a drag over one shows it unavailable, and Alt+arrows skip it. An
 * edge with no bars takes no room.
 *
 * The layout is the user's, so the host keeps it, typically as a user pref; the kit persists nothing. A stored layout
 * is a hint, reconciled with the docks and bars on offer now (see {@link resolveLayout}). A host passes every bar it
 * knows, including one it currently hides: a bar whose `render` gives null, or draws nothing, takes no room and keeps
 * its place in the layout for when it comes back.
 *
 * A bar with `float` may also float over the whole dock, workspace and docks alike: dragged off its dock row, or
 * with Alt+Enter on its handle, and docked again by dropping it on a dock or by Alt+Enter once more. A floating bar
 * keeps the orientation of the dock it left, takes that of the dock it lands in, and is caught by the corners it is
 * dropped near.
 */
export function ToolbarDock({ docks, bars, layout, onLayoutChange, movable = false, className, children }: ToolbarDockProps) {
  const resolved = useMemo(() => resolveLayout(docks, bars, layout), [docks, bars, layout]);
  const warned = useRef(new Map<string, string>());
  useEffect(() => warnNowhere(warned.current, docks, bars), [docks, bars]);
  const byId = useMemo(() => new Map(bars.map((b) => [b.id, b])), [bars]);
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const canMove = movable && onLayoutChange !== undefined;
  const move = useDockDrag({ root, layer, docks, bars, layout: resolved, source: layout, onLayoutChange, movable: canMove });
  const { view, layout: shown } = move;
  const empties = view ? docks.filter((d) => view.empties.includes(d.id)) : [];

  const hosts = useMovedHosts(bars.map((b) => b.id), dressHost);
  const drawn = (id: string, orientation: BarOrientation) => drawsIn(byId.get(id), orientation);
  const at = orientations(docks, shown);
  const [leasts, setLeasts] = useState<Readonly<Record<string, number>>>({});
  const setLeast = useCallback((id: string, px: number | undefined) => setLeasts((prev) => (getOwn(prev, id) === px ? prev : withLeast(prev, id, px))), []);

  return (
    <div ref={root} className={[s.root, className].filter(Boolean).join(' ')} {...{ [DOCK_ROOT]: '' }}>
      {canMove && <span aria-live="polite" aria-atomic="true" data-dock-announce="" className={s.status}>{move.announcement && <span key={move.announcement.sequence}>{move.announcement.words}</span>}</span>}
      {EDGES.map((edge) => {
        const orientation = isVerticalEdge(edge) ? 'vertical' : 'horizontal';
        // A dock counts by the bars it draws, or holds the lifted one for: one whose bars all draw nothing keeps their
        // places in the layout but takes no room, as a drag's empty docks already treat it.
        const holds = (id: string) => (view?.barId === id && view.float !== null) || drawn(id, orientation);
        const filled = docks.filter((d) => d.edge === edge && (dockRows(shown, d.id) ?? []).some((row) => row.some(holds)));
        if (!filled.length) return null;
        return (
          <div key={edge} className={s[edge]} data-dock-edge={edge}>
            {filled.map((dock) => {
              const rows = dockRows(shown, dock.id)!;
              return (
                <div key={dock.id} className={[s.dock, dock.className].filter(Boolean).join(' ')} data-dock={dock.id} data-dock-wrap={dock.wrap ? '' : undefined} data-dock-unavailable={view?.unavailable.has(dock.id) ? '' : undefined}>
                  {rows.map((row, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a row has no id of its own; it is its place in the dock, as `index` says, and its bars come and go.
                    <DockRow key={i} index={i} dock={dock.id} view={view}>
                      {splitEnds(shown, row).map((group, g) => {
                        const slots = group.flatMap((id) => {
                          const lifted = view?.barId === id && view.float !== null;
                          if (!lifted && !drawn(id, orientation)) return [];
                          const end = g === 1;
                          return [
                            <div key={id} ref={lifted ? undefined : hosts.attach(id)} className={s.slot} style={lifted ? undefined : leastSize(getOwn(leasts, id))} {...{ [DOCK_BAR]: lifted ? undefined : id, [DOCK_END]: end ? '' : undefined }} data-dock-held={lifted ? id : undefined} data-dock-dragging={view?.barId === id ? '' : undefined} data-dock-drop={dropSide(view, id)} data-dock-rtl={dropSide(view, id) && markRtl(view)}>
                              {lifted && <div className={s.hold} style={holdSize(view)} />}
                            </div>,
                          ];
                        });
                        // The end bars, packed against the row's far end as one group, after the open length that pushes them there.
                        return g === 0 ? slots : group.length ? [<div key="spring" className={s.spring} />, <div key="ends" className={s.ends} {...{ [DOCK_ENDS]: '' }}>{slots}</div>] : [];
                      })}
                    </DockRow>
                  ))}
                  {newRowAt(view, dock.id) === rows.length && <div className={s.newRow} data-dock-drop="row" />}
                </div>
              );
            })}
          </div>
        );
      })}
      <div className={s.main}>{children}</div>
      <FloatingLayer layerRef={layer} layout={shown} view={view} empties={empties} drawn={drawn} attach={hosts.attach} />
      {/* Last, so each bar's own effects run once its slot has taken it in. Only on the client, so hydration matches. */}
      {hosts.live && [...at].map(([id, orientation]) => {
        // A held move or a drag in progress may still place a bar the host has since taken away.
        const bar = byId.get(id);
        if (!bar) return null;
        const { arrows, toggle } = dockHandleKeys(shown, docks, bar);
        const host = hosts.host(id);
        return createPortal(<DockedBar host={host} bar={bar} orientation={orientation} movable={canMove} arrows={arrows} toggle={toggle} handlers={move.handlers} setLeast={setLeast} />, host, id);
      })}
    </div>
  );
}

const dressHost = (host: HTMLElement, id: string): void => {
  host.className = s.host!;
  host.setAttribute(DOCK_HOST, id);
};

/** What each bar object was found to draw, by orientation: its `render` is probed once per bar object and orientation. */
const drawsOf = createPart((_bar: DockBar) => new Map<BarOrientation, boolean>());

/** `row`'s start bars and its end bars, as `layout` lists them. */
function splitEnds(layout: ToolbarLayout, row: readonly string[]): [readonly string[], readonly string[]] {
  const starts = startCount(layout, row);
  return [row.slice(0, starts), row.slice(starts)];
}

/** Whether `bar` draws anything in `orientation`. */
function drawsIn(bar: DockBar | undefined, orientation: BarOrientation): boolean {
  if (!bar) return false;
  const known = drawsOf(bar);
  let draws = known.get(orientation);
  if (draws === undefined) {
    const out = bar.render(orientation);
    draws = out != null && out !== false;
    known.set(orientation, draws);
  }
  return draws;
}

/** The orientation each placed bar is drawn in where it is now: its dock's, or the one it floats with. */
function orientations(docks: readonly DockSpec[], layout: ToolbarLayout): Map<string, BarOrientation> {
  const at = new Map<string, BarOrientation>();
  for (const dock of docks) for (const row of dockRows(layout, dock.id) ?? []) for (const id of row) at.set(id, isVerticalEdge(dock.edge) ? 'vertical' : 'horizontal');
  for (const [id, place] of floatPlaces(layout, null)) at.set(id, place.orientation);
  return at;
}

/**
 * A bar with its handle, drawn once into the bar's host wherever the bar sits. Memoized, so it redraws only when its
 * bar object, orientation, `movable` or the handlers change, and the dock's re-render on each frame of a drag redraws
 * no bar.
 */
const DockedBar = memo(function DockedBar({ host, bar, orientation, movable, arrows, toggle, handlers, setLeast }: { host: HTMLElement; bar: DockBar; orientation: BarOrientation; movable: boolean; arrows: boolean; toggle: boolean; handlers: DockDrag['handlers']; setLeast: (id: string, px: number | undefined) => void }) {
  useLayoutEffect(() => observeDockHost(host), [host]);
  const value = useMemo(
    () => ({ barId: bar.id, label: bar.label, movable, arrows, toggle, onLeast: (px: number | undefined) => setLeast(bar.id, px), ...(movable ? handlers(bar.id) : {}) }),
    [bar, movable, arrows, toggle, handlers, setLeast],
  );
  return <DockBarContext.Provider value={value}>{bar.render(orientation)}</DockBarContext.Provider>;
});

/** `leasts` with bar `id`'s least length set to `px`, or dropped where `px` is undefined. */
function withLeast(leasts: Readonly<Record<string, number>>, id: string, px: number | undefined): Readonly<Record<string, number>> {
  const { [id]: _, ...rest } = leasts;
  return px === undefined ? rest : { ...rest, [id]: px };
}

/** The least length a squeezed row leaves a bar's slot, so it keeps its only item or its menu button. */
const leastSize = (px: number | undefined) => (px === undefined ? undefined : ({ '--dock-least': `${px}px` } as CSSProperties));

/** The room a lifted bar's slot keeps, so its row holds still under the drag. */
const holdSize = (view: DockDragView) => ({ '--dock-hold-w': `${view.size.w}px`, '--dock-hold-h': `${view.size.h}px` }) as CSSProperties;

/** A dock row, after the mark for a new row a drag would make ahead of it. */
function DockRow({ index, dock, view, children }: { index: number; dock: string; view: DockDragView | null; children: ReactNode }) {
  return (
    <>
      {newRowAt(view, dock) === index && <div className={s.newRow} data-dock-drop="row" />}
      <div className={s.row} data-dock-row={index} data-dock-drop={rowEndAt(view, dock, index)} data-dock-rtl={rowEndAt(view, dock, index) && markRtl(view)}>
        {children}
      </div>
    </>
  );
}

/** The side of bar `id` a drag would drop beside, if any. */
function dropSide(view: DockDragView | null, id: string): 'before' | 'after' | undefined {
  const drop = view?.drop;
  return drop && 'bar' in drop && drop.bar === id ? drop.side : undefined;
}

/** `''` where the drop a drag marks is in a row drawn right to left, which flips the side its mark is drawn on. */
const markRtl = (view: DockDragView | null): '' | undefined => (view?.drop && 'rtl' in view.drop ? '' : undefined);

/** The row index in `dock` a drag would make a new row at, if any. */
function newRowAt(view: DockDragView | null, dock: string): number | undefined {
  const drop = view?.drop;
  return drop && 'dock' in drop && !('at' in drop) && drop.dock === dock ? drop.row : undefined;
}

/** The end of row `row` of `dock` a drag would drop against, where that end has no bars to drop beside. */
function rowEndAt(view: DockDragView | null, dock: string, row: number): 'start' | 'end' | undefined {
  const drop = view?.drop;
  return drop && 'at' in drop && drop.dock === dock && drop.row === row ? drop.at : undefined;
}
