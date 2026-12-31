/**
 * What a gesture would add, as each view of the scene draws it: the gesture's own through its ghost, every other
 * through the scene walk. And what never hears of it.
 */
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { createDispatcher, type OngoingHandle, type ProposedNode } from '@weasel-js/routing';
import { createScene } from 'core/scene/scene';
import { RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { asNodeId, type RectPose } from 'core/scene/types';
import { publishPreviews } from './publishPreviews';
import { resolvePreviews } from '../../interactions/actions/previews/resolvePreviews';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { scenePickIds } from '../pixelReads/scenePickIds';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { createDispatcherPreviewSources } from '../SceneCanvas/dispatcherGestureBounds';
import { usePreviewGhostLayer } from '../SceneCanvas/usePreviewGhostLayer';
import { useSceneSlotLayers } from '../SceneCanvas/useSceneSlotLayers';

const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 400, height: 300, dpr: 1 };
const id = asNodeId;

/** Paints a node as a rect at its pose, so a frame reads back as the x of each in paint order. */
const drawOne = (_node: unknown, pose: unknown): DrawCommand[] => {
  const p = pose as RectPose;
  return [{ kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, fill: { paint: { color: '#000' } } }];
};
const paintBounds = (_node: unknown, pose: unknown) => pose as RectPose;

const xsIn = (cmds: readonly DrawCommand[]): number[] => cmds.flatMap((c) =>
  c.kind === 'group' ? xsIn((c as GroupDrawCommand).children) : c.kind === 'path' && c.path.kind === 'rect' ? [c.path.x] : []);
const pickIdsIn = (cmds: readonly DrawCommand[]): number[] => cmds.flatMap((c) =>
  c.kind === 'group' ? [...((c as GroupDrawCommand).pickId === undefined ? [] : [(c as GroupDrawCommand).pickId!]), ...pickIdsIn((c as GroupDrawCommand).children)] : []);

/** A group at 100 holding marks drawn at 101 and 103, under a mark at 200. `mid` would go between the two, at 102. */
function sceneOf() {
  const scene = createScene<null, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION,
    initial: [
      { id: id('g'), kind: 'group', layer: 'main', pose: at(100), data: null },
      { id: id('a'), kind: 'mark', layer: 'main', pose: at(1), data: null, parent: id('g') },
      { id: id('b'), kind: 'mark', layer: 'main', pose: at(3), data: null, parent: id('g') },
      { id: id('top'), kind: 'mark', layer: 'main', pose: at(200), data: null },
    ],
  });
  const mid: ProposedNode = { id: 'mid', kind: 'mark', layer: 'main', parent: 'g', index: 1, pose: at(2), data: null };
  const handle: OngoingHandle = { previewIds: () => ['g'], previewAdds: () => [mid] };
  const flying = new Map<string, OngoingHandle>();
  const listeners = new Set<() => void>();
  const dispatcher = {
    ...createDispatcher(), inFlight: () => flying,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
  const stop = publishPreviews(scene, dispatcher);
  const pump = () => { for (const fn of listeners) fn(); };
  const { previewIdsExtra } = createDispatcherPreviewSources(() => dispatcher);
  const slot = { drawOne, paintBounds, cull: true, ghostAlpha: 1 };
  const { result } = renderHook(() => {
    const { config, layers } = useSceneSlotLayers({
      slot: slot as never, scene, adapter: sceneToAdapter(scene) as never, alphaFor: undefined, paintOverrides: undefined,
      boundsOf: () => null, previewIds: previewIdsExtra,
    });
    return { layers: layers!.layers.map((l) => l.layer), ghost: usePreviewGhostLayer({ scene, sceneSlot: config }) };
  });
  // A second canvas on the scene, whose own gesture this is not.
  const { result: second } = renderHook(() => useSceneSlotLayers({
    slot: slot as never, scene, adapter: sceneToAdapter(scene) as never, alphaFor: undefined, paintOverrides: undefined,
    boundsOf: () => null, previewIds: () => null, tiles: { main: { tilePx: 256 } },
  }));
  return {
    scene, handle, mid, stop,
    begin: () => { flying.set('drag', handle); pump(); },
    end: () => { flying.delete('drag'); pump(); },
    /** The view the gesture runs in: its scene layers, then its ghosts. */
    own: () => ({
      scene: xsIn(result.current.layers.flatMap((l) => l.draw(undefined, VIEW, DIMS) as DrawCommand[])),
      ghost: xsIn(result.current.ghost.draw({ getPreviewSources: () => [...flying.values()] }, VIEW, DIMS) as DrawCommand[]),
    }),
    second: (bake: boolean) => xsIn(second.current.layers!.layers.flatMap(({ layer }) => layer.draw(undefined, VIEW, { ...DIMS, ...(bake ? { bake } : {}) }) as DrawCommand[])),
    /** Another view of the scene, as `<SceneViewCanvas>` and a render worker draw it. */
    other: (cull = false) => buildSceneViewCommands(
      scene, VIEW, drawOne as never, undefined, undefined, undefined, undefined,
      cull ? { ...DIMS, paintBounds: paintBounds as never } : undefined, 1,
    ),
  };
}

describe('a node a gesture would add', () => {
  it('draws in the gesture\'s view once, as a ghost between its siblings\' ghosts', () => {
    const v = sceneOf();
    v.begin();
    expect(v.own()).toEqual({ scene: [101, 103, 200], ghost: [100, 101, 102, 103] });
  });

  it('draws in another view of the scene between its siblings, under what is above its parent', () => {
    const v = sceneOf();
    v.begin();
    expect(xsIn(v.other())).toEqual([100, 101, 102, 103, 200]);
    expect(xsIn(v.other(true))).toEqual([100, 101, 102, 103, 200]);
  });

  it('is gone from every view on cancel', () => {
    const v = sceneOf();
    const before = { own: v.own(), other: xsIn(v.other()) };
    v.begin();
    v.end();
    expect({ own: v.own(), other: xsIn(v.other()) }).toEqual(before);
    expect(v.scene.overrides.proposed()).toEqual([]);
  });

  it('is drawn once on commit, both before the gesture ends and after, at what was committed', () => {
    const v = sceneOf();
    v.begin();
    v.scene.add({ id: id('mid'), kind: 'mark', layer: 'main', parent: id('g'), index: 1, pose: at(5), data: null });
    // The commit has landed and the dispatcher has yet to say the gesture is over.
    expect(xsIn(v.other())).toEqual([100, 101, 105, 103, 200]);
    expect(v.own().ghost).toEqual([100, 101, 105, 103]);
    v.end();
    expect(xsIn(v.other())).toEqual([100, 101, 105, 103, 200]);
    expect(v.own()).toEqual({ scene: [100, 101, 105, 103, 200], ghost: [] });
  });

  it('is in no pick, selection, save, undo entry or id frame', () => {
    const v = sceneOf();
    const { scene } = v;
    const saved = scene.toJSON();
    const entries = scene.historyEntries().length;
    const version = scene.getVersion();
    v.begin();
    expect(scene.toJSON()).toEqual(saved);
    expect(scene.historyEntries()).toHaveLength(entries);
    expect(scene.getVersion()).toBe(version);
    expect(scene.get(id('mid'))).toBeUndefined();
    expect(scene.renderOrder()).not.toContain('mid');
    expect(scene.childrenOf(id('g'))).toEqual(['a', 'b']);
    expect(scene.overrides.ids()).not.toContain('mid');
    const ids = scenePickIds(scene);
    expect(pickIdsIn(v.other()).map((n) => ids.idOfPickId(n))).toEqual(['g', 'a', 'b', 'top']);
  });

  it('is left out of a tile, which outlives the gesture', () => {
    const v = sceneOf();
    v.begin();
    expect(v.second(false)).toEqual([100, 101, 102, 103, 200]);
    expect(v.second(true)).toEqual([100, 101, 103, 200]);
  });

  it('shows with no node of the scene previewed beside it, and from a gesture that leaves its source where it was', () => {
    const v = sceneOf();
    v.handle.previewIds = () => null;
    v.handle.previewHidesSource = false;
    v.begin();
    expect(v.own()).toEqual({ scene: [100, 101, 103, 200], ghost: [102] });
    expect(xsIn(v.other())).toEqual([100, 101, 102, 103, 200]);
  });

  it('keeps a container a cull would skip for its stored nodes alone', () => {
    const v = sceneOf();
    for (let i = 0; i < 2000; i++) v.scene.add({ kind: 'mark', layer: 'main', pose: at(5000 + i, 5000), data: null });
    const far = v.scene.add({ kind: 'group', layer: 'main', pose: at(9000), data: null });
    v.handle.previewIds = () => null;
    v.handle.previewAdds = () => [{ ...v.mid, parent: far, index: 0, pose: at(-8990) }];
    v.begin();
    expect(xsIn(v.other(true))).toEqual([100, 101, 103, 200, 10]);
    expect(v.own()).toEqual({ scene: [100, 101, 103, 200], ghost: [10] });
  });

  it('stops being shown when its publisher stops', () => {
    const v = sceneOf();
    v.begin();
    v.stop();
    expect(xsIn(v.other())).toEqual([100, 101, 103, 200]);
  });
});

describe('resolvePreviews with nodes a gesture would add', () => {
  it('puts one whose parent is not previewing among the roots previewed from that parent', () => {
    const { scene, mid } = sceneOf();
    const roots = resolvePreviews([{ previewIds: () => ['b', 'top', 'a'], previewAdds: () => [mid] }], scene);
    expect(roots.map((r) => [r.id, r.added, r.pose.x])).toEqual([['a', false, 101], ['mid', true, 102], ['b', false, 103], ['top', false, 200]]);
  });

  it('carries a proposed group\'s own proposed children, opaque where the gesture says so', () => {
    const { scene, mid } = sceneOf();
    const box: ProposedNode = { ...mid, id: 'box', kind: 'group', pose: at(10) };
    const [root] = resolvePreviews([{ previewAdds: () => [{ ...mid, parent: 'box', index: 0 }, box], previewOpaqueIds: () => ['box'] }], scene);
    expect(root).toMatchObject({ id: 'box', opaque: true, added: true, pose: { x: 110 } });
    expect(root!.children).toMatchObject([{ id: 'mid', opaque: true, added: true, pose: { x: 112 } }]);
  });
});
