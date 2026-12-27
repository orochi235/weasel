/**
 * The Dispatch tab: the root's trace of resolved inputs and mode switches,
 * what a press at the pointer would do now, and, behind a toggle, the
 * `clientToWorld` conversions. Read through cursors, so each read carries only
 * what is new; polled while open, because the live prediction moves with the
 * pointer and no notice reports that.
 */
import { useState, type ReactElement } from 'react';
import { Button } from '@weasel-js/ui/components/Button';
import { Switch } from '@weasel-js/ui/components/Switch';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import type { DevtoolsViewProps } from '../tabs';
import { CoordTable } from './CoordTable';
import { TraceTable } from './TraceTable';
import { useTraceRecords } from './useTraceRecords';
import s from './DispatchView.module.css';

type Outcome = 'handled' | 'unhandled';

export function DispatchView({ client, rootId }: DevtoolsViewProps): ReactElement {
  // Unhandled inputs are every idle pointer move and every wheel over chrome, so they start hidden.
  const [shown, setShown] = useState<readonly Outcome[]>(['handled']);
  const { entries, coords, live, now, showCoords, toggleCoords, clear, error, clearError, generation } = useTraceRecords({ client, rootId });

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
        {/* Keyed, since its open rows are named by seqs. */}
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
