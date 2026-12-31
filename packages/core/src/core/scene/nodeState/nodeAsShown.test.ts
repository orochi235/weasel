import { describe, expect, it } from 'vitest';
import { documentOf } from '../saving/documentOf';
import { documentPose, effectivePose } from '../posing/effectivePose';
import { nodeAsShown, nodeAsStored, nodesAsShown, shownGateSource } from './nodeAsShown';
import { createScene } from '../scene';
import { asNodeId, type RectPose } from '../types';

const ID = asNodeId('n1');

describe('nodeAsShown', () => {
  const entry = { data: (stored: never) => ({ ...(stored as object), draft: true }) };
  const overrides = { read: () => entry };

  it('follows a pose or flag written onto the stored node in place', () => {
    const node: { id: typeof ID; data: object; pose: { x: number }; hidden?: boolean } = {
      id: ID, data: { label: 'a' }, pose: { x: 0 },
    };
    const first = nodeAsShown(overrides, node);
    expect(nodeAsShown(overrides, node)).toBe(first);
    node.pose = { x: 5 };
    expect(nodeAsShown(overrides, node).pose).toEqual({ x: 5 });
    node.hidden = true;
    expect(nodeAsShown(overrides, node).hidden).toBe(true);
    delete node.hidden;
    expect('hidden' in nodeAsShown(overrides, node)).toBe(false);
  });
});

describe('a node already shown, read as the document holds it', () => {
  type Data = { gap: number };
  const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

  /** A node placed its data's `gap` past its own x and its dependency's, previewed at a gap of 50. */
  function previewed() {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const dep = scene.add({ kind: 'mark', layer: 'main', pose: box(100), data: { gap: 0 } });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: box(0), data: { gap: 1 }, dependsOn: [dep],
      derivePose: (node, [d]) => box(node.pose.x + d!.pose.x + (node.data as Data).gap),
    });
    scene.overrides.set(id, { data: () => ({ gap: 50 }) });
    const stored = scene.get(id)!;
    return { scene, id, stored, shown: nodeAsShown(scene.overrides, stored) };
  }

  it('derives its pose from the stored data', () => {
    const { scene, stored, shown } = previewed();
    expect(effectivePose(scene, shown).x).toBe(150);
    expect(documentPose(scene, shown)).toBe(documentPose(scene, stored));
    expect(documentPose(scene, shown).x).toBe(101);
    expect(effectivePose(documentOf(scene), shown).x).toBe(101);
  });

  it('keeps the pose of a copy, and follows an edit to the stored data', () => {
    const { scene, id, shown } = previewed();
    const copy = { ...shown, pose: box(1000) };
    expect(documentPose(scene, copy).x).toBe(1101);
    scene.update(id, { data: { gap: 2 } });
    expect(documentPose(scene, copy).x).toBe(1102);
  });
});

describe('nodeAsStored', () => {
  it('answers the stored node for one shown with its data and its flag overridden', () => {
    const node = { id: ID, data: { label: 'a' }, pose: { x: 0 } };
    const shown = nodeAsShown({ read: () => ({ data: () => ({ label: 'b' }), hidden: true }) }, node);
    expect(shown).toMatchObject({ data: { label: 'b' }, hidden: true });
    expect(nodeAsStored(shown)).toBe(node);
    const moved = nodeAsStored({ ...shown, pose: { x: 5 } });
    expect(moved).toEqual({ id: ID, data: { label: 'a' }, pose: { x: 5 } });
    expect('hidden' in moved).toBe(false);
  });
});

it('restores shown nodes when reading them in bulk through the document', () => {
  const scene = createScene({ systemLayers: [{ id: 'main' }] });
  const stored = { id: ID, layer: 'main', data: { label: 'stored' } };
  scene.overrides.set(ID, { data: () => ({ label: 'draft' }), hidden: true });
  const document = documentOf(scene);
  const nodes = [stored];
  const shown = nodesAsShown(scene.overrides, nodes);
  expect(shown[0]).toMatchObject({ data: { label: 'draft' }, hidden: true });
  expect(nodesAsShown(document.overrides, nodes)).toBe(nodes);
  expect(nodesAsShown(document.overrides, shown)[0]).toBe(stored);
  expect(shownGateSource({ overrides: document.overrides, get: () => shown[0] }).get(ID)).toBe(stored);
});
