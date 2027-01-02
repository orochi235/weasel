import { vi } from 'vitest';
import type { KitSettingsOverrides } from '@weasel-js/react';
import { renderHook, act } from '@testing-library/react';
import { usePenTool, type UsePenToolOptions } from '../usePenTool';
import { createPenPreviewLayer } from '../penPreviewLayer';
import { kitSettingsHost } from '../../shared/testing/kitSettingsHost';
import type { PolygonPath, Rect, View } from '@weasel-js/geom';
import type { Action, ActionDeps, InvocationCtx, OngoingHandle, ModifierState } from '@weasel-js/routing';
import {
  asNodeId, hitTestRect, type CommitSelection, type InsertExtras, type ParallaxOptions, type SnapSource,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import {
  rootsTreeForTests as rootsTree, sceneOfPathsForTests as sceneOfPaths, snapSessionDepForTests as sessionDep,
} from '@weasel-js/core/test-seams';
import * as coreOps from '@weasel-js/core/ops';

type AnyScene = ReturnType<typeof sceneOfPaths>;

// `setup` reads the pen's state off the preview layer's recorded calls, so a
// test file calling it must mock '../penPreviewLayer' (from its own folder, './penPreviewLayer') with the real
// factory wrapped in `vi.fn`. `vi.mock` is hoisted per file and cannot live here.
const previewLayers = vi.mocked(createPenPreviewLayer);

export interface Pose { kind: 'path'; path: PolygonPath; closed: boolean }

export const NO_MODS: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };

/** Records what the pen commits, naming each node with an id `taken` does not hold. */
export function makeAdapter(taken: (id: string) => boolean = () => false) {
  const added: Pose[] = [];
  const ids: string[] = [];
  let n = 0;
  const mint = (): string => {
    let id: string;
    do id = `o${++n}`; while (taken(id));
    return id;
  };
  const setSelection = vi.fn<(ids: string[]) => void>();
  const addNode = vi.fn((p: Pose) => {
    const id = mint();
    added.push(p);
    ids.push(id);
    return id;
  });
  const makeNode = vi.fn((p: Pose) => ({ id: mint(), pose: p }));
  return { added, ids, addNode, makeNode, setSelection };
}

/** The `insert` and `selection` deps the pen commits through, recording on
 *  `a`. `noBuild` leaves `insert.build` off, as a consumer's own dep may. */
export function penDeps(a: ReturnType<typeof makeAdapter>, noBuild = false) {
  const poseOf = (extras: InsertExtras): Pose => {
    const e = extras as { path: PolygonPath; closed: boolean };
    return { kind: 'path', path: e.path, closed: e.closed };
  };
  return {
    insert: {
      commit: vi.fn((_bounds: unknown, extras: InsertExtras, _ends?: unknown, select?: CommitSelection) => {
        const id = a.addNode(poseOf(extras));
        if (select) a.setSelection(select.selectNode ? [id] : []);
        return id;
      }),
      ...(noBuild ? {} : {
        build: (_bounds: unknown, extras: InsertExtras) => {
          const node = a.makeNode(poseOf(extras));
          return { id: node.id, ops: [coreOps.insert({ node })] };
        },
      }),
    },
    operands: { get: () => [] as string[], set: a.setSelection },
  };
}

/** `paths`, front to back, as the nodes of a scene, each under its own id. */
function seededScene(paths: Record<string, PolygonPath>): AnyScene {
  const scene = sceneOfPaths([]);
  for (const [id, path] of Object.entries(paths).reverse()) putPath(scene, id, path);
  return scene;
}

/** Store `path` as node `id`: over the node of that id, or as a new one in front of the rest. */
function putPath(scene: AnyScene, id: string, path: PolygonPath): void {
  if (scene.get(asNodeId(id))) scene.setPose(asNodeId(id), path);
  else scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data: {}, pose: path } as never);
}

const pathIn = (scene: AnyScene, id: string): PolygonPath | undefined => scene.get(asNodeId(id))?.pose as PolygonPath | undefined;

/** The paths of `scene` by node id, read and written in place. */
function pathsOf(scene: AnyScene): Record<string, PolygonPath> {
  return new Proxy<Record<string, PolygonPath>>({}, {
    get: (_t, id) => (typeof id === 'string' ? pathIn(scene, id) : undefined),
    set: (_t, id, path) => { putPath(scene, String(id), path as PolygonPath); return true; },
    deleteProperty: (_t, id) => { scene.remove(asNodeId(String(id))); return true; },
  });
}

/** The deps the pen reads and writes existing paths through, over `scene`, whose layers are `layers`. */
function sceneDeps(scene: AnyScene, setSelection: (ids: string[]) => void, layers: readonly { id: string; parallax?: ParallaxOptions }[]) {
  const applyEdit = vi.fn((id: string, path: unknown, _label?: string, _origins?: unknown, select?: CommitSelection) => {
    putPath(scene, id, path as PolygonPath);
    if (select) setSelection(select.selectNode ? [id] : []);
  });
  const editOps = vi.fn((id: string, path: unknown): Op[] => [{
    apply: () => { putPath(scene, id, path as PolygonPath); },
    invert: () => { throw new Error('not exercised'); },
  }]);
  // What a committed op batch landed on: `applyOps` applies each op against
  // this, the way the scene would.
  const inserted: Array<{ id: string; pose: Pose }> = [];
  const opTarget = {
    ...rootsTree([], (id) => scene.get(asNodeId(id))),
    insertNode: (node: { id: string; pose: Pose }) => { inserted.push(node); putPath(scene, node.id, node.pose.path); },
    removeNode: (id: string) => { scene.remove(asNodeId(id)); },
    setSelection,
  };
  const applyOps = vi.fn((ops: Op[], _label: string) => { for (const op of ops) op.apply(opTarget); });
  return {
    inserted, applyEdit, editOps, applyOps,
    deps: {
      areaSelect: { hitTestArea: (b: Rect) => hitTestRect(scene, b) },
      editAnchors: { getEditablePath: (id: string) => pathIn(scene, id) ?? null, applyEdit, editOps },
      scene: { get: (id: string) => scene.get(asNodeId(id)), layers },
      applyOps,
    },
  };
}

/** Mount the pen, under a provider of `kitSettings` when given, whose settings `setKitSettings` then changes. */
function renderPen(options: UsePenToolOptions, kitSettings: KitSettingsOverrides | undefined) {
  const host = kitSettings && kitSettingsHost(kitSettings);
  const { result } = renderHook(() => usePenTool(options), host ? { wrapper: host.wrapper } : undefined);
  const setKitSettings = (next: KitSettingsOverrides): void => {
    if (!host) throw new Error('setup was given no kitSettings');
    host.set(next);
  };
  return { result, setKitSettings };
}

/**
 * Drives the pen through its Actions the way the dispatcher does.
 *
 * Every call runs inside `act()`: the pen force-renders after each scratch
 * mutation so the host repaints its preview layer, and an unwrapped update
 * makes React log an act warning.
 */
export function setup(over: {
  autoSelect?: boolean;
  autoCommitOnClose?: boolean;
  closeHitRadius?: number;
  /** A `snap` dep running these sources over `paths`. Absent, no snap dep. */
  snap?: readonly SnapSource[];
  /** Uniform view scale, to exercise the zoom-relative close-hit radius. */
  scale?: number;
  /** Paths already in the scene, in world coords, keyed by node id and
   *  listed front-to-back. */
  paths?: Record<string, PolygonPath>;
  /** Replace the stand-in deps with real ones. */
  deps?: Record<string, unknown>;
  /** Leave `build` off the insert dep. */
  noMakeNode?: boolean;
  /** Mount the pen under a `KitSettingsProvider` holding these. */
  kitSettings?: KitSettingsOverrides;
  /** The scene's layers. Every seeded path is on `main`. */
  layers?: readonly { id: string; parallax?: ParallaxOptions }[];
  /** The layer the insert dep puts a new node on. Absent, it names none. */
  insertLayer?: string;
} = {}) {
  const { scale = 1, paths = {}, deps: depsOver, noMakeNode, kitSettings, snap, layers = [{ id: 'main' }], insertLayer, ...toolOpts } = over;
  const scene = seededScene(paths);
  const adapter = makeAdapter((id) => pathIn(scene, id) !== undefined);
  const { result, setKitSettings } = renderPen(toolOpts, kitSettings);
  const tool = result.current;
  // The state this pen's overlay paints from.
  const scratch = previewLayers.mock.lastCall![0].state;

  const { inserted, applyEdit, editOps, applyOps, deps: ofScene } = sceneDeps(scene, adapter.setSelection, layers);
  const insertion = penDeps(adapter, noMakeNode);
  if (insertLayer !== undefined) Object.assign(insertion.insert, { layer: () => insertLayer });
  // The camera, which a test moves in place.
  const camera: View = { x: 0, y: 0, scale: { x: scale, y: scale } };
  const commit = insertion.insert.commit.getMockImplementation()!;
  insertion.insert.commit.mockImplementation((...args) => {
    const id = commit(...args);
    putPath(scene, id, adapter.added.at(-1)!.path);
    return id;
  });
  const deps = {
    view: { get: () => ({ ...camera, scale: { ...camera.scale } }), set: () => {} },
    ...ofScene,
    ...insertion,
    ...(snap ? { snap: sessionDep(scene, snap, scale) } : {}),
    ...depsOver,
  } as unknown as ActionDeps;

  const actionOf = (id: string): Action => {
    const a = (result.current.actions ?? []).find((x) => x.id === id);
    if (!a) throw new Error(`${id} not declared on the tool`);
    return a;
  };

  /** Run an immediate action, honoring the `enabled` gate the dispatcher
   *  consults first. Returns whether it actually ran. */
  const fire = (id: string, params?: Record<string, unknown>): boolean => {
    const action = actionOf(id);
    if (action.enabled && action.enabled(deps) !== true) return false;
    const invoker = action.invoker;
    if (invoker?.timing !== 'immediate') throw new Error(`${id} is not immediate`);
    act(() => { invoker.run(deps, params); });
    return true;
  };

  const ctx = (world: { x: number; y: number }, mods: Partial<ModifierState>, start: { x: number; y: number }): InvocationCtx => ({
    world,
    screen: world,
    modifiers: { ...NO_MODS, ...mods },
    deps,
    drag: { start, current: world, delta: { x: world.x - start.x, y: world.y - start.y } },
  });

  return {
    tool, adapter, scratch, actionOf, deps, scene: pathsOf(scene), applyEdit, editOps, applyOps, inserted, setKitSettings, camera,

    /** A plain click — the `pen.placeAnchor` binding. */
    click(x: number, y: number) { fire('pen.placeAnchor', { press: { x, y } }); },

    /** ⌘/Ctrl-click — the `pen.finishOpen` binding. Returns false when the
     *  action declined, in which case the dispatcher would fall through to
     *  the plain-click binding. */
    modClick(x: number, y: number): boolean {
      return fire('pen.finishOpen', { press: { x, y } });
    },

    /** A double click on the canvas. The dispatcher emits `click` for each of
     *  the two presses and *then* `doubleclick`, so the test does the same. */
    doubleClick(x: number, y: number) {
      this.click(x, y);
      this.click(x, y);
      fire('pen.finishOpen', { press: { x, y }, viaDoubleClick: true });
    },

    /** A drag from `from` to `to`, with optional intermediate moves, and `beforeEnd` run just before the release. */
    drag(
      from: { x: number; y: number }, to: { x: number; y: number }, mods: Partial<ModifierState> = {},
      vias: Array<{ x: number; y: number }> = [], beforeEnd?: () => void,
    ) {
      const action = actionOf('pen.dragHandle');
      const invoker = action.invoker;
      if (invoker?.timing !== 'ongoing') throw new Error('pen.dragHandle is not ongoing');
      let handle!: OngoingHandle;
      act(() => { handle = invoker.start(ctx(from, mods, from))!; });
      for (const via of vias) act(() => { handle.onMove?.({ ...ctx(via, mods, from), deps: {} as ActionDeps }); });
      beforeEnd?.();
      // The dispatcher ends a gesture with no deps (`gestureRun.ts`'s `endGesture`).
      act(() => { handle.onEnd?.({ ...ctx(to, mods, from), deps: {} as ActionDeps }, 'commit'); });
    },

    /** Enter. Returns false when the action declined. */
    enter(): boolean { return fire('pen.finish'); },
    /** Escape. Returns false when the action declined — which is what lets
     *  the ambient `escape` ladder take over. */
    escape(): boolean { return fire('pen.cancel'); },

    deactivate() { act(() => { tool.onDeactivate?.(); }); },
  };
}
