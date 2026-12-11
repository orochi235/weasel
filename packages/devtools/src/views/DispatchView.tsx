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
import { followTrace } from '../trace';
import { coalesced } from './coalesced';
import { CoordTable, type CoordEntry } from './CoordTable';
import { sequenced, type Sequenced } from './sequenced';
import { keepEach, TraceTable } from './TraceTable';
import s from './DispatchView.module.css';

type Outcome = 'handled' | 'unhandled';

const POLL_MS = 250;
/** How many records of each outcome the panel keeps, as many as a canvas's own buffer holds. */
const KEEP = 200;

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
  // A new follower reads its ring from the start, with coords off, so what the last one delivered goes.
  const [following, setFollowing] = useState(follower);
  // Keys the table, whose expanded rows are named by seqs a new follower starts over from 0.
  const [generation, setGeneration] = useState(0);
  if (following !== follower) {
    setFollowing(follower);
    setGeneration((g) => g + 1);
    setEntries([]);
    setCoords([]);
    setLive(null);
    setShowCoords(false);
    setError(null);
  }
  const readNow = useRef<() => void>(() => {});
  // Counts presses of Clear, so a read in flight across one drops the records it brings back.
  const clears = useRef(0);

  useEffect(() => {
    let live = true;
    const once = (): Promise<void> => {
      if (!live) return Promise.resolve();
      const clearsAtRead = clears.current;
      return follower.read().then((slice) => {
        if (!live) return;
        const kept = clears.current === clearsAtRead;
        if (kept && slice.entries.length) {
          const read = sequenced(slice.entries as unknown as TraceLogEntry[], slice.cursor);
          setEntries((prev) => keepEach([...prev, ...read], KEEP));
        }
        if (kept && slice.coords?.length) {
          const read = sequenced(slice.coords as unknown as CoordEntry[], slice.coordCursor!);
          setCoords((prev) => [...prev, ...read].slice(-KEEP));
        }
        setLive(slice.live as unknown as DispatchRecord | null);
        setNow(Date.now());
        setError(null);
      }, (err: Error) => { if (live) setError(err.message); });
    };
    const read = coalesced(once);
    readNow.current = read;
    const off = client.onChanged((id, areas) => { if (id === rootId && areas.includes('trace')) read(); });
    return () => { live = false; readNow.current = () => {}; off(); };
  }, [client, rootId, follower]);
  usePoll(() => readNow.current(), POLL_MS, true);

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
          onClick={() => { clears.current++; setEntries([]); setCoords([]); }}
        >
          Clear
        </Button>
        <span className={s.count}>{entries.length} {entries.length === 1 ? 'record' : 'records'}</span>
      </div>
      {error && <p className={s.note} role="alert">{error}</p>}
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
