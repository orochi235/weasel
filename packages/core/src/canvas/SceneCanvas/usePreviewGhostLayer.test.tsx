import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import type { Node, RectPose } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { OngoingHandle } from '@weasel-js/routing';
import { publishPreviews } from '../previews/publishPreviews';
import type { GesturePreviewSource } from '../frame/gestureBounds';
import { usePreviewGhostLayer } from './usePreviewGhostLayer';

type N = Node<null, 'main' | 'off', RectPose>;
const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };

const drawOne = (_n: N, pose: RectPose): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
  fill: { paint: { color: '#000' } },
}];

const rectsIn = (cmds: readonly DrawCommand[]): number[] => cmds.flatMap((c) =>
  c.kind === 'group' ? rectsIn((c as GroupDrawCommand).children) : c.kind === 'path' && c.path.kind === 'rect' ? [c.path.x] : []);

const previewing = (ids: string[]) => {
  const source: GesturePreviewSource = { previewIds: () => ids, previewPose: () => null };
  return { getPreviewSources: () => [source] };
};

function sceneWithGroup() {
  const scene = createScene<null, 'main' | 'off', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'off' }], composition: RECT_POSE_COMPOSITION,
  });
  const g = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
  return { scene, g };
}

describe('usePreviewGhostLayer', () => {
  it.each([true, false])('retains mid-gesture field edits and their undo (publishes: %s)', (publishes) => {
    const scene = createScene<{ fill: number; stroke: number }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: at(0), data: { fill: 1, stroke: 1 } });
    const source: OngoingHandle = {
      onMove() {}, previewIds: () => [id], previewData: () => ({ base: { fill: 1, stroke: 1 }, value: { fill: 2, stroke: 1 } }),
      previewHidesSource: publishes,
    };
    const stop = publishPreviews(scene, { inFlight: () => new Map([['g', source]]), subscribe: () => () => {} });
    const shown: unknown[] = [];
    const { result } = renderHook(() => usePreviewGhostLayer({
      scene, sceneSlot: { drawOne: (node) => { shown.push(node.data); return []; } },
    }));
    const draw = () => { result.current.draw({ getPreviewSources: () => [source] }, VIEW, DIMS); return shown.at(-1); };
    scene.update(id, { data: { fill: 1, stroke: 9 } });
    expect(draw()).toEqual({ fill: 2, stroke: 9 });
    scene.undo();
    expect(draw()).toEqual({ fill: 2, stroke: 1 });
    stop();
  });

  it('ghosts no hidden child and no child on a hidden layer of a dragged container, as the scene paints it', () => {
    const { scene, g } = sceneWithGroup();
    scene.add({ kind: 'mark', layer: 'main', pose: at(1), data: null, parent: g });
    scene.add({ kind: 'mark', layer: 'main', pose: at(2), data: null, parent: g, hidden: true } as never);
    scene.add({ kind: 'mark', layer: 'off', pose: at(3), data: null, parent: g });
    scene.setLayerVisible('off', false);
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne } }));
    expect(rectsIn(result.current.draw(previewing([g]), VIEW, DIMS) as DrawCommand[]).sort()).toEqual([100, 101]);
  });

  it('ghosts the copies a dragged container draws of its children', () => {
    const scene = createScene<null, 'main' | 'off', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'off' }], composition: RECT_POSE_COMPOSITION,
    });
    const g = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null, copiesFromPose: () => [[1, 0, 0, 1, 50, 0]] } as never);
    scene.add({ kind: 'mark', layer: 'main', pose: at(1), data: null, parent: g });
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne } }));
    expect(rectsIn(result.current.draw(previewing([g]), VIEW, DIMS) as DrawCommand[]).sort()).toEqual([100, 101, 101]);
  });

  it('carries handle previews through the slot’s pose converter and the parent frame', () => {
    const { scene, g } = sceneWithGroup();
    const child = scene.add({ kind: 'mark', layer: 'main', pose: at(1), data: null, parent: g });
    const toPose = (node: N) => at(node.pose.x + (node.id === g ? 30 : 7));
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne, toPose } }));
    const source = { previewIds: () => [child], previewPose: () => at(12) };
    expect(rectsIn(result.current.draw({ getPreviewSources: () => [source] }, VIEW, DIMS) as DrawCommand[])).toEqual([149]);
  });

  it("ghosts a node at the slot's drawn pose", () => {
    const { scene, g } = sceneWithGroup();
    const drawnPose = (_n: N, pose: RectPose): RectPose => ({ ...pose, x: pose.x + 1000 });
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne, drawnPose } }));
    expect(rectsIn(result.current.draw(previewing([g]), VIEW, DIMS) as DrawCommand[])).toEqual([1100]);
  });

  it("ghosts no node on a layer the drawing view's layerVisibility hides", () => {
    const { scene, g } = sceneWithGroup();
    scene.add({ kind: 'mark', layer: 'main', pose: at(1), data: null, parent: g });
    scene.add({ kind: 'mark', layer: 'off', pose: at(3), data: null, parent: g });
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne } }));
    const data = { ...previewing([g]), getChromeState: () => ({ layerIsPainted: (layer: string) => layer !== 'off' }) };
    expect(rectsIn(result.current.draw(data, VIEW, DIMS) as DrawCommand[]).sort()).toEqual([100, 101]);
  });

  it('ghosts no node under a hidden container still in the scene', () => {
    const scene = createScene<null, 'main' | 'off', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'off' }], composition: RECT_POSE_COMPOSITION,
    });
    const g = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null, hidden: true } as never);
    const child = scene.add({ kind: 'mark', layer: 'main', pose: at(1), data: null, parent: g });
    const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: { drawOne } }));
    expect(rectsIn(result.current.draw(previewing([child]), VIEW, DIMS) as DrawCommand[])).toEqual([]);
  });
});
