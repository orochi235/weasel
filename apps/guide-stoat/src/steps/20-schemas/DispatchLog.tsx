import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useDepRegistry } from '@weasel-js/routing/react';
import type { DispatchRecord, DispatchTrace, PlacedBy, TraceLogEntry, WalkStep } from '@weasel-js/routing';
import { keyRouteName } from '@weasel-js/gestures';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';

/** How many records the log keeps. An older one drops off the bottom. */
const LOG_LIMIT = 5;

const noSubscribe = () => () => {};

/** The input a record describes, as a short line: its kind, its key as a route names it ('Space' for ' '),
 *  the physical key where its name differs, and the modifiers held. */
function inputOf({ input }: DispatchRecord): string {
  const mods = (['shift', 'alt', 'ctrl', 'meta'] as const).filter((m) => input.modifiers[m]).map((m) => ` +${m}`);
  const key = input.key !== undefined ? keyRouteName(input.key) : undefined;
  const code = input.code !== key ? input.code : undefined;
  return `${input.eventKind}${key !== undefined ? ` ${key}` : ''}${code !== undefined ? ` (${code})` : ''}${mods.join('')}`;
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

/** Whether the log shows a record: a binding matched its input, or something handled it without one. */
const shown = (r: DispatchRecord) => r.matched.length > 0 || r.outcome === 'handled';

/** What took an input that no binding matched: the gesture in flight, or the open keymap. */
const takerOf = (r: DispatchRecord) => (r.skipped === 'in-flight' ? 'the gesture in flight' : 'the open keymap');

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

/** The dispatch trace a lookup from here reaches: a canvas's own from inside it, and the active canvas's from the root.
 *  A canvas publishes its trace as a dep once its dispatcher mounts. */
function useDispatchTrace(): DispatchTrace | null {
  const deps = useDepRegistry();
  return useSyncExternalStore(deps.subscribe ?? noSubscribe, () => deps.get('dispatchTrace') ?? null);
}

/** Rendered inside a canvas, keeps that canvas's trace recording in any build, not only in development. Each canvas has
 *  one from mount, so the log holds even the input that makes a canvas active. */
export function WatchTrace() {
  const trace = useDispatchTrace();
  useEffect(() => trace?.watch(), [trace]);
  return null;
}

/** Every input the active canvas's dispatcher resolved, newest first: each binding that matched it, in rank order, with
 *  why it ranked there and what the walk did with it. */
export function DispatchLog() {
  const trace = useDispatchTrace();
  const [records, setRecords] = useState<readonly { key: number; record: DispatchRecord }[]>([]);
  const nextKey = useRef(0);
  // How far each canvas's trace has been read, so coming back to one picks up where the log left it.
  const cursors = useRef(new WeakMap<DispatchTrace, number>());
  useEffect(() => {
    if (!trace) return;
    const drain = () => {
      const read = trace.since(cursors.current.get(trace) ?? 0);
      cursors.current.set(trace, read.cursor);
      // An input no binding matched and nothing handled, such as the press under a click, has nothing to show. One an
      // open keymap handled with no binding matching, Escape closing it or a key it swallows, does.
      const fresh = read.entries.filter(isDispatch).filter(shown).reverse()
        .map((record) => ({ key: nextKey.current++, record }));
      if (fresh.length > 0) setRecords((rows) => [...fresh, ...rows].slice(0, LOG_LIMIT));
    };
    const stop = trace.subscribe(drain);
    // The input that made this canvas active is in its trace already.
    drain();
    return stop;
  }, [trace]);
  return (
    // A scroll container with nothing focusable inside: its tab stop is the keyboard's way to scroll it.
    <ol className="stoat-dispatches" aria-label="Dispatches" tabIndex={0}>
      {records.map(({ key, record: r }) => (
        <li key={key}>
          {r.matched.length > 0 ? (
            <>
              <p>
                <code>{inputOf(r)}</code> ran <code>{r.fired ?? 'nothing'}</code>: {r.outcome}
              </p>
              <DataGrid rows={candidatesOf(r)} columns={COLUMNS} rowClassName={droppedClass} />
            </>
          ) : (
            <p>
              <code>{inputOf(r)}</code> was taken by {takerOf(r)}: {r.outcome}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
