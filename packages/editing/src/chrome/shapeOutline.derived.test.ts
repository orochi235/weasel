import { describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, linePath, pathContainsPoint, pathFromD, type Path } from '@weasel-js/geom';
import {
  asNodeId, createScene, pathFromParts, RIGID_POSE_COMPOSITION, type PoseComposition, type RectPose,
} from '@weasel-js/core/engine';
import { drawnBoundsScene, worldPoseOf, type DrawnBoundsScene } from '@weasel-js/core';
import { createSelectionOverlayLayer } from './overlay';
import { composeSelectionPose } from './selectionPose';

const RED = { paint: { kind: 'solid', color: '#f00' } } as const;
const DIMS = { width: 400, height: 400, dpr: 1 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const BOX: RectPose = { x: 0, y: 0, width: 100, height: 20 };
const BAR = pathFromD('M 0 0 L 100 0 L 100 20 L 0 20 Z');
const STROKED = { fill: RED, stroke: { ...RED, width: 4 } };

type TestScene = ReturnType<typeof sceneOf>;
function sceneOf(composition?: PoseComposition<RectPose>) {
  return createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], ...(composition ? { composition } : {}) });
}

/** Adds a mark `d` showing `path`, derived from a node `src` that nothing else reads. */
function addDerived(scene: TestScene, path: Path, data: object, extra: object = {}): void {
  scene.add({ id: asNodeId('src'), kind: 'mark', layer: 'main', data: {}, pose: BOX } as never);
  scene.add({
    id: asNodeId('d'), kind: 'mark', layer: 'main', data, pose: BOX, dependsOn: [asNodeId('src')], derivePath: () => path, ...extra,
  } as never);
}

/** A layer outlining `d`, and the edge it traces with `d` previewed at a pose, or where it is. */
function tracer(scene: DrawnBoundsScene, poseOf: () => unknown) {
  const layer = createSelectionOverlayLayer<RectPose>({
    getSelection: () => [asNodeId('d')], scene, handles: false, outline: { ...RED, width: 2, dash: [4, 2], follow: 'shape' },
  });
  return (preview: RectPose | null = null): Path | undefined => {
    const cmds: readonly DrawCommand[] = layer.draw({
      getEffectivePose: () => preview ?? poseOf(),
      getPreviewSources: () => [{ previewIds: () => (preview ? ['d'] : null), previewPose: () => preview }],
    }, VIEW, DIMS);
    const group = cmds.find((c): c is GroupDrawCommand => c.kind === 'group');
    return (group?.children[0] as PathDrawCommand | undefined)?.path as Path | undefined;
  };
}

const UPRIGHT: [number, number] = [50, 55];
const LEVEL: [number, number] = [95, 10];
const inside = (path: Path | undefined, at: [number, number]): boolean => pathContainsPoint(path!, ...at);

describe("selection outline with follow: 'shape' on a derived path", () => {
  it('turns with the node while its geometry stays the same, in flight and landed', () => {
    const scene = sceneOf();
    addDerived(scene, BAR, STROKED);
    const trace = tracer(drawnBoundsScene(scene), () => scene.get(asNodeId('d'))!.pose);
    const first = trace();
    expect([inside(first, LEVEL), inside(first, UPRIGHT)]).toEqual([true, false]);
    const turned = { ...BOX, rotation: Math.PI / 2 };
    const previewed = trace(turned);
    expect([inside(previewed, LEVEL), inside(previewed, UPRIGHT)]).toEqual([false, true]);
    expect(trace({ ...turned })).toBe(previewed);
    expect(trace()).toBe(first);
    scene.setPose(asNodeId('d'), turned);
    const landed = trace();
    expect([inside(landed, LEVEL), inside(landed, UPRIGHT)]).toEqual([false, true]);
  });

  it('takes the turn painting takes: its own, and not again the one its container adds', () => {
    const scene = sceneOf(RIGID_POSE_COMPOSITION);
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', data: {}, pose: { ...BOX, rotation: Math.PI / 2 } } as never);
    addDerived(scene, BAR, STROKED, { parent: asNodeId('g') });
    const edge = tracer(drawnBoundsScene(scene), () => worldPoseOf(scene, asNodeId('d')))();
    expect([inside(edge, LEVEL), inside(edge, UPRIGHT)]).toEqual([true, false]);
  });

  it('follows the strokes its open parts name, where the node has none', () => {
    const scene = sceneOf();
    const line = (y: number) => ({ path: linePath({ x: 0, y }, { x: 100, y }), stroke: { ...RED, width: 6 } });
    addDerived(scene, pathFromParts([line(0), line(50)])!, {});
    const edge = tracer(drawnBoundsScene(scene), () => BOX)();
    expect(edge).toBeDefined();
    expect([inside(edge, [50, 2]), inside(edge, [50, 48]), inside(edge, [50, 25])]).toEqual([true, true, false]);
  });

  /** A scene whose node `d` is a box over whatever pose it is asked at. */
  const byPose: DrawnBoundsScene = {
    get: (id) => (id === 'd'
      ? { id, kind: 'mark', layer: 'main', parent: null, data: STROKED, pose: BOX, dependsOn: ['src'], derivePath: () => null } as never
      : undefined),
    derivedPathOf: (_id, pose) => {
      const { x, y, width, height } = (pose ?? BOX) as RectPose;
      return pathFromD(`M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`);
    },
  };
  const AWAY: RectPose = { x: 200, y: 100, width: 60, height: 40 };

  it('asks for the path at the pose a preview shows', () => {
    const b = boundsOfPath(tracer(byPose, () => BOX)(AWAY)!);
    expect(b.x).toBeCloseTo(198, 1);
    expect(b.y).toBeCloseTo(98, 1);
  });

  it("boxes a container's derived member at the pose a preview shows, and by the frame it is painted in", () => {
    const boxOf = (scene: DrawnBoundsScene, pose: RectPose) => composeSelectionPose<RectPose>({
      moveOverlay: { poses: new Map([['d', pose]]) }, getStoredPose: () => BOX,
      getChildren: (id) => (id === 'g' ? ['d'] : []), isContainer: (id) => id === 'g', scene,
    })('g');
    expect(boxOf(byPose, AWAY)).toMatchObject({ x: 198, y: 98, width: 64, height: 44 });
    const turned = { ...AWAY, rotation: Math.PI / 2 };
    expect(boxOf({ ...byPose, derivedFrameOf: () => AWAY }, turned)).toMatchObject({ x: 198, y: 98, width: 64, height: 44 });
  });
});
