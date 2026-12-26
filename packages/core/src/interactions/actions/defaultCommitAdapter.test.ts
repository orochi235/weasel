import { describe, it, expect } from 'vitest';
import { createScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import type { ActionDeps } from '@weasel-js/routing';
import { createSetPoseOp } from 'core/ops/setPose';
import { commitOps, defaultCommitAdapter } from './defaultCommitAdapter';

interface D { color: string }
type L = 'main' | 'overlay';
interface P { x: number; y: number; width: number; height: number }

function fixture() {
  const scene = createScene<D, L, P>({
    systemLayers: [{ id: 'main' }, { id: 'overlay' }],
  });
  const box = scene.add({
    kind: 'group',
    layer: 'main',
    data: { color: '#eee' },
    pose: { x: 0, y: 0, width: 200, height: 200 },
  });
  const leaf = scene.add({
    kind: 'mark',
    layer: 'main',
    data: { color: '#f00' },
    pose: { x: 10, y: 10, width: 20, height: 20 },
  });
  return { scene, box, leaf };
}

describe('defaultCommitAdapter', () => {
  it('reads nodes, poses, and parents from the scene', () => {
    const { scene, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    expect(a.getNode(leaf as string)?.id).toBe(leaf);
    expect(a.getPose(leaf as string)).toEqual({ x: 10, y: 10, width: 20, height: 20 });
    expect(a.getParent(leaf as string)).toBeNull();
    expect(a.getNodes().map((n) => n!.id)).toContain(leaf);
  });

  it('setPose writes the pose into the scene', () => {
    const { scene, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    a.setPose(leaf as string, { x: 5, y: 6, width: 7, height: 8 });
    expect(scene.get(asNodeId(leaf as string))?.pose).toEqual({ x: 5, y: 6, width: 7, height: 8 });
  });

  it('setData writes the data payload into the scene', () => {
    const { scene, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    a.setData(leaf as string, { color: '#0f0' });
    expect(scene.get(asNodeId(leaf as string))?.data).toEqual({ color: '#0f0' });
  });

  it('setLayer writes the layer tag into the scene', () => {
    const { scene, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    a.setLayer(leaf as string, 'overlay');
    expect(scene.get(asNodeId(leaf as string))?.layer).toBe('overlay');
  });

  it('setParent reparents in the scene', () => {
    const { scene, box, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    a.setParent(leaf as string, box as string);
    expect(scene.get(asNodeId(leaf as string))?.parent).toBe(box);
  });

  it('selection ops write through the selection it is given, not the scene', () => {
    const { scene, leaf } = fixture();
    const writes: string[][] = [];
    const a = defaultCommitAdapter<P>(scene, {
      getSelection: () => [],
      setSelection: (ids) => { writes.push([...ids]); },
    });
    a.setSelection([leaf as string]);
    expect(writes).toEqual([[leaf]]);
    expect(scene.getSelection()).toEqual([]);
  });

  it('removeNode then insertNode round-trips a node', () => {
    const { scene, leaf } = fixture();
    const a = defaultCommitAdapter<P>(scene);
    const node = a.getNode(leaf as string)!;
    a.removeNode(leaf as string);
    expect(scene.get(asNodeId(leaf as string))).toBeUndefined();
    a.insertNode(node);
    expect(scene.get(asNodeId(leaf as string))?.id).toBe(leaf);
  });

  it('insertNode keeps a node unpickable', () => {
    const { scene } = fixture();
    const label = scene.add({
      kind: 'mark',
      layer: 'main',
      data: { color: '#00f' },
      pose: { x: 0, y: 0, width: 5, height: 5 },
      pickable: false,
    });
    const a = defaultCommitAdapter<P>(scene);
    const node = a.getNode(label as string)!;
    a.removeNode(label as string);
    a.insertNode(node);
    expect(scene.get(asNodeId(label as string))?.pickable).toBe(false);
  });
});

/** Deps as a dispatcher builds them: reading one the action did not declare throws. */
function declaredDeps(deps: Record<string, unknown>): ActionDeps {
  return new Proxy(deps, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && !(prop in target)) throw new Error(`undeclared deps.${prop}`);
      return Reflect.get(target, prop, receiver);
    },
  }) as ActionDeps;
}

describe('commitOps', () => {
  it.each([['scene'], ['scene and applyOps']])('commits with only %s declared, reading no other dep', (which) => {
    const { scene, leaf } = fixture();
    const from = scene.get(leaf)!.pose;
    const to = { ...from, x: 50 };
    const deps = which === 'scene' ? { scene } : { scene, applyOps: undefined };
    const committed = commitOps(declaredDeps(deps), [createSetPoseOp({ id: leaf, from, to })], 'Move');
    expect(committed).toBe(true);
    expect(scene.get(leaf)?.pose).toEqual(to);
  });

  it("answers an applyOps hook's false as not committed, and anything else as committed", () => {
    const { scene, leaf } = fixture();
    const from = scene.get(leaf)!.pose;
    const op = () => [createSetPoseOp({ id: leaf, from, to: { ...from, x: 50 } })];
    expect(commitOps(declaredDeps({ scene, applyOps: () => false }), op(), 'Move')).toBe(false);
    expect(commitOps(declaredDeps({ scene, applyOps: () => undefined }), op(), 'Move')).toBe(true);
    expect(commitOps(declaredDeps({ scene, applyOps: () => true }), op(), 'Move')).toBe(true);
  });
});
