import { ShellDevtools } from '@weasel-js/devtools/mount';
import { isDev } from '@weasel-js/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from 'zustand/react';
import { useShallow } from 'zustand/react/shallow';
import { useLabMarks } from '../annotations/records/labMarks';
import type { ClockCapability } from '../clock/trialClock';
import { useLabClocks } from '../clock/useLabClocks';
import type { InstrumentList } from '../instrument/types';
import type { LabMode } from '../state/types';
import { useCloseOnUnmount, useOpenOnce, useWarnIgnoredChange } from '../state/useOpenOnce';
import { interstellarTheme } from '../theme/interstellar';
import { useLabFitWarning } from './fitCheck';
import { LabCommands } from './LabCommands';
import { trialIdsOf } from './LabContext';
import { LabPage, LabTheme } from './LabPage';
import { LabProviders } from './LabProviders';
import { LabRuntimeContexts } from './LabRuntimeContexts';
import { LabShell } from './LabShell';
import { useLabChromeAll } from './labChromeAll';
import type { LabBaseProps, LabProps } from './labProps';
import {
  checkStorageKey,
  type OpenedLab,
  openStoredLab,
  openUnstoredLab,
  presentStorageKey,
} from './openLab';
import {
  PresentationCommands,
  type PresentationStart,
  presentationStart,
  useLabPresentation,
} from './presentation';
import { useStoreCommands } from './storeCommands';
import { TriallessPage } from './TriallessPage';
import { TrialWorkspace } from './TrialWorkspace';
import { useTriallessHistory, withInstruments } from './trialless';
import { useDocumentTitle } from './useDocumentTitle';
import { useFocusedTrial } from './useFocusPick';

function LabFallback({
  title,
  mode,
  density,
  theme = interstellarTheme,
  nebula,
  header = true,
  pages,
  path,
}: Pick<
  LabBaseProps,
  'title' | 'mode' | 'density' | 'theme' | 'nebula' | 'header' | 'pages' | 'path'
>) {
  return (
    <LabTheme
      theme={theme}
      mode={mode ?? 'auto'}
      density={density}
      {...(nebula ? { nebula } : {})}
      className="lk-lab"
    >
      <LabShell
        title={title ?? 'Labkit'}
        bar={header}
        mode={mode}
        {...(pages ? { pages } : {})}
        {...(path !== undefined ? { path } : {})}
      >
        {null}
      </LabShell>
    </LabTheme>
  );
}

/** The lab runtime: opens the store, provides it, and renders one trial
 *  per record in a grid. Each trial runs one of `instruments`; with none, the
 *  lab has no trials and renders its `children` as the body. */
export function Lab(given: LabProps) {
  const marker = useRef<HTMLSpanElement | null>(null);
  const [doc, setDocument] = useState<Document | null>(null);
  const attach = useCallback((node: HTMLSpanElement | null) => {
    marker.current = node;
    setDocument(node?.ownerDocument ?? null);
  }, []);
  const search = doc
    ? (doc.defaultView?.location.search ?? '')
    : typeof location === 'undefined'
      ? ''
      : location.search;
  useDocumentTitle(given.documentTitle, doc);
  return (
    <>
      <span hidden ref={attach} />
      <LabInDocument
        key={doc && doc !== globalThis.document ? 'foreign' : 'local'}
        given={given}
        search={search}
        doc={doc ?? globalThis.document}
        marker={marker}
      />
    </>
  );
}

function LabInDocument({
  given,
  search,
  doc,
  marker,
}: {
  given: LabProps;
  search: string;
  doc: Document | undefined;
  marker: React.RefObject<HTMLSpanElement | null>;
}) {
  const props = withInstruments(given);
  const { storageKey, storage, present, still, clock } = props;
  useWarnIgnoredChange('<Lab>', { storageKey, storage, present, still, clock });
  const [start] = useState(() => presentationStart(present, still, search));
  // What the store opens on, read at mount: a change while it loads reaches LabRuntime as a change.
  const [mounted] = useState<MountedProps>(() => ({ clock, mode: props.mode }));
  if (isDev() && props.seed && !start.presenting) {
    warnSeedIgnored();
  }
  const seed = start.presenting ? (props.seed ?? {}) : undefined;
  // A still is the seed and nothing else, whoever's browser takes it. Unstored, the lab holds nothing
  // to load, so it is built at once and renders on the first pass.
  const [unstored] = useState(() => {
    checkStorageKey(storageKey);
    return storageKey === undefined || start.still ? openUnstoredLab(props, seed) : null;
  });
  useCloseOnUnmount(unstored);
  const stored = useOpenOnce<OpenedLab>(
    unstored || storageKey === undefined
      ? null
      : () => {
          // A foreign mount may flush this effect before replacing the provisional instance.
          if (marker.current?.ownerDocument !== doc) return openUnstoredLab(props, seed);
          return openStoredLab(
            props,
            start.presenting ? presentStorageKey(storageKey) : storageKey,
            storage,
            seed,
          );
        },
  );
  const opened = unstored ?? stored;
  if (!opened) {
    if (props.fallback !== undefined) return props.fallback;
    // An embed shows nothing until its trial is ready, never the lab's shell.
    if (start.presenting) return null;
    return (
      <LabFallback
        title={props.title}
        mode={props.mode}
        density={props.density}
        {...(props.theme ? { theme: props.theme } : {})}
        {...(props.nebula ? { nebula: props.nebula } : {})}
        {...(props.header !== undefined ? { header: props.header } : {})}
        pages={props.pages}
        path={props.path}
      />
    );
  }
  return (
    <ShellDevtools devtools={props.devtools}>
      <LabRuntime {...props} mounted={mounted} opened={opened} start={start} />
    </ShellDevtools>
  );
}

/** The props the store opens on, as `<Lab>` mounted with them. */
interface MountedProps {
  clock: ClockCapability | undefined;
  mode: LabMode | undefined;
}

let seedWarned = false;
function warnSeedIgnored(): void {
  if (seedWarned) return;
  seedWarned = true;
  console.warn('[labkit] <Lab> reads `seed` only when it starts presenting; it is ignored here');
}

/** Holds the store to `<Lab>`'s props: its instruments always, and its color mode whenever `mode` is given and
 *  changes. */
function useHeldProps(
  store: OpenedLab['store'],
  instruments: InstrumentList,
  mode: LabMode | undefined,
  openedMode: LabMode | undefined,
): void {
  // The store opened against the list <Lab> mounted with; a later list reaches
  // it here, before paint.
  useLayoutEffect(() => {
    store.getState().setInstruments(instruments);
  }, [instruments, store]);
  // The store opened at the mode <Lab> mounted with, or at a stored lab's own; only a later change switches it.
  const held = useRef(openedMode);
  useEffect(() => {
    if (mode === held.current) return;
    held.current = mode;
    if (mode && mode !== store.getState().mode) store.getState().setMode(mode);
  }, [mode, store]);
}

function LabRuntime({
  instruments,
  mode,
  clock: _clock,
  // `<Lab>` claims the title itself, above its fallbacks.
  documentTitle: _documentTitle,
  chrome,
  labChrome,
  loupe,
  suppress,
  hide,
  sidebar,
  expandOnDoubleClick = false,
  addTrial,
  marks = true,
  contextMenus,
  tools,
  configRules,
  renderers,
  over,
  gestures,
  transport = true,
  messages = true,
  children,
  opened,
  mounted,
  start,
  ...page
}: ReturnType<typeof withInstruments> & {
  opened: OpenedLab;
  mounted: MountedProps;
  start: PresentationStart;
}) {
  const { store } = opened;
  useHeldProps(store, instruments, mode, mounted.mode);

  const trialIds = useStore(store, useShallow(trialIdsOf));
  const clocks = useLabClocks(mounted.clock, opened.records);
  const modeValue = useStore(store, (s) => s.mode);
  const trialless = instruments.length === 0;
  const lone = useTriallessHistory(trialless, labChrome);

  const [labBody, setLabBody] = useState<HTMLDivElement | null>(null);
  useLabFitWarning(labBody);

  const { focusedTrialId, focus, focusedNow } = useFocusedTrial(labBody, store, trialIds);
  const options = { transport, messages };
  const presentation = useLabPresentation(
    start,
    focusedTrialId,
    focusedNow,
    labBody,
    clocks,
    store,
    options,
  );

  const labMarks = useLabMarks(opened.records, marks);
  const chromeAll = useLabChromeAll({
    instruments,
    marks: labMarks.shown,
    tools,
    labChrome: lone.labChrome,
    loupe,
  });

  const commands = useStoreCommands(store, {
    instruments,
    clocks,
    focusedTrialId,
    focusedNow,
    focus,
    configRules,
    renderers,
    marks: labMarks,
  });
  const addsTrial = !trialless && (addTrial ?? true);

  return (
    <LabProviders
      store={store}
      commands={commands}
      contextMenus={presentation.active ? undefined : contextMenus}
      over={over}
      root={labBody?.closest('.lk-lab') ?? null}
    >
      <LabCommands contributions={chromeAll.all} addTrial={addsTrial} root={labBody} />
      <PresentationCommands presentation={presentation} />
      <LabRuntimeContexts
        records={opened.records}
        marks={opened.marks}
        presentation={presentation}
        gestures={gestures ?? null}
        clocks={clocks}
      >
        <LabPage
          {...page}
          mode={modeValue}
          presentation={presentation}
          chromeAll={chromeAll}
          addTrial={addsTrial}
          trialless={trialless}
          barChildren={children}
          bodyRef={setLabBody}
        >
          {trialless ? (
            <TriallessPage lone={lone}>{children}</TriallessPage>
          ) : (
            <TrialWorkspace
              store={store}
              ids={trialIds}
              expandOnDoubleClick={expandOnDoubleClick}
              trialOptions={{ chrome, suppress, hide, sidebar }}
            />
          )}
        </LabPage>
      </LabRuntimeContexts>
    </LabProviders>
  );
}
