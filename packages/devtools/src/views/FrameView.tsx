/**
 * The Frame tab: what the last paint cost, overall and per render layer. The
 * canvas measures only while its `fps` overlay is on and announces nothing, so
 * this polls while the tab is open: the overlay always, the frame while it is on.
 */
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useLatest } from '@weasel-js/react';
import type { FrameStats } from '@weasel-js/core';
import type { SerializedValue } from '../protocol';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { DetailList, DetailRow } from '@weasel-js/ui/components/DetailList';
import { Switch } from '@weasel-js/ui/components/Switch';
import { REREAD_MS, usePoll } from '../hooks';
import type { DevtoolsViewProps } from '../tabs';
import { useSteeredState } from './useSteeredState';
import { ValueView } from './ValueView';
import { coalesced } from './coalesced';
import s from './FrameView.module.css';

const isFrameStats = (v: SerializedValue): v is SerializedValue & FrameStats =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && typeof v.paintMs === 'number' && Array.isArray(v.layers);

const ms = (n: number): string => n.toFixed(2);

type LayerRow = FrameStats['layers'][number];

const COLUMNS: readonly DataGridColumn<LayerRow>[] = [
  { id: 'id', header: 'Layer', sortable: false, render: (r) => r.id },
  { id: 'calls', header: 'Draw calls', sortable: false, numeric: true, render: (r) => r.drawCalls },
  { id: 'ms', header: 'CPU ms', sortable: false, numeric: true, render: (r) => ms(r.ms) },
];

/** A `get-frame` answer, and the polling run it was read in. */
interface FrameRead { run: number; value: SerializedValue; error: string | null }

/** What a polling run is: a new one starts with each of these changing. */
interface RunKey { client: DevtoolsViewProps['client']; rootId: string; fps: boolean; steered: boolean }

export function FrameView({ client, rootId }: DevtoolsViewProps): ReactElement {
  const { state, overlays, setOverlays } = useSteeredState(client, rootId, []);
  const fps = state.data?.snapshot.overlays.fps === true;
  // One polling run per client and root, per stretch of the overlay being on as the page reports it, and per press of
  // the switch, so a frame read in one run is never shown in another: not after the overlay turns off and on between
  // two of the page's snapshots, nor from a connection since replaced.
  const steered = overlays.includes('fps');
  const [run, setRun] = useState<RunKey & { id: number }>({ client, rootId, fps, steered, id: 0 });
  if (run.client !== client || run.rootId !== rootId || run.fps !== fps || run.steered !== steered) {
    setRun({ client, rootId, fps, steered, id: run.id + 1 });
  }
  const [read, setRead] = useState<FrameRead | null>(null);
  const runId = useLatest(run.id);
  const polling = useLatest(fps);
  const frameReader = useMemo(() => {
    let retired = false;
    const read = coalesced(() => {
      // A read queued behind a slow one starts only while this client's polling still runs.
      if (retired || !polling.current) return Promise.resolve();
      const at = runId.current;
      const keep = (next: FrameRead): void => { if (!retired && runId.current === at) setRead(next); };
      return client.request(rootId, { type: 'get-frame' }).then(
        (value) => keep({ run: at, value, error: null }),
        (err: Error) => keep({ run: at, value: null, error: err.message }),
      );
    });
    // Live while mounted; StrictMode's replay retires it and starts it again.
    const start = (): (() => void) => {
      retired = false;
      return () => { retired = true; };
    };
    return { read, start };
  }, [client, rootId, runId, polling]);
  useEffect(frameReader.start, [frameReader]);
  usePoll(frameReader.read, REREAD_MS, fps);
  const current = read?.run === run.id ? read : null;
  const frame = current?.value ?? null;

  const setFps = (on: boolean): void => {
    setOverlays(on ? [...overlays, 'fps'] : overlays.filter((flag) => flag !== 'fps'));
  };

  if (state.error) return <p className={s.note}>{state.error}</p>;

  return (
    <div className={s.frame}>
      <Switch isSelected={overlays.includes('fps')} onChange={setFps} disabled={!state.data}>fps overlay</Switch>
      {!fps ? (
        <p className={s.note}>The canvas measures its paints only while the fps overlay is on.</p>
      ) : isFrameStats(frame) ? (
        <>
          <DetailList layout="inline" values="figures">
            <DetailRow label="CPU ms">{ms(frame.paintMs)}</DetailRow>
            <DetailRow label="Draw calls">{frame.drawCalls}</DetailRow>
          </DetailList>
          <DataGrid className={s.layers} rows={frame.layers.map((l) => ({ ...l }))} columns={COLUMNS} empty="No layers painted." />
        </>
      ) : current?.error ? (
        <p className={s.note}>{current.error}</p>
      ) : frame === null ? (
        <p className={s.note}>No paint measured yet.</p>
      ) : (
        <ValueView value={frame} label="Frame" />
      )}
    </div>
  );
}
