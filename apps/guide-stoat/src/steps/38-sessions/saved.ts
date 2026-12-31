import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { readStored } from '@weasel-js/editor';
import { PANES, START_VIEWS, type PaneId, type PaneSessions } from './documents';

/** What a visit keeps of one pane: where its view was, and what its session had selected. Neither is document
 *  content, so neither goes in a file, in the document's history, or in Chapter 32's stored scene. */
export interface PaneState {
  view: View;
  selection: readonly NodeId[];
}

export type SavedPanes = Readonly<Record<PaneId, PaneState>>;
export type PaneViews = Readonly<Record<PaneId, View>>;

/** Where the panes are kept in `localStorage`: a key of their own, which a document's save never writes. */
export const PANES_KEY = 'stoat.sessions.38.panes';

/** A first visit: every view where it opens, and nothing selected. */
const FIRST_VISIT: SavedPanes = {
  left: { view: START_VIEWS.left, selection: [] },
  right: { view: START_VIEWS.right, selection: [] },
  second: { view: START_VIEWS.second, selection: [] },
};

/** A finite number. Anything else throws, and `readStored` sets the entry aside and answers the first visit. */
function finite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`not a finite number: ${String(value)}`);
  return value;
}

/** A string, such as a node id. */
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error(`not a node id: ${String(value)}`);
  return value;
}

/** One pane's entry, read back. A missing part throws as a bad number does. */
function paneFrom(value: unknown): PaneState {
  type Stored = { view: { x: unknown; y: unknown; scale: { x: unknown; y: unknown } }; selection: unknown };
  const { view, selection } = value as Stored;
  if (!Array.isArray(selection)) throw new Error('a pane with no selection');
  return {
    view: { x: finite(view.x), y: finite(view.y), scale: { x: finite(view.scale.x), y: finite(view.scale.y) } },
    selection: (selection as unknown[]).map((id) => asNodeId(text(id))),
  };
}

// --8<-- [start:read-panes]
/** What the last visit kept of each pane, or a first visit's when nothing was kept. */
export function readPanes(): SavedPanes {
  return readStored<SavedPanes>(PANES_KEY, (value) => {
    const saved = value as Readonly<Record<PaneId, unknown>>;
    return { left: paneFrom(saved.left), right: paneFrom(saved.right), second: paneFrom(saved.second) };
  }, () => FIRST_VISIT);
}

/** Puts each pane's selection back in its session. A session keeps only ids its document holds, so a box the
 *  document no longer has is left out. */
export function restoreSelections(sessions: PaneSessions, saved: SavedPanes): void {
  for (const pane of PANES) sessions[pane].setSelection(saved[pane].selection);
}

/** Each pane's view, as the app holds it. */
export function viewsOf(saved: SavedPanes): PaneViews {
  return { left: saved.left.view, right: saved.right.view, second: saved.second.view };
}

/** What to keep of each pane now: its view, and its session's selection. */
export function panesOf(sessions: PaneSessions, views: PaneViews): SavedPanes {
  const pane = (id: PaneId): PaneState => ({ view: views[id], selection: sessions[id].getSelection() });
  return { left: pane('left'), right: pane('right'), second: pane('second') };
}
// --8<-- [end:read-panes]
