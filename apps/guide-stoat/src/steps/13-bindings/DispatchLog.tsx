import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useDepRegistry, type DispatchRecord, type PlacedBy, type TraceLogEntry, type WalkStep } from '@weasel-js/core';
import { keyRouteName } from '@weasel-js/gestures';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';

/** How many records the log keeps. An older one drops off the bottom. */
const LOG_LIMIT = 5;

const noSubscribe = () => () => {};

/** The input a record describes, as a short line: its kind, its key as a route names it ('Space' for ' '), and
 *  the modifiers held. */
function inputOf({ input }: DispatchRecord): string {
  const mods = (['shift', 'alt', 'ctrl', 'meta'] as const).filter((m) => input.modifiers[m]).map((m) => ` +${m}`);
  return `${input.eventKind}${input.key !== undefined ? ` ${keyRouteName(input.key)}` : ''}${mods.join('')}`;
}

/** Why a candidate sits below the one above it. */
function placedOf(placed: PlacedBy): string {
  return placed.step === 'specificity' ? `specificity (${placed.part})` : placed.step;
}

/** What the walk did with a candidate. */
function walkOf(walk: WalkStep): string {
  return walk.kind === 'declined' ? `declined: ${walk.reason}` : walk.kind;
}

const isDispatch = (entry: TraceLogEntry): entry is DispatchRecord => entry.kind === 'dispatch';

/** One binding that matched an input, as a row of its record's grid. */
interface Candidate {
  id: string;
  action: string;
  routes: string;
  tier: string;
  specificity: string;
  placed: string;
  walk: string;
  /** A filter removed it before ranking. */
  dropped: boolean;
}

/** The grid's columns. None sorts: the rows' order is the dispatcher's ranking, which is what the grid shows. */
const COLUMNS: readonly DataGridColumn<Candidate>[] = [
  { id: 'action', header: 'Action', sortable: false, render: (c) => <code>{c.action}</code> },
  { id: 'routes', header: 'Route', sortable: false, render: (c) => <code>{c.routes}</code> },
  { id: 'tier', header: 'Tier', sortable: false },
  { id: 'specificity', header: 'Specificity', sortable: false, numeric: true },
  { id: 'placed', header: 'Placed by', sortable: false },
  { id: 'walk', header: 'Walk', sortable: false },
];

/** A record's candidates: the ranked ones in rank order, then the ones a filter dropped. */
function candidatesOf(r: DispatchRecord): Candidate[] {
  return [
    ...r.ranked.map(({ candidate: c, placedBy, walk }, i) => ({
      id: `ranked-${i}`, action: c.actionId, routes: c.routes.join(', '), tier: c.scope,
      specificity: c.specificity.join(' '), placed: placedOf(placedBy), walk: walkOf(walk), dropped: false,
    })),
    ...r.dropped.map(({ candidate: c, filter }, i) => ({
      id: `dropped-${i}`, action: c.actionId, routes: c.routes.join(', '), tier: c.scope,
      specificity: c.specificity.join(' '), placed: 'dropped', walk: filter, dropped: true,
    })),
  ];
}

const droppedClass = (c: Candidate) => (c.dropped ? 'stoat-dropped' : undefined);

/** Every input the canvas's dispatcher resolved, newest first: each binding that matched it, in rank order, with
 *  why it ranked there and what the walk did with it. */
// --8<-- [start:dispatch-log]
export function DispatchLog() {
  const deps = useDepRegistry();
  // The canvas publishes its trace as a dep once its dispatcher mounts; the root registry answers from the canvas.
  const trace = useSyncExternalStore(deps.subscribe ?? noSubscribe, () => deps.get('dispatchTrace') ?? null);
  const [records, setRecords] = useState<readonly { key: number; record: DispatchRecord }[]>([]);
  const nextKey = useRef(0);
  useEffect(() => {
    if (!trace) return;
    // A dev build records anyway; watching makes the trace record in any build.
    const release = trace.watch();
    let cursor = trace.since(0).cursor;
    const stop = trace.subscribe(() => {
      const read = trace.since(cursor);
      cursor = read.cursor;
      // An input no binding matched, such as the press under a click, has nothing to show.
      const fresh = read.entries.filter(isDispatch).filter((r) => r.matched.length > 0).reverse()
        .map((record) => ({ key: nextKey.current++, record }));
      if (fresh.length > 0) setRecords((rows) => [...fresh, ...rows].slice(0, LOG_LIMIT));
    });
    return () => {
      stop();
      release();
    };
  }, [trace]);
  // --8<-- [end:dispatch-log]
  return (
    // A scroll container with nothing focusable inside: its tab stop is the keyboard's way to scroll it.
    <ol className="stoat-dispatches" aria-label="Dispatches" tabIndex={0}>
      {records.map(({ key, record: r }) => (
        <li key={key}>
          <p>
            <code>{inputOf(r)}</code> ran <code>{r.fired ?? 'nothing'}</code>: {r.outcome}
          </p>
          <DataGrid rows={candidatesOf(r)} columns={COLUMNS} rowClassName={droppedClass} />
        </li>
      ))}
    </ol>
  );
}
