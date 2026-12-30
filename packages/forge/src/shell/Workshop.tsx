import {
  Lab,
  LabShell,
  type LabContribution,
  type LabMenus,
  type StorageAdapter,
} from '@weasel-js/labkit';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ShellConfig } from '../config';
import { DEFAULT_TITLE } from '../title';
import type { FrameSetup } from '../frame/FrameController';
import type { FrameImporters } from '../frame/mountFrame';
import { type StoryGlobals, stableStringify } from '../protocol/messages';
import { indexEntries } from '../story/indexPages';
import { LibrariesContext, librariesFrom } from '../story/library';
import type { ComponentGraph, IndexEntry } from '../story/types';
import { DependenciesContext } from './dependencies';
import { missingInstrument } from './documentInstrument';
import { A11Y_SECTION } from './a11y/A11yPanel';
import { createCssVarsState, CssVarsStateContext } from './cssVars/cssVarsState';
import { CssVarsChrome } from './cssVars/cssVarsChrome';
import { KeysChrome } from './keys/keysChrome';
import { infoItem } from './info/infoItem';
import { issuesSection } from './issues/issuesSection';
import { StoryInfoDialog } from './info/StoryInfoDialog';
import { trackTopLayer } from './captureTopLayer';
import { trackVideoPosters } from './captureReplaced';
import { createFramePool, type FramePool, FramePoolContext } from './framePool';
import { ForgeLoupe } from './loupe/ForgeLoupe';
import type { Revision } from './loupe/captureContext';
import { LoupeProvider } from './loupe/CaptureInputs';
import { createStoryHosts, StoryHostsContext } from './storyHosts';
import { createTrialFrames, TrialFramesContext } from './trialFrames';
import { RoutePlayhead } from '../timeline/RoutePlayhead';
import { followApp, type GlobalDeclarations, type LabChrome, labGlobals } from './globals';
import { GlobalsToolbar, LabGlobals } from './GlobalsToolbar';
import { GlobalsMenus } from './globalsMenu';
import type { StoryChanges } from './storyChanges';
import { GlobalDeclarationsContext, StoryGlobalsContext, TrialThemeContext } from './StoryGlobalsContext';
import { LAB_DENSITY } from './labDensity';
import { RouteKnobs } from './RouteKnobs';
import { RouteOpener } from './RouteOpener';
import { createRouteSync, RouteSyncContext } from './routeSync';
import { StoryTree } from './tree/StoryTree';
import { readRoute, useRoute } from './useRoute';
import { useStoryRegistry } from './useStoryRegistry';

/** Props for `Workshop`. `index`, `importers` and `dependencies` are what the vite plugin's virtual modules supply. */
export interface WorkshopProps {
  index: readonly IndexEntry[];
  /** The frame document, for the stories `isolate` keeps in one. */
  frameUrl: string;
  /** Story modules by file. Given, stories render in the workshop document; absent, every story renders in a frame. */
  importers?: FrameImporters;
  /** The frame config, applied to each story rendered in the document. */
  setup?: FrameSetup;
  /** Story files edited while the workshop runs; each is loaded again for the stories that had it. */
  changes?: StoryChanges;
  config?: ShellConfig;
  /** The story globs the index was built from, named when it is empty. */
  stories?: readonly string[];
  storageKey?: string;
  storage?: StorageAdapter;
  /** The component graph index pages list dependencies from. */
  dependencies?: ComponentGraph;
  /** The dev server's base, where it takes captures of a story; absent, lenses offer no Pixels source. */
  captureBase?: string;
  /** The dev server's base, where it lists a component's issues; absent, the Issues panel says it is not connected. */
  issuesBase?: string;
  /** Bumped on every story edit, so no lens shows a capture of a story as it was. */
  revision?: Revision;
}

const NO_DECLARATIONS: GlobalDeclarations = {};
/** The chrome a lab with nothing stored opens with, which the lab's globals follow until it reports its own. */
const UNOPENED_CHROME: LabChrome = { mode: 'auto' };

/** What a warm frame holds from the moment it loads: the document, and the index and importers it read. */
interface WarmFrom {
  frameUrl: string;
  indexKey: string;
  importers: FrameImporters | undefined;
}

const sameWarmth = (a: WarmFrom, b: WarmFrom) => a.frameUrl === b.frameUrl && a.indexKey === b.indexKey && a.importers === b.importers;

/**
 * A pool of frames warmed from `from` while `framed`; null otherwise. A story file loaded again through `changes`
 * replaces it, since a warm frame holds the story modules as they were when it loaded, and so does anything new in
 * `from`: null from that render until the new pool stands, so no view in the same commit claims a frame of the old one.
 */
function useFramePool(from: WarmFrom, framed: boolean, changes: StoryChanges | undefined): FramePool | null {
  const { frameUrl, indexKey, importers } = from;
  const [held, setHeld] = useState<{ pool: FramePool; from: WarmFrom } | null>(null);
  const [made, setMade] = useState(0);
  useEffect(() => {
    if (!framed) return;
    const pool = createFramePool(frameUrl);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the frame pool this effect creates
    setHeld({ pool, from: { frameUrl, indexKey, importers } });
    // Disposed as the change is heard, before any view reloading its story can claim one of its frames.
    const off = changes?.subscribe(() => {
      pool.dispose();
      setMade((n) => n + 1);
    });
    return () => {
      off?.();
      pool.dispose();
      setHeld(null);
    };
  }, [frameUrl, indexKey, importers, framed, changes, made]);
  return held && sameWarmth(held.from, from) ? held.pool : null;
}

/** What the workshop shows when the index is empty, naming the globs it was built from. */
function NoStories({ stories, title }: { stories: readonly string[]; title: string }) {
  return (
    <LabShell title={title} documentTitle={title} bar={false}>
      <div className="fg-empty">
        <p className="fg-empty__title">No stories found</p>
        {stories.length > 0 ? (
          <ul className="fg-empty__globs" aria-label="Story globs">
            {stories.map((glob) => (
              <li key={glob}>
                <code>{glob}</code>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </LabShell>
  );
}

/** Supplies an instrument for routes that name a missing story. */
function useRoutedInstruments(
  entries: readonly IndexEntry[],
  instruments: ReturnType<typeof useStoryRegistry>['instruments'],
  declarations: GlobalDeclarations,
) {
  const [route] = useRoute();
  const missing = route !== null && !entries.some((entry) => entry.id === route) ? route : null;
  return useMemo(
    () => missing === null ? instruments : [...instruments, missingInstrument(missing, declarations)],
    [instruments, missing, declarations],
  );
}

/** The workshop page: a labkit `Lab` with a story tree, where each story or index page opens as a trial. */
export function Workshop(props: WorkshopProps) {
  const { index, frameUrl, importers, setup, changes, config, stories = [], storageKey, storage, dependencies } = props;
  const declarations = config?.globals ?? NO_DECLARATIONS;
  const title = config?.title ?? DEFAULT_TITLE;
  useEffect(() => trackTopLayer(window), []);
  useEffect(() => trackVideoPosters(window), []);
  const [cssVars] = useState(createCssVarsState);
  const [frames] = useState(createTrialFrames);
  const [routeSync] = useState(createRouteSync);
  const [hosts] = useState(createStoryHosts);
  // Warm frames are for the stories that render in one: every story when no importers are given, else the isolated.
  const indexKey = useMemo(() => stableStringify(index), [index]);
  const pool = useFramePool({ frameUrl, indexKey, importers }, importers === undefined || index.some((entry) => entry.isolate !== undefined), changes);
  const entries = useMemo(() => [...index, ...indexEntries(index)], [index]);
  const table = config?.libraries;
  const libraries = useMemo(() => librariesFrom(table), [table]);
  const registry = useStoryRegistry(entries, {
    frameUrl,
    globals: declarations,
    libraries,
    hosts,
    ...(importers ? { importers } : {}),
    ...(setup ? { setup } : {}),
  });
  const instruments = useRoutedInstruments(entries, registry.instruments, declarations);
  const reload = registry.reload;
  useEffect(() => changes?.subscribe(reload), [changes, reload]);
  const [labValues, setLabValues] = useState<StoryGlobals>(() =>
    followApp(declarations, labGlobals(declarations, undefined, UNOPENED_CHROME), UNOPENED_CHROME),
  );
  const themeFor = config?.labTheme;
  const labTheme = useMemo(() => themeFor?.(labValues), [themeFor, labValues]);
  const [infoOpen, setInfoOpen] = useState(false);
  const reportLabValues = useCallback(
    (next: StoryGlobals) => setLabValues((prev) => (stableStringify(prev) === stableStringify(next) ? prev : next)),
    [],
  );
  const infoCommand = useMemo(() => infoItem(() => setInfoOpen(true)), []);
  const showsCssVars = config?.cssVars !== false;
  const modeGlobal = config?.loupe?.modeGlobal ?? 'mode';
  const [cssVarsChrome, setCssVarsChrome] = useState<readonly LabContribution[]>([]);
  const [keysChrome, setKeysChrome] = useState<readonly LabContribution[]>([]);
  const labChrome = useMemo<readonly LabContribution[]>(
    () => [
      { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={index} /> },
      ...(showsCssVars ? cssVarsChrome : []),
      A11Y_SECTION,
      issuesSection(index, props.issuesBase),
      ...keysChrome,
      ...(Object.keys(declarations).length > 0
        ? [{ id: 'fg-globals', region: 'header', render: () => <GlobalsToolbar declarations={declarations} /> } as const]
        : []),
      { id: 'fg-info', region: 'header', group: 'story', item: infoCommand },
      { id: 'fg-loupe', region: 'overlay', render: () => <ForgeLoupe declarations={declarations} modeGlobal={modeGlobal} /> },
      ...(config?.labChrome ?? []),
    ],
    [index, props.issuesBase, infoCommand, declarations, showsCssVars, cssVarsChrome, keysChrome, config?.labChrome, modeGlobal],
  );
  const [menus, setMenus] = useState<LabMenus>();
  const first = index[0];
  if (!first) return <NoStories stories={stories} title={title} />;
  return (
    <CssVarsStateContext.Provider value={cssVars}>
    <LibrariesContext.Provider value={libraries}>
    <StoryGlobalsContext.Provider value={labValues}>
    <GlobalDeclarationsContext.Provider value={declarations}>
    <TrialThemeContext.Provider value={config?.trialTheme}>
      <DependenciesContext.Provider value={dependencies ?? null}>
        <FramePoolContext.Provider value={pool}>
          <TrialFramesContext.Provider value={frames}>
            <StoryHostsContext.Provider value={hosts}>
            <LoupeProvider captureBase={props.captureBase} revision={props.revision}>
            <RouteSyncContext.Provider value={routeSync}>
              <Lab
                title={title}
                documentTitle={title}
                density={LAB_DENSITY}
                {...(labTheme ? { theme: labTheme } : {})}
                instruments={instruments}
                opening={[readRoute() ?? first.id]}
                storageKey={storageKey ?? 'weaselforge'}
                {...(storage ? { storage } : {})}
                labChrome={labChrome}
                loupe={false}
                addTrial={false}
                marks={false}
                {...(menus ? { menus } : {})}
                {...(config?.renderers ? { renderers: config.renderers } : {})}
                {...(config?.pages ? { pages: config.pages } : {})}
                {...(config?.path !== undefined ? { path: config.path } : {})}
              >
                <RouteOpener />
                <RouteKnobs instruments={registry.instruments} isReady={registry.isReady} />
                <RoutePlayhead />
                <StoryInfoDialog
                  index={entries}
                  isReady={registry.isReady}
                  open={infoOpen}
                  onOpenChange={setInfoOpen}
                />
                <LabGlobals declarations={declarations} onChange={reportLabValues} />
                <GlobalsMenus declarations={declarations} onMenus={setMenus} />
                {showsCssVars ? <CssVarsChrome onChrome={setCssVarsChrome} /> : null}
                <KeysChrome onChrome={setKeysChrome} />
              </Lab>
            </RouteSyncContext.Provider>
            </LoupeProvider>
            </StoryHostsContext.Provider>
          </TrialFramesContext.Provider>
        </FramePoolContext.Provider>
      </DependenciesContext.Provider>
    </TrialThemeContext.Provider>
    </GlobalDeclarationsContext.Provider>
    </StoryGlobalsContext.Provider>
    </LibrariesContext.Provider>
    </CssVarsStateContext.Provider>
  );
}
