import { describe, expect, it } from 'vitest';
import { createHistory, type Op } from '@weasel-js/history';
import {
  ActionDisabledReason, actionBindings, matchSpec, type ActionDeps, type ImmediateInvoker, type NodeId,
} from '@weasel-js/routing';
import { asNodeId, createScene, defaultCommitAdapter } from '@weasel-js/core';
import { PATH_L, PATH_M, PATH_Z, pathFromD } from '@weasel-js/geom';
import { releaseCompoundAction } from './releaseCompound';

type Data = { path?: unknown; label?: string; stroke?: unknown; constraints?: unknown; warp?: unknown };
type Pose = { x: number; y: number; width: number; height: number };

const box = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });
const square = (x: number) => pathFromD(`M${x} 0 H${x + 10} V10 H${x} Z`);

/** A group holding [below, compound, above], with one more shape over the group, committing through a history. */
function setup(compoundData: Partial<Data> = {}) {
  const scene = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }] });
  const leaf = { kind: 'mark' as const, layer: 'default' as const };
  const g = scene.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 100, height: 10 }, data: {} });
  scene.add({ ...leaf, id: asNodeId('below'), parent: g, pose: box(0), data: { path: square(0) } });
  scene.add({
    ...leaf, id: asNodeId('compound'), parent: g, pose: { x: 20, y: 0, width: 30, height: 10 },
    data: { path: pathFromD('M20 0 H30 V10 H20 Z M40 0 H50 V10 H40 Z'), label: 'two squares', ...compoundData },
  });
  scene.add({ ...leaf, id: asNodeId('above'), parent: g, pose: box(60), data: { path: square(60) } });
  scene.add({ ...leaf, id: asNodeId('top'), pose: box(80), data: { path: square(80) } });
  let held: NodeId[] = [];
  const operands = { get: () => held, set: (next: readonly NodeId[]) => { held = [...next]; } };
  const history = createHistory(defaultCommitAdapter(scene as never, {
    getSelection: () => held, setSelection: (next) => operands.set(next),
  }));
  const applyOps = (ops: Op[], label: string) => history.applyOps(ops, label);
  const deps = { scene, operands, applyOps } as unknown as ActionDeps;
  const release = (...ids: string[]) => {
    held = ids.map(asNodeId);
    (releaseCompoundAction.invoker as ImmediateInvoker).run(deps);
    return held;
  };
  const enabled = (...ids: string[]) => {
    held = ids.map(asNodeId);
    return releaseCompoundAction.enabled!(deps);
  };
  return { scene, g, history, release, enabled };
}

describe('releaseCompoundAction', () => {
  it('gives each piece of a compound whose pose is derived its own subpath, deriving nothing', () => {
    const { scene, release } = setup();
    // The compound's box follows `top`, where it is already stored: each piece must not draw the whole again.
    const compound = scene.get(asNodeId('compound'))!;
    scene.add({
      kind: 'mark', layer: 'default', id: asNodeId('derived'), pose: compound.pose, data: compound.data,
      dependsOn: [asNodeId('top')], derivePose: () => ({ x: 20, y: 0, width: 30, height: 10 }),
    });
    const out = release('derived');
    expect(out).toHaveLength(2);
    for (const piece of out) {
      const node = scene.get(piece)!;
      expect(node.derivePose).toBeUndefined();
      expect(node.derivePath).toBeUndefined();
      expect(node.dependsOn).toBeUndefined();
    }
    expect(out.map((id) => scene.get(id)!.pose)).toEqual([box(20), box(40)]);
  });

  it('leaves the pieces in the group, where the compound path was in the stack, and selects them', () => {
    const { scene, g, release } = setup();
    const out = release('compound');
    expect(out).toHaveLength(2);
    expect(scene.childrenOf(g)).toEqual([asNodeId('below'), ...out, asNodeId('above')]);
    expect(scene.roots).toEqual([g, asNodeId('top')]);
    expect(out.map((id) => scene.get(id)!.pose)).toEqual([box(20), box(40)]);
    expect(scene.get(out[0])!.data.label).toBe('two squares');
  });

  it("drops from each piece what named the compound path's anchors or how it was drawn", () => {
    const { scene, release } = setup({ constraints: [{ kind: 'fixed', anchors: [5] }], warp: { kind: 'held' } });
    for (const piece of release('compound')) {
      expect(scene.get(piece)!.data).not.toHaveProperty('constraints');
      expect(scene.get(piece)!.data).not.toHaveProperty('warp');
    }
  });

  it('gives each piece the per-anchor stroke widths and colors of its own anchors', () => {
    const vertexColors = Array.from({ length: 32 }, (_, i) => i / 32);
    const { scene, release } = setup({ stroke: { width: 1, vertexWidths: [1, 2, 3, 4, 5, 6, 7, 8], vertexColors } });
    const [a, b] = release('compound').map((piece) => scene.get(piece)!.data.stroke as {
      vertexWidths: number[]; vertexColors: number[];
    });
    expect(a.vertexWidths).toEqual([1, 2, 3, 4]);
    expect(b.vertexWidths).toEqual([5, 6, 7, 8]);
    expect(a.vertexColors).toEqual(vertexColors.slice(0, 16));
    expect(b.vertexColors).toEqual(vertexColors.slice(16));
  });

  it('carries per-anchor data by position where two subpaths share a point', () => {
    const { scene, release } = setup();
    const id = asNodeId('compound');
    const node = scene.get(id)!;
    scene.update(id, {
      data: { ...node.data, path: pathFromD('M20 0 H30 V10 H20 Z M30 0 H40 V10 H30 Z'), stroke: { width: 1, vertexWidths: [1, 2, 3, 4, 5, 6, 7, 8] } },
    });
    const [a, b] = release('compound').map((piece) => (scene.get(piece)!.data.stroke as { vertexWidths: number[] }).vertexWidths);
    expect(a).toEqual([1, 2, 3, 4]);
    expect(b).toEqual([5, 6, 7, 8]);
  });

  it('keeps a path with one subpath as it is', () => {
    const { scene, g, release } = setup();
    expect(release('below', 'compound')).toEqual([asNodeId('below'), expect.any(String), expect.any(String)]);
    expect(scene.childrenOf(g)).toHaveLength(4);
  });

  it('undoes as one step, selection included', () => {
    const { scene, g, history, release } = setup();
    const out = release('compound');
    expect(out).toHaveLength(2);
    history.undo();
    expect(scene.childrenOf(g)).toEqual(['below', 'compound', 'above'].map(asNodeId));
  });

  it('is enabled only when a selected path holds more than one subpath', () => {
    const { enabled } = setup();
    expect(enabled('compound')).toBe(true);
    expect(enabled('below', 'compound')).toBe(true);
    expect(enabled('below', 'top')).not.toBe(true);
    expect(enabled()).not.toBe(true);
  });

  it('is enabled for a subpath that opens after a close without its own move', () => {
    const { scene, enabled, release } = setup();
    const id = asNodeId('compound');
    const node = scene.get(id)!;
    const path = {
      ...pathFromD('M20 0 L30 0 L30 10 Z'),
      commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_Z, PATH_L, PATH_L, PATH_Z),
      coords: Float32Array.of(20, 0, 30, 0, 30, 10, 40, 0, 40, 10),
    };
    scene.update(id, { data: { ...node.data, path, stroke: { width: 1, vertexWidths: [1, 2, 3, 4, 5] } } });
    expect(enabled('compound')).toBe(true);
    const [a, b] = release('compound').map((piece) => (scene.get(piece)!.data.stroke as { vertexWidths: number[] }).vertexWidths);
    expect(a).toEqual([1, 2, 3]);
    expect(b).toEqual([Number.NaN, 4, 5]);
  });

  /** The compound path as `commands` over `points`, its widths numbering its anchors from 1. */
  function numbered(commands: number[], points: number[]) {
    const env = setup();
    const id = asNodeId('compound');
    const path = { ...pathFromD('M0 0 L1 1'), commands: Uint8Array.from(commands), coords: Float32Array.from(points) };
    const vertexWidths = Array.from({ length: points.length / 2 }, (_, i) => i + 1);
    env.scene.update(id, { data: { ...env.scene.get(id)!.data, path, stroke: { width: 1, vertexWidths } } });
    const widths = () => env.release('compound').map((piece) =>
      (env.scene.get(piece)!.data.stroke as { vertexWidths: number[] }).vertexWidths);
    return { ...env, widths };
  }

  it('gives each piece its own widths after a close that opens nothing', () => {
    const { widths } = numbered([PATH_Z, PATH_M, PATH_L, PATH_M, PATH_L], [0, 0, 10, 0, 20, 0, 30, 0]);
    expect(widths()).toEqual([[1, 2], [3, 4]]);
  });

  it('gives each piece its own widths where the first subpath opens without a move', () => {
    const { widths } = numbered([PATH_L, PATH_L, PATH_M, PATH_L], [10, 0, 10, 10, 20, 0, 30, 0]);
    expect(widths()).toEqual([[Number.NaN, 1, 2], [3, 4]]);
  });

  it('is disabled for one contour after a close that opens nothing', () => {
    const { enabled } = numbered([PATH_Z, PATH_M, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 0, 10, 10]);
    expect(enabled('compound')).toBe(ActionDisabledReason.NotApplicable);
  });

  it("keeps the compound path's children, lifted out beside its pieces", () => {
    const { scene, g, release } = setup();
    const kid = scene.add({ kind: 'mark', layer: 'default', parent: asNodeId('compound'), pose: box(25), data: { path: square(25) } });
    const out = release('compound');
    expect(scene.get(kid)).toBeDefined();
    // Placed at 25 inside the compound path at 20, it stays drawn at 45, now inside the group at 0.
    expect(scene.get(kid)!.pose).toEqual(box(45));
    expect(scene.childrenOf(g)).toEqual([asNodeId('below'), ...out, kid, asNodeId('above')]);
  });

  it('is disabled, rather than throwing, when the release would remove a locked node', () => {
    const { scene, enabled, release } = setup();
    const kid = scene.add({ kind: 'mark', layer: 'default', parent: asNodeId('compound'), pose: box(25), data: { path: square(25) } });
    scene.setLocked(kid, true);
    expect(enabled('compound')).toBe(ActionDisabledReason.Locked);
    expect(() => release('compound')).not.toThrow();
    expect(scene.get(asNodeId('compound'))).toBeDefined();
  });

  it('binds Shift on the key that types | on a US layout, whatever this layout types there', () => {
    const spec = actionBindings(releaseCompoundAction)[0]!.spec;
    const shifted = { kind: 'key', shiftKey: true, altKey: false, ctrlKey: false, metaKey: false } as const;
    expect(matchSpec({ ...shifted, key: '|', code: 'Backslash' }, spec, false)).toBe(true);
    // A German layout types ' with Shift on that key, and | only with AltGr on another.
    expect(matchSpec({ ...shifted, key: "'", code: 'Backslash' }, spec, false)).toBe(true);
  });
});
