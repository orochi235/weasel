import { useLatest } from '@weasel-js/react';
import { getOwn, setOwn } from '@weasel-js/registry';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { asNodeId, createNode, type NodeId, Store } from 'windease';
import { useSurfaceOptional } from '../surface/useSurfaceTile';

export const ZONE_ID = asNodeId('lk-workspace');
export const PANEL_KIND = 'panel';
export const TRIAL_KIND = 'trial';

const PANEL_PREFIX = 'lk-panel-';

/** The node id an undocked panel's tile registers under. */
export const panelNodeId = (key: string): string => `${PANEL_PREFIX}${key}`;

const TRIAL_PREFIX = 'lk-trial-';

/** The node id a trial's tile registers under: a namespace of its own, so no caller id can name a panel's tile or
 *  the grid itself. */
export const trialNodeId = (id: string): string => `${TRIAL_PREFIX}${id}`;

/** The caller's id for a trial tile's node, or null for a node that is no trial's. */
export const trialIdOf = (nodeId: string): string | null =>
  nodeId.startsWith(TRIAL_PREFIX) ? nodeId.slice(TRIAL_PREFIX.length) : null;

/** The key trial `id`'s extent is kept under in a `TrialLayout`: its caller id, unless that id begins as a node id
 *  does (`lk-panel-`, `lk-trial-`), when it is kept under its node id, so it never shares a key with a panel. */
export const trialLayoutKey = (id: string): string =>
  id.startsWith(PANEL_PREFIX) || id.startsWith(TRIAL_PREFIX) ? trialNodeId(id) : id;

/** The key a tile's extent is kept under in a `TrialLayout`: a trial's as {@link trialLayoutKey} says, a panel's
 *  node id. */
const layoutKeyOf = (nodeId: string): string => {
  const trial = trialIdOf(nodeId);
  return trial === null ? nodeId : trialLayoutKey(trial);
};

/** A tile's persisted extent: a trial's keyed by the id its caller gave it, or by its node id where that id begins
 *  `lk-panel-` or `lk-trial-`; a panel's by its node id. Grid resizes write `span`; `size` is here because a strategy
 *  swap would write that. */
export type TrialLayout = Record<
  string,
  { size?: { w?: number; h?: number }; span?: { cols?: number; rows?: number } }
>;

/** The layout store a workspace keeps for its lifetime: the tile grid. */
function createWorkspaceStore(grid: { resizable: boolean; gap: number; padding: number }): Store {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ZONE_ID,
      container: { strategyId: 'grid', config: grid },
    }),
  );
  return store;
}

function extentOf(store: Store, id: NodeId): TrialLayout[string] | null {
  const p = store.getNode(id)?.membership?.placement as TrialLayout[string] | undefined;
  if (!p) return null;
  const out: TrialLayout[string] = {};
  if (p.size) out.size = p.size;
  if (p.span) out.span = p.span;
  return Object.keys(out).length > 0 ? out : null;
}

/** The workspace's layout store, its grid held to `resizable`, `gap` and `padding`. */
export function useWorkspaceStore(resizable: boolean, gap: number, padding: number): Store {
  // One store for the component's lifetime: a tile's dragged extent lives in
  // its node, so rebuilding the store on every add or close would silently
  // reset every pane.
  const storeRef = useRef<Store | null>(null);
  if (storeRef.current === null)
    storeRef.current = createWorkspaceStore({ resizable, gap, padding });
  const store = storeRef.current;

  useLayoutEffect(() => {
    store.updateContainerConfig(ZONE_ID, { resizable, gap, padding });
  }, [store, resizable, gap, padding]);
  return store;
}

/** Keeps the grid's tiles to `nodeIds`, in that order, those in `panelIds` as panels and the rest as trials. A tile
 *  registering for the first time takes its extent from `layout`. */
export function useTileSync(
  store: Store,
  nodeIds: readonly NodeId[],
  panelIds: ReadonlySet<string>,
  layout: TrialLayout | undefined,
): void {
  // Held in a ref rather than depended on: a fresh object each render would
  // re-run the sync, and only a newly registered tile reads `layout`.
  const layoutRef = useLatest(layout);
  useLayoutEffect(() => {
    const present = new Set(store.getContainerView(ZONE_ID)?.childOrder ?? []);
    const wanted = new Set(nodeIds);
    for (const id of present) {
      if (!wanted.has(id)) store.unregisterNode(id);
    }
    for (const id of nodeIds) {
      if (present.has(id)) continue;
      const kind = panelIds.has(id) ? PANEL_KIND : TRIAL_KIND;
      store.registerNode(createNode({ kind, id, parentId: ZONE_ID, focus: true })); // eslint-disable-line weasel/effect-cleanup -- the store owns its tiles; this reconciles them with nodeIds
      store.showNode(id);
      const saved = layoutRef.current && getOwn(layoutRef.current, layoutKeyOf(id));
      if (saved) store.patchPlacement(id, saved);
    }
    store.setChildOrder(ZONE_ID, [...nodeIds]);
  }, [store, nodeIds, panelIds, layoutRef]);
}

/** Re-measures the lab's surface whenever the grid moves a tile. Optional: a lab may own no surface. */
export function useSurfaceRetile(store: Store, nodeIds: readonly NodeId[]): void {
  // A tile that only moves reports nothing to a ResizeObserver, and only the
  // workspace knows the grid moved one.
  const surface = useSurfaceOptional();
  // biome-ignore lint/correctness/useExhaustiveDependencies: nodeIds is the signal that the tile set changed — a re-tile moves tiles without resizing any — not a value this reads
  useEffect(() => {
    if (!surface) return;
    surface.invalidateRects();
    return store.events.on('node.placementChanged', () => surface.invalidateRects());
  }, [store, surface, nodeIds]);
}

/** Calls `onLayoutChange` with every tile's extent whenever one changes. */
export function useLayoutReport(
  store: Store,
  onLayoutChange: ((layout: TrialLayout) => void) | undefined,
): void {
  const onLayoutChangeRef = useLatest(onLayoutChange);
  useEffect(() => {
    if (!onLayoutChange) return;
    return store.events.on('node.placementChanged', () => {
      const next: TrialLayout = {};
      for (const child of store.getChildren(ZONE_ID)) {
        const extent = extentOf(store, child.id);
        if (extent) setOwn(next, layoutKeyOf(child.id), extent);
      }
      onLayoutChangeRef.current?.(next);
    });
  }, [store, onLayoutChange, onLayoutChangeRef]);
}
