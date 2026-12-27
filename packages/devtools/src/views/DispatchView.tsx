/**
 * The Dispatch tab: the root's trace of resolved inputs and mode switches,
 * what a press at the pointer would do now, and, behind a toggle, the
 * `clientToWorld` conversions. Read through cursors, so each read carries only
 * what is new; polled while open, because the live prediction moves with the
 * pointer and no notice reports that.
 */
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import type { DispatchRecord, TraceLogEntry } from '@weasel-js/core/routing';
import { Button } from '@weasel-js/ui/components/Button';
import { Switch } from '@weasel-js/ui/components/Switch';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { usePoll } from '../hooks';
import type { DevtoolsViewProps } from '../tabs';
import { followTrace, type TraceFollower } from '../trace';
import { coalesced } from './coalesced';
import { CoordTable, type CoordEntry } from './CoordTable';
import { sequenced, type Sequenced } from './sequenced';
import { keepEach, TraceTable } from './TraceTable';
import s from './DispatchView.module.css';

type Outcome = 'handled' | 'unhandled';

const POLL_MS = 250;
/** How many records of each outcome the panel keeps, as many as a canvas's own buffer holds. */
const KEEP = 200;

/** The follower the mounted view reads, and the seqs its last Clear cut the trace and coord records at. */
interface Following { readonly follower: TraceFollower; trace: number; coords: number }

export function DispatchView({ client, rootId }: DevtoolsViewProps): ReactElement {
  const follower = useMemo(() => followTrace(client, rootId), [client, rootId]);
  const [entries, setEntries] = useState<Sequenced<TraceLogEntry>[]>([]);
  const [coords, setCoords] = useState<Sequenced<CoordEntry>[]>([]);
  const [live, setLive] = useState<DispatchRecord | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Unhandled inputs are every idle pointer move and every wheel over chrome, so they start hidden.
  const [shown, setShown] = useState<readonly Outcome[]>(['handled']);
  const [showCoords, setShowCoords] = useState(false);

  const [error, setError] = useState<string | null>(null);
  // Apart from a read's error, which the next read that succeeds takes away.
  const [clearError, setClearError] = useState<string | null>(null);
  // A new follower reads its ring from the start, with coords off, so what the last one delivered goes.
  const [shownFor, setShownFor] = useState(follower);
  // Keys the table, whose expanded rows are named by seqs a new follower starts over from 0.
  const [generation, setGeneration] = useState(0);
  if (shownFor !== follower) {
    setShownFor(follower);
    setGeneration((g) => g + 1);
    setEntries([]);
    setCoords([]);
    setLive(null);
    setShowCoords(false);
    setError(null);
    setClearError(null);
  }
  const readNow = useRef<() => void>(() => {});
  const following = useRef<Following | null>(null);

  useEffect(() => {
    const mine: Following = { follower, trace: 0, coords: 0 };
    following.current = mine;
    const live = (): boolean => following.current === mine;
    const once = (): Promise<void> => {
      if (!live()) return Promise.resolve();
      return follower.read().then((slice) => {
        if (!live()) return;
        const read = sequenced(slice.entries as unknown as TraceLogEntry[], slice.cursor).filter((e) => e.seq >= mine.trace);
        if (read.length) setEntries((prev) => keepEach([...prev, ...read], KEEP));
        if (slice.coords?.length) {
          const coordRead = sequenced(slice.coords as unknown as CoordEntry[], slice.coordCursor!).filter((e) => e.seq >= mine.coords);
          if (coordRead.length) setCoords((prev) => [...prev, ...coordRead].slice(-KEEP));
        }
        setLive(slice.live as unknown as DispatchRecord | null);
        setNow(Date.now());
        setError(null);
      }, (err: Error) => { if (live()) setError(err.message); });
    };
    const read = coalesced(once);
    readNow.current = read;
    const off = client.onChanged((id, areas) => { if (id === rootId && areas.includes('trace')) read(); });
    return () => { following.current = null; readNow.current = () => {}; off(); };
  }, [client, rootId, follower]);
  usePoll(() => readNow.current(), POLL_MS, true);

  // Clear cuts at a place in the canvas's rings, asked of the canvas when it is pressed. The cut is made when the answer
  // arrives, on the rows shown then and on every slice after, so input made since the press stays.
  const clear = (): void => {
    const mine = following.current;
    if (!mine) return;
    setClearError(null);
    mine.follower.tail().then(
      ({ cursor, coordCursor }) => {
        if (following.current !== mine) return;
        mine.trace = Math.max(mine.trace, cursor);
        mine.coords = Math.max(mine.coords, coordCursor);
        const { trace, coords: coordsFrom } = mine;
        setEntries((prev) => prev.filter((e) => e.seq >= trace));
        setCoords((prev) => prev.filter((e) => e.seq >= coordsFrom));
      },
      (err: Error) => { if (following.current === mine) setClearError(err.message); },
    );
  };

  const toggleCoords = (on: boolean): void => {
    follower.setCoords(on);
    setShowCoords(on);
    if (!on) setCoords([]);
  };

  return (
    <div className={s.dispatch}>
      <div className={s.toolbar}>
        <SegmentedBar<Outcome>
          mode="multiple"
          variant="minimal"
          size="sm"
          aria-label="Outcome filters"
          sweep
          items={[
            { value: 'handled', label: 'handled', tooltip: 'Show handled inputs and mode switches' },
            { value: 'unhandled', label: 'unhandled', tooltip: 'Show inputs nothing handled' },
          ]}
          value={shown}
          onChange={(next) => setShown(next)}
        />
        <Switch isSelected={showCoords} onChange={toggleCoords}>coords</Switch>
        <Button
          size="sm"
          variant="ghost"
          disabled={entries.length === 0 && coords.length === 0}
          onClick={clear}
        >
          Clear
        </Button>
        <span className={s.count}>{entries.length} {entries.length === 1 ? 'record' : 'records'}</span>
      </div>
      {error && <p className={s.note} role="alert">{error}</p>}
      {clearError && <p className={s.note} role="alert">Could not clear: {clearError}</p>}
      <div className={s.body}>
        <TraceTable key={generation}
          entries={entries}
          live={live}
          now={now}
          showHandled={shown.includes('handled')}
          showUnhandled={shown.includes('unhandled')}
          empty={entries.length > 0
            ? 'Every record is hidden by the filters above.'
            : 'No input yet. Use the canvas to fill the trace.'}
        />
        {showCoords && <CoordTable entries={coords} now={now} />}
      </div>
    </div>
  );
}
