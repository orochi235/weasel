import type { ReactNode } from 'react';
import { FLOATING_CORNERS, type Corner } from 'windease';
import { setOwn, getOwn } from '@weasel-js/registry';
import type { BarOrientation } from '../Bar';

/** Which edge of a ToolbarDock's container a dock runs along; a left or right dock lays its bars vertically. */
export type DockEdge = 'top' | 'bottom' | 'left' | 'right';

/** A place the host lets toolbars sit. */
export interface DockSpec {
  id: string;
  edge: DockEdge;
  /** A class for the dock's own element, holding its rows: the host's hook for styling one dock. */
  className?: string;
  /**
   * The dock's name in what a keyboard move announces. Unset, it is named by its edge, "top dock", and by its place
   * among the docks on that edge, "top dock 2", where it shares one.
   */
  label?: string;
  /**
   * Carries a row too long for the dock onto further lines, each bar at its full length, rather than squeezing its
   * bars into their menus. A bar too long for a line of its own still squeezes.
   */
  wrap?: boolean;
}

/**
 * A toolbar the host offers, and the docks it may sit in. The bar's own list, not the dock, decides where it may go,
 * and a left or right dock takes it only with `vertical`.
 */
export interface DockBar {
  id: string;
  label: string;
  /** Ids of the docks this bar may sit in; the first is its default. */
  docks: readonly string[];
  /** Whether the bar may float free of every dock. */
  float?: boolean;
  /** Whether the bar may run vertical, which a left or right dock needs of every bar it holds. */
  vertical?: boolean;
  /** The bar as drawn. The dock redraws it only for a new bar object or orientation, so a bar whose content changes is passed anew. */
  render: (orientation: BarOrientation) => ReactNode;
}

/** Where a floating bar sits, and which corner of its container `x` and `y` measure from. */
export interface FloatPlace {
  x: number;
  y: number;
  anchor: Corner | null;
  orientation: BarOrientation;
  /**
   * Where the bar stacks among the floating bars: a higher `z` draws over a lower one, and bars without one stack
   * below those with one, in `floating`'s key order. {@link moveBar} sets it to raise a moved bar.
   */
  z?: number;
}

/**
 * Bars by dock id, as rows of bar ids, plus the bars that float. A row packs its bars against its start, except those
 * listed in `atEnd`, which pack against its far end; a row lists its start bars first, then its end bars.
 */
export interface ToolbarLayout {
  docks: Record<string, string[][]>;
  floating: Record<string, FloatPlace>;
  /** The docked bars that sit at the far end of their row. Absent where none do. */
  atEnd?: string[];
}

/**
 * Where a bar goes: a slot in a dock's row, a new row of its own at `row` with `newRow`, or a floating place. `index`
 * counts the whole row, start and end bars alike; `end` puts the bar among the row's end bars.
 */
export type BarTarget = { dock: string; row: number; index: number; newRow?: boolean; end?: boolean } | { float: FloatPlace };

/** The rows `layout` holds for dock `id`, read as an own key so an id like `constructor` finds none. */
export const dockRows = (layout: ToolbarLayout, id: string): string[][] | undefined =>
  getOwn(layout.docks, id);

/** Where `layout` floats bar `id`, read as an own key. */
export const floatOf = (layout: ToolbarLayout, id: string): FloatPlace | undefined =>
  getOwn(layout.floating, id);

/** `layout`'s floating bars bottom to top: by `z`, those without one first, and in key order where `z` ties. */
export function floatStack(layout: ToolbarLayout): [string, FloatPlace][] {
  return Object.entries(layout.floating).sort(([, a], [, b]) => (a.z === undefined || b.z === undefined ? Number(a.z !== undefined) - Number(b.z !== undefined) : a.z - b.z));
}

/** The `z` that stacks bar `id` over every other floating bar of `layout`; none where no other bar floats. */
function zOnTop(layout: ToolbarLayout, id: string): number | undefined {
  const others = Object.entries(layout.floating).filter(([at]) => at !== id);
  if (!others.length) return undefined;
  const top = Math.max(...others.map(([, p]) => p.z ?? 0));
  const own = floatOf(layout, id)?.z;
  return own !== undefined && own > top ? own : top + 1;
}

/** Whether `layout` sits bar `id` at the far end of its row. */
export const isAtEnd = (layout: ToolbarLayout, id: string): boolean => layout.atEnd?.includes(id) ?? false;

/** How many of `row`'s bars sit at its start: those ahead of its first end bar. */
export const startCount = (layout: ToolbarLayout, row: readonly string[]): number => {
  const first = row.findIndex((id) => isAtEnd(layout, id));
  return first < 0 ? row.length : first;
};

/** `layout`'s rows with each one's start bars ahead of its end bars, each group in its order, and `atEnd` kept only
 *  for docked bars, left out where it is empty. */
function settleEnds(layout: ToolbarLayout, ends: ReadonlySet<string>): ToolbarLayout {
  const docked: string[] = [];
  for (const [dock, rows] of Object.entries(layout.docks)) {
    setOwn(layout.docks, dock, rows.map((r) => [...r.filter((id) => !ends.has(id)), ...r.filter((id) => ends.has(id))]));
    for (const r of rows) for (const id of r) if (ends.has(id)) docked.push(id);
  }
  if (docked.length) layout.atEnd = docked;
  else delete layout.atEnd;
  return layout;
}

/** Whether a dock on `edge` lays its bars vertically. */
export const isVerticalEdge = (edge: DockEdge | undefined): boolean => edge === 'left' || edge === 'right';

/** Whether `bar` may sit in `dock`: the bar lists it, and a left or right dock holds only a bar with `vertical`. */
export function canEnter(bar: DockBar, dock: { id: string; edge: DockEdge }): boolean {
  return bar.docks.includes(dock.id) && (bar.vertical === true || !isVerticalEdge(dock.edge));
}

/**
 * Reconciles a stored layout with the docks and bars the app has now. Every bar ends up
 * placed at most once; unknown ids are dropped, empty rows removed, and a bar that has nowhere
 * valid to sit goes to the end of the last row of its home dock (see {@link homeDock}), among its start bars,
 * or floats at the origin where it has no home dock and may float. A bar with neither is left out.
 * A bar stays at the far end of its row only where the stored layout docked it there.
 * A stored floating place is coerced: a non-finite `x` or `y` becomes 0, an anchor that is
 * not a corner becomes null, a non-finite `z` is dropped, and a bar without `vertical` floats horizontal.
 */
export function resolveLayout(
  docks: readonly DockSpec[],
  bars: readonly DockBar[],
  layout: ToolbarLayout | undefined,
): ToolbarLayout {
  const byId = new Map(bars.map((b) => [b.id, b]));
  const out: ToolbarLayout = { docks: {}, floating: {} };
  for (const d of docks) setOwn(out.docks, d.id, []);
  const placed = new Set<string>();

  for (const d of docks) {
    for (const row of (layout && dockRows(layout, d.id)) ?? []) {
      const kept = row.filter((id) => {
        const bar = byId.get(id);
        if (!bar || placed.has(id) || !canEnter(bar, d)) return false;
        placed.add(id);
        return true;
      });
      if (kept.length) dockRows(out, d.id)!.push(kept);
    }
  }
  const storedDocked = new Set(placed);

  for (const [id, at] of Object.entries(layout?.floating ?? {})) {
    const bar = byId.get(id);
    if (placed.has(id) || !bar?.float) continue;
    placed.add(id);
    setOwn(out.floating, id, {
      x: Number.isFinite(at.x) ? at.x : 0,
      y: Number.isFinite(at.y) ? at.y : 0,
      anchor: (FLOATING_CORNERS as readonly unknown[]).includes(at.anchor) ? at.anchor : null,
      orientation: bar.vertical && at.orientation === 'vertical' ? 'vertical' : 'horizontal',
      ...(Number.isFinite(at.z) ? { z: at.z } : {}),
    });
  }

  for (const bar of bars) {
    if (placed.has(bar.id)) continue;
    placed.add(bar.id);
    const home = homeDock(docks, bar);
    if (home) {
      const rows = dockRows(out, home.id)!;
      if (rows.length) rows[rows.length - 1].push(bar.id);
      else rows.push([bar.id]);
    } else if (bar.float) {
      setOwn(out.floating, bar.id, { x: 0, y: 0, anchor: null, orientation: 'horizontal' });
    }
  }
  return settleEnds(out, new Set((layout?.atEnd ?? []).filter((id) => storedDocked.has(id))));
}

/** The dock a bar goes to when nothing else places it: the first of its own `docks` that exists and it may enter. */
export function homeDock(docks: readonly DockSpec[], bar: DockBar): DockSpec | undefined {
  for (const id of bar.docks) {
    const dock = docks.find((d) => d.id === id);
    if (dock && canEnter(bar, dock)) return dock;
  }
  return undefined;
}

/** Takes a bar out of wherever it sits and places it at `to`, among its row's end bars with `end`. A fractional row
 *  is the row it falls in. A bar floated over others is raised above them by its `z`. Does not check permissions. */
export function moveBar(layout: ToolbarLayout, barId: string, to: BarTarget): ToolbarLayout {
  const rowsOf = (rows: string[][]) => rows.map((r) => r.filter((id) => id !== barId));
  const out: ToolbarLayout = { docks: {}, floating: {} };
  for (const [dock, rows] of Object.entries(layout.docks)) setOwn(out.docks, dock, rowsOf(rows));
  for (const [id, at] of Object.entries(layout.floating)) if (id !== barId) setOwn(out.floating, id, at);

  if ('float' in to) {
    const { z: _, ...place } = to.float;
    const z = zOnTop(layout, barId);
    setOwn(out.floating, barId, z === undefined ? place : { ...place, z });
  } else {
    if (!dockRows(out, to.dock)) setOwn(out.docks, to.dock, []);
    const rows = dockRows(out, to.dock)!;
    const row = Math.max(0, Math.floor(to.row) || 0);
    if (to.newRow) rows.splice(row, 0, [barId]);
    else if (row >= rows.length) rows.push([barId]);
    else rows[row].splice(Math.max(0, to.index), 0, barId);
  }
  for (const [dock, rows] of Object.entries(out.docks)) setOwn(out.docks, dock, rows.filter((r) => r.length));
  const ends = new Set(layout.atEnd ?? []);
  ends.delete(barId);
  if (!('float' in to) && to.end) ends.add(barId);
  return settleEnds(out, ends);
}
