import {
  Lab,
  type LabContribution,
  type LabMenus,
  type StorageAdapter,
  useLabContext,
} from '@weasel-js/labkit';
import type { ConfigSchema } from '@weasel-js/labkit/config';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { CssVarsChrome } from './cssVars/cssVarsChrome';
import { KeysChrome } from './keys/keysChrome';
import { infoItem } from './info/infoItem';
import { issuesSection } from './issues/issuesSection';
import { StoryInfoDialog } from './info/StoryInfoDialog';
import { trackTopLayer } from './captureTopLayer';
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
import { linkedConfig, RouteKnobs } from './RouteKnobs';
import { slotOf, swapFollowing, swapsCrossed } from './routeSwaps';
import { createRouteSync, RouteSyncContext } from './routeSync';
import { StoryTree } from './tree/StoryTree';
import { crossesInPlace, readRoute, readRouteEntry, readRouteParams, type RouteEntry, stampRouteTrial, useRoute } from './useRoute';
import { useWindowEvent } from '@weasel-js/react';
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

/**
 * Shows the story the route names when no trial shows it, once per route, so closing that trial sticks. A history step
 * across in-place swaps this session recorded undoes or redoes each one, in order, in the trial that made it, if that
 * trial is still open. A step across one with no record, as after a reload, goes into the trial the entry it left
 * names, or failing that the trial the previous route was in, so Back returns that trial to its previous story;
 * otherwise the story goes into the focused trial, as a click in the tree does. Only a lab with no trial at all gets
 * a new one: another trial is what Shift-click is for.
 */
function RouteOpener() {
  const lab = useLabContext();
  const [route] = useRoute();
  const handled = useRef<string | null>(null);
  const last = useRef({ route: readRoute(), entry: readRouteEntry() });
  // The entry a history move left, until the effect replays the swaps it crossed. A move between two entries naming
  // one story fires no hashchange, so it is heard here.
  const moved = useRef<RouteEntry | null>(null);
  const [moves, setMoves] = useState(0);
  const left = useRef(readRouteEntry());
  useWindowEvent('popstate', () => {
    moved.current ??= left.current;
    setMoves((n) => n + 1);
  });
  useEffect(() => {
    // The entry arrived at learns the trial its story is now in, so a step over it after a reload finds that trial.
    const arrived = (made: string | null) => {
      if (made === null) return;
      stampRouteTrial(made);
      if (last.current.route === readRoute()) last.current = { ...last.current, entry: readRouteEntry() };
    };
    const entry = readRouteEntry();
    const leaving = moved.current;
    moved.current = null;
    left.current = entry;
    const replays = leaving ? swapsCrossed(leaving, entry) : null;
    const from = last.current;
    if (route !== from.route) last.current = { route, entry };
    // Each trial as the replays leave it, since `lab.trials` is the commit's.
    const shown = lab.trials.map((trial) => ({ id: trial.id, story: trial.instrumentName }));
    const reached = readRoute();
    let replayed: string | null = null;
    for (const { swap, undo } of replays ?? []) {
      const [was, becomes] = undo ? [swap.to, swap.from] : [swap.from, swap.to];
      const trial = shown.find((t) => slotOf(t.id) === swap.slot);
      if (!trial || trial.story !== was || !lab.instruments.some((i) => i.name === becomes)) continue;
      const next = swapFollowing(lab, trial.id, becomes);
      if (next === null) continue;
      Object.assign(trial, { id: next, story: becomes });
      if (becomes === reached) replayed = next;
    }
    arrived(replayed);
    // The URL already names where the move went, though `route` may not until its hashchange: a replay that shows it
    // there settles that route.
    if (replays && reached !== null && shown.some((trial) => trial.story === reached)) handled.current = reached;
    // Until that hashchange `route` is the story just left, which must not be opened again in the focused trial.
    if (route !== reached) return;
    // Leaving every route ends the one handled, so coming back to it (Forward, or the hash typed again) opens it anew.
    if (route === null) {
      handled.current = null;
      return;
    }
    if (handled.current === route || !lab.instruments.some((i) => i.name === route)) return;
    handled.current = route;
    if (shown.some((trial) => trial.story === route)) return;
    const crosses = crossesInPlace(from.entry, last.current.entry);
    const named = crosses ? lab.trials.find((trial) => trial.id === from.entry?.trial && trial.instrumentName === from.route) : undefined;
    const previous = lab.trials.find((trial) => trial.instrumentName === from.route);
    const target =
      named ??
      (previous && crosses ? previous : undefined) ??
      lab.trials.find((trial) => trial.id === lab.focusedTrialId) ??
      lab.trials[0];
    // Opened at the link's knobs and pins, so the story's initializer reads them rather than its defaults.
    const schema = lab.instruments.find((i) => i.name === route)?.config as ConfigSchema<unknown> | undefined;
    const config = schema ? linkedConfig(schema, readRouteParams()) : {};
    const options = Object.keys(config).length > 0 ? { config } : undefined;
    arrived(target ? swapFollowing(lab, target.id, route, options) : lab.addTrial(route, options));
  }, [route, lab, moves]);
  return null;
}

function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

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
function NoStories({ stories }: { stories: readonly string[] }) {
  return (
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
  );
}

/** The workshop page: a labkit `Lab` with a story tree, where each story or index page opens as a trial. */
export function Workshop(props: WorkshopProps) {
  const { index, frameUrl, importers, setup, changes, config, stories = [], storageKey, storage, dependencies } = props;
  const declarations = config?.globals ?? NO_DECLARATIONS;
  const title = config?.title ?? DEFAULT_TITLE;
  useDocumentTitle(title);
  useEffect(() => trackTopLayer(window), []);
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
  // A route no story has gets an instrument of its own, so the trial it would open in says the story is missing.
  const [route] = useRoute();
  const missing = route !== null && !entries.some((entry) => entry.id === route) ? route : null;
  const instruments = useMemo(
    () => (missing === null ? registry.instruments : [...registry.instruments, missingInstrument(missing, declarations)]),
    [registry.instruments, missing, declarations],
  );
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
  if (!first) return <NoStories stories={stories} />;
  return (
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
  );
}
