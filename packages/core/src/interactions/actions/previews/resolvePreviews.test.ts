import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { asNodeId, type Scene } from 'core/scene/types';
import type { GesturePreviewSource } from '../../../canvas/frame/gestureBounds';
import { flattenPreviews, resolvePreviews } from './resolvePreviews';

interface Data {
  label: string;
}
interface Pose {
  x: number;
  y: number;
  width: number;
  height: number;
}

const AT = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });

type TestScene = Scene<Data, 'main', Pose>;

/** A parent with two children, plus a loose leaf. */
function makeScene(): { scene: TestScene; parent: string; kid: string; other: string; loose: string } {
  const scene = createScene<Data, 'main', Pose>({ systemLayers: [{ id: 'main' }], initial: [] });
  const parent = scene.add({ kind: 'group', layer: 'main', pose: AT(0), data: { label: 'parent' } });
  const kid = scene.add({ kind: 'mark', layer: 'main', pose: AT(1), data: { label: 'kid' }, parent });
  const other = scene.add({ kind: 'mark', layer: 'main', pose: AT(2), data: { label: 'other' }, parent });
  const loose = scene.add({ kind: 'mark', layer: 'main', pose: AT(3), data: { label: 'loose' } });
  return { scene, parent, kid, other, loose };
}

function source(
  poses: Record<string, Pose | undefined>,
  extra: Partial<GesturePreviewSource> = {},
): GesturePreviewSource {
  return {
    previewIds: () => Object.keys(poses),
    previewPose: (id) => poses[id] ?? null,
    ...extra,
  };
}

describe('resolvePreviews', () => {
  it('is empty when nothing is in flight', () => {
    const { scene } = makeScene();
    expect(resolvePreviews([], scene)).toEqual([]);
  });

  it('carries the interim pose and the committed data', () => {
    const { scene, loose } = makeScene();
    const [entry] = resolvePreviews([source({ [loose]: AT(99) })], scene);
    expect(entry?.pose).toEqual(AT(99));
    expect(entry?.data).toEqual({ label: 'loose' });
    expect(entry?.node.pose).toEqual(AT(3));
  });

  it('reads a source iterator once for root membership, pose, and data', () => {
    const { scene, loose } = makeScene();
    const ids = [loose].values();
    const [entry] = resolvePreviews([{
      previewIds: () => ids,
      previewPose: () => AT(99),
      previewData: () => ({ base: undefined, value: { label: 'preview' } }),
    }], scene);
    expect(entry).toMatchObject({ pose: AT(99), data: { label: 'preview' } });
  });

  it('takes a data-only preview, keeping the committed pose', () => {
    const { scene, loose } = makeScene();
    const dataOnly: GesturePreviewSource = {
      previewIds: () => [loose],
      previewData: () => ({ base: undefined, value: { label: 'edited' } }),
    };
    const [entry] = resolvePreviews([dataOnly], scene);
    expect(entry?.data).toEqual({ label: 'edited' });
    expect(entry?.pose).toEqual(AT(3));
  });

  it('poses an id no source poses where the scene overrides put it', () => {
    const { scene, loose } = makeScene();
    scene.overrides.hold().set([[asNodeId(loose), AT(42)]]);
    const [entry] = resolvePreviews([{ previewIds: () => [loose] }], scene);
    expect(entry?.pose).toEqual(AT(42));
    expect(entry?.data).toEqual({ label: 'loose' });
  });

  it('skips an id with no node — an insert previews before it has one', () => {
    const { scene } = makeScene();
    expect(resolvePreviews([source({ 'not-a-node': AT(1) })], scene)).toEqual([]);
  });

  it('merges sources first-non-null, so a tool-side preview wins', () => {
    const { scene, loose } = makeScene();
    const [entry] = resolvePreviews(
      [source({ [loose]: AT(7) }), source({ [loose]: AT(8) })],
      scene,
    );
    expect(entry?.pose).toEqual(AT(7));
  });

  describe('subtrees', () => {
    it('nests a previewed child under its previewed parent', () => {
      const { scene, parent, kid } = makeScene();
      const roots = resolvePreviews([source({ [parent]: AT(50), [kid]: AT(51) })], scene);
      expect(roots).toHaveLength(1);
      expect(roots[0]?.id).toBe(parent);
      expect(roots[0]?.children.map((c) => c.id)).toContain(kid);
    });

    it('poses a child in world, through its previewed container\'s frame', () => {
      const { scene, parent, kid } = makeScene();
      const [root] = resolvePreviews([source({ [parent]: AT(50), [kid]: AT(5) })], scene);
      expect(root?.children.find((c) => c.id === kid)?.pose).toEqual(AT(55));
    });

    it('brings the children a previewed frame carries, at the poses it carries them to', () => {
      const { scene, parent, other } = makeScene();
      const [root] = resolvePreviews([source({ [parent]: AT(50) })], scene);
      expect(root?.children.find((c) => c.id === other)?.pose).toEqual(AT(52));
    });

    it('poses a previewed child whose container is not previewing in world', () => {
      const { scene, parent, kid } = makeScene();
      scene.setPose(asNodeId(parent), AT(100));
      const [root] = resolvePreviews([source({ [kid]: AT(5) })], scene);
      expect(root?.pose).toEqual(AT(105));
    });

    it('leaves a previewed child a root of its own when the parent is not previewing', () => {
      const { scene, kid } = makeScene();
      const roots = resolvePreviews([source({ [kid]: AT(50) })], scene);
      expect(roots.map((r) => r.id)).toEqual([kid]);
    });

    it('lists a previewed node once when a previewed frame above its parent carries it', () => {
      const { scene, parent, kid } = makeScene();
      const grandkid = scene.add({ kind: 'mark', layer: 'main', pose: AT(4), data: { label: 'grandkid' }, parent: asNodeId(kid) });
      const roots = resolvePreviews([source({ [parent]: AT(50), [grandkid]: AT(6) })], scene);
      expect(roots.map((r) => r.id)).toEqual([parent]);
      expect(flattenPreviews(roots).filter((e) => e.id === grandkid)).toHaveLength(1);
    });

    it('does not pull in a sibling the gesture is not previewing when no frame carries it', () => {
      const { scene: framed } = makeScene();
      const scene = createScene<Data, 'main', Pose>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION });
      for (const id of framed.renderOrder()) {
        const n = framed.get(id)!;
        scene.add({ id, kind: n.kind, layer: 'main', pose: n.pose, data: n.data, ...(n.parent ? { parent: n.parent } : {}) });
      }
      const parent = framed.roots[0]!;
      const kid = framed.childrenOf(parent)[0]!;
      const roots = resolvePreviews([source({ [parent]: AT(50), [kid]: AT(51) })], scene);
      expect(flattenPreviews(roots).map((e) => e.node.data.label)).toEqual(['parent', 'kid']);
    });

    it('flattens parents before children', () => {
      const { scene, parent, kid, other, loose } = makeScene();
      const roots = resolvePreviews(
        [source({ [parent]: AT(1), [kid]: AT(2), [other]: AT(3), [loose]: AT(4) })],
        scene,
      );
      const labels = flattenPreviews(roots).map((e) => e.node.data.label);
      expect(labels[0]).toBe('parent');
      expect(labels.slice(1, 3).sort()).toEqual(['kid', 'other']);
      expect(labels).toContain('loose');
    });
  });

  it('marks the ids a gesture merely displaces as opaque', () => {
    const { scene, loose, kid } = makeScene();
    const roots = resolvePreviews(
      [source({ [loose]: AT(5), [kid]: AT(6) }, { previewOpaqueIds: () => [kid] })],
      scene,
    );
    const byLabel = new Map(flattenPreviews(roots).map((e) => [e.node.data.label, e.opaque]));
    expect(byLabel.get('kid')).toBe(true);
    expect(byLabel.get('loose')).toBe(false);
  });

  it('previews nothing for a proposed subtree whose outer parent the scene lost, without throwing', () => {
    const { scene } = makeScene();
    const adds = [
      { id: 'mark', kind: 'mark', layer: 'main', parent: 'box', pose: AT(5), data: { label: 'mark' } },
      { id: 'box', kind: 'group', layer: 'main', parent: 'deleted', pose: AT(4), data: { label: 'box' } },
    ] as const;
    expect(resolvePreviews([{ previewAdds: () => adds }], scene)).toEqual([]);
  });

  it('asks each source only about the ids it previews', () => {
    const { scene, kid, loose } = makeScene();
    // One handle answers the same pose whatever it is asked: it must not move the node another previews.
    const constant: GesturePreviewSource = { previewIds: () => [loose], previewPose: () => AT(70), previewData: () => ({ base: undefined, value: { label: 'held' } }) };
    const roots = resolvePreviews([constant, source({ [kid]: AT(80) })], scene);
    const byLabel = new Map(flattenPreviews(roots).map((e) => [e.node.data.label, e]));
    expect(byLabel.get('loose')?.pose).toEqual(AT(70));
    expect(byLabel.get('kid')?.data).toEqual({ label: 'kid' });
  });

  it('leaves out a previewed descendant of a container another source removes', () => {
    const { scene, parent, kid, loose } = makeScene();
    const removing: GesturePreviewSource = { previewRemoves: () => [parent] };
    const ids = flattenPreviews(resolvePreviews([source({ [kid]: AT(9), [loose]: AT(8) }), removing], scene)).map((e) => e.id);
    expect(ids).toEqual([loose]);
  });

  it('leaves out a node added under a container another source removes, and one added under that', () => {
    const { scene, parent } = makeScene();
    const adds = [
      { id: 'box', kind: 'group', layer: 'main', parent, pose: AT(4), data: { label: 'box' } },
      { id: 'mark', kind: 'mark', layer: 'main', parent: 'box', pose: AT(5), data: { label: 'mark' } },
    ] as const;
    expect(resolvePreviews([{ previewAdds: () => adds }, { previewRemoves: () => [parent] }], scene)).toEqual([]);
  });
});
