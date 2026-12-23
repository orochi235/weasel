/**
 * The page side's way onto a canvas: a contribution whose `attach` registers
 * the canvas with the devtools hook, installing the hook first. A canvas that
 * never takes it keeps no root, no history record and no coord trace.
 */
import { DEBUG_FEATURES } from '@weasel-js/core';
import type {
  CanvasExtensionApi, CanvasInspection, ContributionDepReader, CoordTraceEntry, DebugFlags, Scene, SurfaceContribution,
} from '@weasel-js/core';
import { createDispatchTrace, createTraceRing } from '@weasel-js/routing';
import { installDevtoolsHook, type WeaselDevtoolsHook } from './hook';
import { followRing, followTrace } from './followRing';
import { subscribeCanvas, subscribeCanvasInfo } from './canvasSubscribe';
import { createInspectionHandoff, type InspectionHandoff } from './inspectionHandoff';
import { recordHistory } from './history';
import type { DevtoolsHistoryRecord, DevtoolsOverlays } from './protocol';
import { describeRegistry } from './registry';
import { createDevtoolsRoot, type DevtoolsRoot, type DevtoolsRootSource } from './root';

/** The name a panel lists `el`'s canvas under: its own `aria-label` or id, the nearest `<DevtoolsLabel>`'s
 *  value (`framed`), then the nearest labeled ancestor's `aria-label`. */
function labelOf(el: HTMLElement | null, framed: string | null | undefined): string {
  return el?.getAttribute('aria-label') || el?.id || framed
    || el?.parentElement?.closest('[aria-label]')?.getAttribute('aria-label') || '';
}

/** A canvas with a 3D camera is 3D, empty or not; failing one, its first root node's pose says. */
function dimensionOf(scene: Scene<unknown, string, unknown> | null, deps: ContributionDepReader): '2d' | '3d' {
  // `camera3d` is kernel3d's dep, which core's dep names know only where kernel3d is loaded.
  if ((deps.get as (name: string) => unknown)('camera3d')) return '3d';
  const first = scene?.roots[0];
  const pose = first ? scene?.get(first)?.pose : undefined;
  return typeof (pose as { position?: { z?: unknown } } | undefined)?.position?.z === 'number' ? '3d' : '2d';
}

/** The debug flags a panel's override lays over the canvas: its feature flags, never another `DebugFlags` key. */
function overrideFlags(o: { overlays: DevtoolsOverlays; highlight: readonly string[] }): DebugFlags {
  const flags: DebugFlags = {};
  for (const f of DEBUG_FEATURES) if (typeof o.overlays[f] === 'boolean') flags[f] = o.overlays[f];
  if (o.highlight.length) flags.highlight = o.highlight;
  return flags;
}

/** What a canvas reads before its dispatcher, or its inspection, has published its own. */
const NO_TRACE = createDispatchTrace(1, false);
const NO_COORDS = createTraceRing<CoordTraceEntry>(1, false);
const NO_PROBES: ReadonlyMap<string, () => unknown> = new Map();

/** The panel override a root holds, laid over whichever inspection is bound and taken off one that is replaced. */
function holdOverride(handoff: InspectionHandoff) {
  let held: DebugFlags | null = null;
  let laidOn: CanvasInspection | null = null;
  const offBind = handoff.attach((i) => {
    if (held) {
      i.setDebugOverride(held);
      laidOn = i;
    }
    return () => {
      if (laidOn !== i) return;
      laidOn = null;
      i.setDebugOverride(null);
    };
  });
  return {
    set(flags: DebugFlags | null): void {
      handoff.sync();
      held = flags;
      const i = handoff.current();
      if (!i) return;
      i.setDebugOverride(flags);
      laidOn = flags ? i : null;
    },
    stop: offBind,
  };
}

/** The scene's history steps, each scene's in a ring of its own, so a swapped scene's steps never sit beside the new
 *  one's position. */
function sceneHistory(scene: () => Scene<unknown, string, unknown> | null) {
  let historyRing = createTraceRing<DevtoolsHistoryRecord>();
  const history = followRing<DevtoolsHistoryRecord>(() => historyRing);
  let recorded: Scene<unknown, string, unknown> | null = null;
  let stopRecording: (() => void) | null = null;
  let count = 0;
  const follow = (): void => {
    const s = scene();
    if (s === recorded) return;
    count++;
    stopRecording?.();
    if (recorded) {
      historyRing = createTraceRing<DevtoolsHistoryRecord>();
      history.sync();
    }
    recorded = s;
    stopRecording = s ? recordHistory(s.history, historyRing) : null;
  };
  follow();
  return {
    history,
    follow,
    scene: (): number => {
      follow();
      return count;
    },
    stop: () => stopRecording?.(),
  };
}

/** The root over one canvas, read through its api and deps. Its history ring follows the canvas's scene. */
export function canvasRoot(api: CanvasExtensionApi, deps: ContributionDepReader): { root: DevtoolsRoot; stop(): void } {
  const handoff = createInspectionHandoff(deps);
  const inspection = (): CanvasInspection | undefined => deps.get('inspection');
  const scene = (): Scene<unknown, string, unknown> | null => deps.get('scene') ?? null;
  const { history, follow: followHistory, scene: historyScene, stop: stopHistory } = sceneHistory(scene);
  const trace = followTrace(() => deps.get('dispatchTrace') ?? NO_TRACE);
  const coords = followRing<CoordTraceEntry>(() => inspection()?.coords() ?? NO_COORDS);
  const override = holdOverride(handoff);
  const dimension = (): '2d' | '3d' => dimensionOf(scene(), deps);
  const source: DevtoolsRootSource = {
    label: () => labelOf(api.element, inspection()?.label()),
    get dimension() { return dimension(); },
    scene,
    selection: () => (deps.get('selection')?.current as readonly string[] | undefined) ?? [],
    select: (ids) => deps.get('selection')?.set([...ids] as never),
    view: () => api.getView(),
    activeTool: () => inspection()?.tools().active ?? null,
    tools: () => Object.keys(inspection()?.tools().registry ?? {}),
    setTool: (id) => inspection()?.tools().setActive(id),
    trace,
    coords,
    frame: () => api.getDebug()?.snapshot().frame ?? null,
    overlays: () => inspection()?.debug() ?? null,
    setOverride: (o) => override.set(o && overrideFlags(o)),
    registry() {
      const i = inspection();
      if (!i) throw new Error('this canvas offers no inspection');
      const actions = i.actions();
      return describeRegistry({
        tools: i.tools(), contributions: i.contributions(), actions, deps: i.deps(),
        ...(actions ? { overrides: actions.bindingOverrides() } : {}),
        routingKinds: i.routingKinds(),
      });
    },
    subscribe: (listener) => subscribeCanvas(api, handoff, listener),
    subscribeInfo: (listener) => subscribeCanvasInfo(api, handoff, deps, { scene, dimension }, listener),
    history,
    historyScene,
    get probes() { return inspection()?.probes ?? NO_PROBES; },
  };
  const root = createDevtoolsRoot(source);
  // A dispatcher republishes `dispatchTrace` when its trace changes; the registry says so. Each ring moves only once
  // something has read it, so syncing the coords never makes a coord trace nobody asked for.
  const offInspection = handoff.attach((i) => {
    const offScene = i.subscribe((change) => { if (change === 'scene') followHistory(); });
    const offDeps = deps.subscribe ? undefined : i.deps().subscribe?.(() => trace.sync());
    return () => { offScene(); offDeps?.(); };
  }, () => {
    followHistory();
    trace.sync();
    coords.sync();
  });
  const offDeps = deps.subscribe?.(() => trace.sync());
  return {
    root,
    stop: () => {
      offInspection();
      override.stop();
      handoff.stop();
      offDeps?.();
      stopHistory();
    },
  };
}

/** Register the canvas behind `api` with `hook`. Returns the removal. */
export function attachDevtools(
  api: CanvasExtensionApi,
  deps: ContributionDepReader,
  hook: WeaselDevtoolsHook | null = installDevtoolsHook(),
): () => void {
  if (!hook) return () => {};
  const { root, stop } = canvasRoot(api, deps);
  const unregister = hook.register(root);
  return () => { unregister(); stop(); };
}

/**
 * Puts each canvas that takes it in a devtools panel's view: installs the
 * devtools hook on `window.__weaselDevtools__` and registers the canvas with
 * it. Hand it to every canvas with `<AmbientContributionsProvider
 * contributions={[devtools]}>`, or to one with `<SceneCanvas ambient>`.
 */
export const devtools: SurfaceContribution = {
  id: 'devtools', eligibility: { always: true }, attach: (api, deps) => attachDevtools(api, deps),
};
