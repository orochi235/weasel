import { createPointerStore } from '@weasel-js/routing/react';
import { memo, useContext, useRef, useState } from 'react';
import { useStore } from 'zustand/react';
import type { Instrument, InstrumentList } from '../instrument/types';
import { useLabCommands } from '../lab/LabContext';
import { PresentedTransport } from '../lab/PresentedTransport';
import { TrialGuidesContext, useTrialGuides } from '../rulers/trialGuides';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import { useLoupeSwitch } from './loupeSwitch';
import { TrialChrome, type TrialChromeOptions } from './TrialChrome';
import { TrialBodyScope, TrialContexts } from './TrialContexts';
import { TrialMarkOverlays } from './TrialMarkOverlays';
import { createTrialActions } from './TrialScope';
import { TrialStandIn } from './TrialStandIn';
import { TrialBodyShown } from './trialBodies';
import { useKeptMarks } from './useKeptMarks';
import { useTargetCanvas } from './useTargetCanvas';
import { useTrialCamera } from './useTrialCamera';
import { useTrialClock } from './useTrialClock';
import { useTrialConfig } from './useTrialConfig';
import { useTrialDrawing } from './useTrialDrawing';
import { useTrialEdits } from './useTrialEdits';
import { useTrialJob } from './useTrialJob';
import { useTrialTool } from './useTrialTool';

/** Props for `<Trial>`: the trial, and how the lab dresses its chrome. */
export interface TrialProps extends TrialChromeOptions {
  id: string;
}

/** Renders one trial from the lab store: looks up its record and
 *  instrument, and mounts the instrument inside the trial chrome. */
export const Trial = memo(function Trial({ id, ...options }: TrialProps) {
  const lab = useLabCommands();
  const storeCtx = useContext(LabStoreContext);
  if (!storeCtx) throw new Error('[labkit] <Trial> requires <LabStoreProvider>');
  const instruments = useStore(storeCtx.store, (s) => s.instruments) ?? lab.instruments;
  const record = useStore(storeCtx.store, (s) => s.trials.find((w) => w.id === id));
  const instrument = record ? instruments.find((i) => i.name === record.instrumentName) : undefined;
  const kept = useKeptMarks(instrument?.annotations?.storage, id);
  const isLast = useStore(storeCtx.store, (s) => s.trials.length <= 1);
  if (!record)
    return (
      <TrialStandIn id={id} title={id} isLast={isLast} closeBlocked="The lab holds no such trial">
        {`Trial not found: ${id}`}
      </TrialStandIn>
    );
  const closeBlocked = isLast ? 'It is the last trial' : undefined;
  if (!instrument)
    return (
      <TrialStandIn
        id={id}
        title={record.title ?? record.instrumentName}
        isLast={isLast}
        closeBlocked={closeBlocked}
      >
        {`Unknown instrument: ${record.instrumentName}`}
      </TrialStandIn>
    );
  if (!kept.ready)
    return (
      <TrialStandIn
        id={id}
        title={record.title ?? instrument.title ?? instrument.name}
        isLast={isLast}
        closeBlocked={closeBlocked}
        loading
      >
        Loading marks…
      </TrialStandIn>
    );
  return (
    // A new id is another trial: nothing of the last one's runtime carries over, its pending
    // mark save least of all.
    <TrialRuntime
      key={record.id}
      keptMarks={kept.value}
      record={record}
      instrument={instrument}
      instruments={instruments}
      store={storeCtx.store}
      options={options}
    />
  );
});

interface TrialRuntimeProps {
  /** The marks an instrument's own `AnnotationStorage` loaded. */
  keptMarks: unknown;
  record: TrialRecord;
  instrument: Instrument;
  /** The lab's instruments as the store holds them now. */
  instruments: InstrumentList;
  store: LabStore;
  options: TrialChromeOptions;
}

function TrialRuntime({
  keptMarks,
  record,
  instrument,
  instruments,
  store,
  options,
}: TrialRuntimeProps) {
  const trialId = record.id;
  const isLast = useStore(store, (s) => s.trials.length <= 1);
  const [pointer] = useState(createPointerStore);
  const [actions] = useState(createTrialActions);
  const [mount] = useState(() => ({}));
  const canvasHost = useRef<HTMLDivElement | null>(null);

  const { schema, config, marked, reports, reportAuto, over } = useTrialConfig(instrument, record);
  const { loupeSwitch, loupeBindings } = useLoupeSwitch();

  const clock = useTrialClock({ instrument, config, record, store });

  const cam = useTrialCamera({ instrument, store, record, canvasHost });

  const annotationsCap = useLabCommands().marks ? instrument.annotations : undefined;
  const target = useTargetCanvas(instrument, canvasHost);
  const edits = useTrialEdits({
    store,
    record,
    mount,
    canvas: target.canvas,
    instrument,
    schema,
    ...marked,
    keptMarks,
    shownMarks: annotationsCap,
  });
  const { snapshot, writes, mounted } = edits;
  const guides = useTrialGuides(snapshot);

  const tool = useTrialTool(store, instrument, instruments, record);

  const job = useTrialJob({
    store,
    trialId,
    capability: instrument.job,
    config,
    state: record.state,
  });

  const { ctx, body, extraChrome } = useTrialDrawing({
    store,
    instrument,
    record,
    mount,
    config,
    over,
    ...writes,
    reportAuto,
    snapshot,
    cam,
    canvasHost,
    guides,
    keepLayers: target.keep,
    clock,
    toolSlot: tool.slot.trial,
    pointer,
    job,
  });

  return (
    <TrialContexts
      trialId={record.id}
      writes={ctx}
      orbit={cam.orbit}
      instrument={instrument}
      clock={clock.provided}
      root={clock.root}
      annotations={instrument.annotations ? edits.provided : null}
    >
      <TrialChrome
        job={job}
        loupe={loupeBindings}
        guides={guides.offered ? guides : undefined}
        trialId={record.id}
        record={record}
        instrument={instrument}
        isLastTrial={isLast}
        undoBindings={edits.undoBindings}
        writes={writes}
        reported={reports}
        trialChrome={extraChrome}
        {...options}
        toolSlot={tool.slot.chrome}
        actions={actions}
      >
        <TrialBodyScope
          store={store}
          record={record}
          pointer={pointer}
          actions={actions}
          loupeSwitch={loupeSwitch}
          mounted={mounted}
        >
          <TrialGuidesContext.Provider value={guides}>
            {body}
            <TrialBodyShown store={store} trialId={record.id} />
          </TrialGuidesContext.Provider>
        </TrialBodyScope>
        <TrialMarkOverlays
          capability={annotationsCap}
          record={record}
          mount={mount}
          canvas={target.canvas}
          config={marked.config}
          edits={edits}
          activeToolId={tool.labTool}
        />
        <PresentedTransport trialId={record.id} />
      </TrialChrome>
    </TrialContexts>
  );
}
