import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useDepRegistry } from '@weasel-js/routing/react';
import type { DispatchRecord, DispatchTrace, PlacedBy, TraceLogEntry, WalkStep } from '@weasel-js/routing';
import { keyRouteName } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';

/** How many records the log keeps. An older one drops off the bottom. */
const LOG_LIMIT = 5;

const noop = () => {};
const noSubscribe = () => noop;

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

/** One kept record, with a key that stays its own however many records arrive after it. */
interface LogRow {
  key: number;
  record: DispatchRecord;
}

const NO_ROWS: readonly LogRow[] = [];
let nextKey = 0;

// --8<-- [start:dispatch-log]
/** What the log has read of one trace: how far, and the newest records it shows, newest first. */
const matchesOf = createPart((_trace: DispatchTrace) => ({ cursor: 0, rows: NO_ROWS }));

/** Reads what `trace` took in since the last read and keeps the newest records the log shows. An input no binding
 *  matched and nothing handled, such as the press under a click, is dropped as it is read, so any amount of it leaves
 *  the kept records alone. One an open keymap handled with no binding matching, Escape closing it or a key it
 *  swallows, is kept. */
function drain(trace: DispatchTrace): readonly LogRow[] {
  const kept = matchesOf(trace);
  const read = trace.since(kept.cursor);
  kept.cursor = read.cursor;
  const fresh = read.entries.filter(isDispatch).filter(shown).reverse()
    .map((record) => ({ key: nextKey++, record }));
  if (fresh.length > 0) kept.rows = [...fresh, ...kept.rows].slice(0, LOG_LIMIT);
  return kept.rows;
}

/** Keeps `trace`'s matches from now until the returned stop: watching makes it record in any build, not only in
 *  development, and each push is read as it lands, before the ring of 200 can drop it. `onChange` hears every read,
 *  since another collector of the same trace may be the one that took the new rows in. */
function collect(trace: DispatchTrace, onChange?: () => void): () => void {
  const release = trace.watch();
  const update = () => {
    drain(trace);
    onChange?.();
  };
  const stop = trace.subscribe(update);
  update();
  return () => {
    stop();
    release();
  };
}

/** The dispatch trace a lookup from here reaches: a canvas's own from inside it, and the active canvas's from the root.
 *  A canvas publishes its trace as a dep once its dispatcher mounts. */
function useDispatchTrace(): DispatchTrace | null {
  const deps = useDepRegistry();
  return useSyncExternalStore(deps.subscribe ?? noSubscribe, () => deps.get('dispatchTrace') ?? null);
}

/** Rendered inside a canvas, keeps that canvas's matches from mount, while another canvas is active too, so the log
 *  has even the press that makes a canvas active. */
export function WatchTrace() {
  const trace = useDispatchTrace();
  useEffect(() => (trace ? collect(trace) : undefined), [trace]);
  return null;
}

/** Every input the canvas's dispatcher resolved, newest first: each binding that matched it, in rank order, with
 *  why it ranked there and what the walk did with it. From the root it shows the active canvas's. */
export function DispatchLog({ label = 'Dispatches' }: { label?: string }) {
  const trace = useDispatchTrace();
  const subscribe = useCallback((onChange: () => void) => (trace ? collect(trace, onChange) : noop), [trace]);
  const records = useSyncExternalStore(subscribe, () => (trace ? matchesOf(trace).rows : NO_ROWS));
  // --8<-- [end:dispatch-log]
  return (
    // A scroll container with nothing focusable inside: its tab stop is the keyboard's way to scroll it.
    <ol className="stoat-dispatches" aria-label={label} tabIndex={0}>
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
