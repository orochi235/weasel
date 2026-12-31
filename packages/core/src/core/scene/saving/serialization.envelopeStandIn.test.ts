import { describe, expect, it, vi } from 'vitest';
import { RECT_POSE_COMPOSITION, composeWorldPose } from '../posing/composePose';
import { isEnvelope } from '../posing/effectivePose';
import { createScene, loadScene } from '../scene';
import { scenePoseAdapter } from '../store/scenePoseAdapter';
import { asNodeId, type RectPose, type SerializedScene } from '../types';

const G = asNodeId('g');
const C = asNodeId('c');
const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const union = (): null => null;

/** A save of an envelope at x=100 that derives its pose under `union`, holding a child stored at x=20 in the frame
 *  above it. */
function saved(version: 2 | 3 = 3): SerializedScene<object, 'main', RectPose> {
  return {
    version,
    systemLayers: [{ id: 'main' }],
    nodes: [
      { id: G, kind: 'group', layer: 'main', pose: box(100), data: {}, dependsOn: 'children', derivePoseKey: 'union' },
      { id: C, kind: 'mark', layer: 'main', pose: box(20), data: {}, parent: G },
    ],
  } as SerializedScene<object, 'main', RectPose>;
}

const worldX = (scene: { composition: { compose: never } } & object, id: string): number =>
  (composeWorldPose(scenePoseAdapter(scene as never) as never, id, scene.composition.compose) as RectPose).x;

describe('a load that skips an envelope\'s derivePose', () => {
  it('keeps the container an envelope, its child where the save put it, and saves the key back', () => {
    for (const version of [3, 2] as const) {
      const onSkip = vi.fn();
      const scene = loadScene(saved(version), { registry: {}, unknownKeys: 'skip', onSkip, composition: RECT_POSE_COMPOSITION });
      expect(onSkip).toHaveBeenCalledWith({ id: G, field: 'derivePose', key: 'union' });
      expect(isEnvelope(scene.get(G)!)).toBe(true);
      expect(worldX(scene as never, C)).toBe(20);
      expect(scene.toJSON().nodes.find((n) => n.id === G)).toMatchObject({ derivePoseKey: 'union' });
      const again = loadScene(scene.toJSON(), { registry: { derivePose: { union } }, composition: RECT_POSE_COMPOSITION });
      expect(again.get(G)!.derivePose).toBe(union);
      expect(worldX(again as never, C)).toBe(20);
    }
  });

  it('does the same through loadState', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    scene.loadState(saved(), { unknownKeys: 'skip' });
    expect(isEnvelope(scene.get(G)!)).toBe(true);
    expect(worldX(scene as never, C)).toBe(20);
  });

  it('keeps an envelope an envelope when a replayed add names a key this scene lacks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    scene.replay([
      { name: 'kit:add', args: { id: G, kind: 'group', layer: 'main', pose: box(100), data: {}, parent: null, index: 0, dependsOn: 'children', derivePoseKey: 'union' } },
      { name: 'kit:add', args: { id: C, kind: 'mark', layer: 'main', pose: box(20), data: {}, parent: G, index: 0 } },
    ]);
    expect(isEnvelope(scene.get(G)!)).toBe(true);
    expect(worldX(scene as never, C)).toBe(20);
    warn.mockRestore();
  });
});

it('can save an envelope restored from history without a registered derivePose', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const options = { systemLayers: [{ id: 'main' as const }], composition: RECT_POSE_COMPOSITION };
    const scene = createScene<object, 'main', RectPose>(options);
    scene.add({ id: G, kind: 'group', layer: 'main', pose: box(100), data: {}, dependsOn: 'children', derivePose: union });
    scene.add({ id: C, kind: 'mark', layer: 'main', pose: box(20), data: {}, parent: G });
    scene.history.clear();
    scene.remove(G);
    const restored = loadScene(scene.toJSON(), { composition: RECT_POSE_COMPOSITION });
    restored.restoreHistory(JSON.parse(JSON.stringify(scene.serializeHistory())));
    expect(restored.undo()).toBe(true);
    expect(isEnvelope(restored.get(G)!)).toBe(true);
    expect(worldX(restored as never, C)).toBe(20);
    const savedAgain = loadScene(restored.toJSON(), { composition: RECT_POSE_COMPOSITION, unknownKeys: 'throw' });
    expect(isEnvelope(savedAgain.get(G)!)).toBe(true);
    expect(worldX(savedAgain as never, C)).toBe(20);
  } finally {
    warn.mockRestore();
  }
});
