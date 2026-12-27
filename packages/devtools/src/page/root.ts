/**
 * A root: what one mounted `<SceneCanvas>` exposes to the devtools hook. The
 * canvas supplies live getters; the root adds change versions.
 */
import { createEmitter } from '@weasel-js/registry';
import type { DispatchTrace, TraceRing } from '@weasel-js/routing';
import type { CoordTraceEntry, DebugFlags, Scene } from '@weasel-js/core';
import type {
  DevtoolsArea, DevtoolsHistoryRecord, DevtoolsOverlays, DevtoolsRegistry, DevtoolsRootInfo,
} from './protocol';
import { runAll } from './teardown';

/** What a canvas hands {@link createDevtoolsRoot}. Every getter reads the latest committed value. */
export interface DevtoolsRootSource {
  label(): string;
  readonly dimension: '2d' | '3d';
  scene(): Scene<unknown, string, unknown> | null;
  selection(): readonly string[];
  select(ids: readonly string[]): void;
  view(): unknown;
  activeTool(): string | null;
  tools(): readonly string[];
  setTool(id: string | null): void;
  trace: DispatchTrace;
  coords: TraceRing<CoordTraceEntry>;
  /** The debug sink's stats for the last paint, or null while the frame panel is off. */
  frame(): unknown;
  /** The debug overlay config in effect, or null when the overlay is off. */
  overlays(): DebugFlags | null;
  /** Lay the panel's overlay flags and highlight over the canvas's own `debug`; null drops them. */
  setOverride(override: { overlays: DevtoolsOverlays; highlight: readonly string[] } | null): void;
  /** What the canvas has registered, described when asked. Absent, `get-registry` is refused. */
  registry?(): DevtoolsRegistry;
  /** Hear the changes the source reports itself, by area, while something listens to the root. Returns the unsubscribe. */
  subscribe?(listener: (area: DevtoolsArea) => void): () => void;
  /** Hear that what `label` or `dimension` reads may have changed. Returns the unsubscribe. */
  subscribeInfo?(listener: () => void): () => void;
  /** Name-keyed values `get-state` reads. */
  probes?: ReadonlyMap<string, () => unknown>;
  /** The scene's history steps. Absent, `get-history` is refused. */
  history?: TraceRing<DevtoolsHistoryRecord>;
  /** Which scene `history` holds the steps of now: a count that moves on each scene swap. */
  historyScene?(): number;
}

/** One canvas as the devtools hook holds it. */
export interface DevtoolsRoot {
  readonly id: string;
  readonly source: DevtoolsRootSource;
  info(): DevtoolsRootInfo;
  /** Name-keyed probes: the source's, which the test hook's `registerProbe` writes. */
  readonly probes: ReadonlyMap<string, () => unknown>;
  version(area: DevtoolsArea): number;
  /** Say that `area` changed. The scene and the trace say so themselves while anything listens. */
  notify(area: DevtoolsArea): void;
  /** Hear each change, with the area. Returns the unsubscribe. */
  subscribe(listener: (area: DevtoolsArea) => void): () => void;
  /** Hear that {@link DevtoolsRoot.info} may answer differently. Returns the unsubscribe. */
  subscribeInfo(listener: () => void): () => void;
}

let nextId = 1;
const NO_PROBES: ReadonlyMap<string, () => unknown> = new Map();

/** A root over `source`, with a fresh page-unique id. */
export function createDevtoolsRoot(source: DevtoolsRootSource): DevtoolsRoot {
  const id = `root-${nextId++}`;
  const versions: Record<DevtoolsArea, number> = {
    scene: 0, selection: 0, view: 0, tool: 0, trace: 0, registry: 0, history: 0,
  };
  const listeners = createEmitter<[area: DevtoolsArea]>();
  const bump = (area: DevtoolsArea): void => {
    versions[area]++;
    listeners.emit(area);
  };
  const notify = (area: DevtoolsArea): void => {
    if (area === 'scene') followScene();
    bump(area);
  };

  // Attached only while something listens, so a root nobody inspects holds no
  // subscription on a scene that may outlive its canvas.
  let detach: (() => void) | null = null;
  let watchedScene: Scene<unknown, string, unknown> | null = null;
  let offScene: (() => void) | null = null;
  const followScene = (): void => {
    if ((detach ? source.scene() : null) === watchedScene) return;
    const off = offScene;
    offScene = null;
    watchedScene = null;
    if (off) runAll([off]);
    const s = detach ? source.scene() : null;
    // Letting go runs the app's code, which can have had the new scene followed already.
    if (!s || watchedScene) return;
    // A selection change notifies the scene's subscribers too; the canvas reports it as `selection`.
    let content = s.getContentVersion();
    offScene = s.subscribe(() => {
      const next = s.getContentVersion();
      if (next === content) return;
      content = next;
      bump('scene');
    });
    watchedScene = s;
  };
  const attach = (): void => {
    const offs: (() => void)[] = [];
    const hold = (off: (() => void) | undefined): void => { if (off) offs.push(off); };
    // Set before any source code runs: a source that publishes as it is subscribed to can bring in another listener.
    const release = detach = () => {
      detach = null;
      runAll([...offs, followScene]);
    };
    try {
      hold(source.trace.subscribe(() => notify('trace')));
      hold(source.coords.subscribe(() => notify('trace')));
      hold(source.history?.subscribe(() => notify('history')));
      hold(source.subscribe?.(notify));
      followScene();
    } catch (error) {
      release();
      throw error;
    }
  };

  return {
    id,
    source,
    info: () => ({ id, label: source.label() || id, dimension: source.dimension }),
    get probes() { return source.probes ?? NO_PROBES; },
    version: (area) => versions[area],
    notify,
    subscribeInfo: (listener) => source.subscribeInfo?.(listener) ?? (() => {}),
    subscribe(listener) {
      const off = listeners.subscribe(listener);
      if (!detach) {
        try {
          attach();
        } catch (error) {
          off();
          throw error;
        }
      }
      return () => {
        off();
        if (listeners.size === 0) detach?.();
      };
    },
  };
}
