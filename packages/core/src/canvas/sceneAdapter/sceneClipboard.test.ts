/** What a copy captures and where a paste lands it. */
import { describe, expect, it } from 'vitest';
import { linePath } from '@weasel-js/geom';
import { IDENTITY_POSE_COMPOSITION, RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { parseSnapshot, stringifySnapshot } from 'core/persistence/codec';
import { createScene } from 'core/scene/scene';
import type { DerivedDep, Node, RectPose, Scene } from 'core/scene/types';
import type { PasteOmission } from 'core/adapters/types';
import { sceneToAdapter } from './sceneAdapter';
import { createPageRun } from 'core/pages/pageNodes';

type D = { label: string };
type S = Scene<D, 'main', RectPose>;

const rect = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });
const between = (_n: Node<unknown, string, RectPose>, deps: readonly (DerivedDep<RectPose> | undefined)[]) => {
  const from = deps[0]?.pose;
  const to = deps[1]?.pose;
  return from && to ? linePath({ x: from.x, y: from.y }, { x: to.x, y: to.y }) : null;
};

function paste(scene: S, ids: string[], ctx?: { dropPoint?: { x: number; y: number } }) {
  const adapter = sceneToAdapter(scene);
  const omitted: PasteOmission[] = [];
  const created = adapter.commitPaste(adapter.snapshotSelection(ids), { dx: 0, dy: 0 }, { ...ctx, onOmit: (o) => omitted.push(o) });
  return { created, omitted, byLabel: new Map(created.map((n) => [n.data.label, n])) };
}

describe('copying with a page selected', () => {
  it('carries the hidden source of a derived node on that page', () => {
    const scene: S = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const page = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 500, height: 500 }, data: { label: 'page' }, page: {} } as never);
    const a = scene.add({ kind: 'mark', layer: 'main', parent: page, pose: rect(0), data: { label: 'a' } });
    const h = scene.add({ kind: 'mark', layer: 'main', parent: page, pose: rect(100), data: { label: 'h' } });
    scene.setHidden(h, true);
    const edge = scene.add({
      kind: 'mark', layer: 'main', parent: page, pose: rect(0), data: { label: 'edge' }, dependsOn: [a, h], derivePath: between,
    });
    const { byLabel, omitted } = paste(scene, [page, a, edge]);
    expect(omitted).toEqual([]);
    expect(byLabel.has('edge')).toBe(true);
  });
});

describe('pasting a path effect with its sources', () => {
  it('names the pasted sources in its record of those it found hidden', () => {
    const scene: S = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data: { label: 'a' } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: rect(100), data: { label: 'b' } });
    const fx = scene.add({
      kind: 'mark', layer: 'main', pose: rect(0), dependsOn: [a, b], derivePath: between,
      data: { label: 'fx', pathEffect: { kind: 'tween', steps: 1, hideSources: true, foundHidden: [b] } } as D,
    });
    const { byLabel } = paste(scene, [a, b, fx]);
    expect(byLabel.get('fx')!.data).toMatchObject({ pathEffect: { foundHidden: [byLabel.get('b')!.id] } });
  });
});

describe('pasting at a drop point', () => {
  it('lands the cluster by the nodes it places, not an edge whose stored pose its path does not follow', () => {
    const scene: S = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: rect(500, 500), data: { label: 'a' } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: rect(700, 500), data: { label: 'b' } });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { label: 'edge' },
      dependsOn: [a, b], derivePath: between,
    });
    const { byLabel } = paste(scene, [a, b, edge], { dropPoint: { x: 100, y: 100 } });
    expect(byLabel.get('a')!.pose).toMatchObject({ x: 100, y: 100 });
    expect(byLabel.get('b')!.pose).toMatchObject({ x: 300, y: 100 });
  });
});

describe('pasting onto a page', () => {
  it('keeps a world-space subtree together when pasting it into a container on a page', () => {
    const scene = createScene<D, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION,
    });
    const run = createPageRun(scene, [{ id: 'page', width: 100, height: 100 }], { layer: 'main' });
    const target = scene.add({
      kind: 'group', layer: 'main', parent: scene.childrenOf(run)[0]!, pose: rect(0), data: { label: 'target' },
    });
    const group = scene.add({ kind: 'group', layer: 'main', pose: rect(10), data: { label: 'group' } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: rect(40), data: { label: 'child' } });
    const adapter = sceneToAdapter(scene, { pasteInto: () => target });
    const [root, child] = adapter.commitPaste(adapter.snapshotSelection([group]), { dx: 200, dy: 0 });
    expect(root!.parent).toBe(target);
    expect(root!.pose.x).toBeLessThan(110);
    expect(child!.pose.x - root!.pose.x).toBe(30);
  });

  it('puts each root on its page\'s layer, as an insert there would', () => {
    type L = 'back' | 'main';
    const scene = createScene<D, L, RectPose>({ systemLayers: [{ id: 'back' }, { id: 'main' }] });
    createPageRun(scene, [{ id: 'p1', width: 500, height: 500 }], { layer: 'main' });
    const a = scene.add({ kind: 'mark', layer: 'back', pose: rect(10, 10), data: { label: 'a' } });
    const adapter = sceneToAdapter(scene);
    const created = adapter.commitPaste(adapter.snapshotSelection([a]), { dx: 0, dy: 0 });
    expect(created.map((n) => n.layer)).toEqual(['main']);
  });
});

describe('clipboard snapshot values and frames', () => {
  it('keeps top-level typed data through a detached snapshot and a JSON paste', () => {
    const scene = createScene<Uint8Array, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const data = new Uint8Array([2, 7]);
    const id = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data });
    const adapter = sceneToAdapter(scene);
    const clip = adapter.snapshotSelection([id]);
    data[0] = 9;
    const saved = parseSnapshot(stringifySnapshot(clip));
    const [pasted] = adapter.commitPaste(saved, { dx: 0, dy: 0 });
    expect(pasted!.data).toBeInstanceOf(Uint8Array);
    expect(Array.from(pasted!.data)).toEqual([2, 7]);
  });

  it('uses the copied parent frame even when its hidden child is captured first', () => {
    const scene: S = createScene({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const group = scene.add({ kind: 'group', layer: 'main', pose: rect(100), data: { label: 'group' } });
    const child = scene.add({ kind: 'mark', layer: 'main', parent: group, pose: rect(10), data: { label: 'child' } });
    scene.setHidden(group, true);
    const edge = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data: { label: 'edge' }, dependsOn: [child], derivePath: between });
    const outline = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data: { label: 'outline' }, dependsOn: [group], derivePath: between });
    const { byLabel } = paste(scene, [edge, outline]);
    expect(byLabel.get('child')).toMatchObject({ parent: byLabel.get('group')!.id, pose: { x: 10 } });
  });

  it('omits a child-derived group whose derivation did not survive JSON', () => {
    const scene: S = createScene({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({
      kind: 'group', layer: 'main', pose: rect(0), data: { label: 'group' }, dependsOn: 'children', derivePath: between,
    });
    const adapter = sceneToAdapter(scene);
    const clip = JSON.parse(JSON.stringify(adapter.snapshotSelection([group])));
    const omitted: PasteOmission[] = [];
    expect(adapter.commitPaste(clip, { dx: 0, dy: 0 }, { onOmit: (why) => omitted.push(why) })).toEqual([]);
    expect(omitted).toEqual([{ id: group, reason: 'derivation-not-registered' }]);
  });
});

describe('copying a derived node whose source cannot be selected', () => {
  it.each(['itself', 'its group', 'its layer'] as const)('carries a source hidden by %s, still hidden once pasted', (by) => {
    const scene = createScene<D, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off' }] });
    const group = scene.add({ kind: 'group', layer: 'main', pose: rect(0), data: { label: 'group' } });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data: { label: 'a' } });
    const h = scene.add({
      kind: 'mark', layer: by === 'its layer' ? 'off' : 'main', parent: by === 'its group' ? group : null, pose: rect(100), data: { label: 'h' },
    });
    const edge = scene.add({ kind: 'mark', layer: 'main', pose: rect(0), data: { label: 'edge' }, dependsOn: [a, h], derivePath: between });
    if (by === 'its layer') scene.setLayerVisible('off', false);
    else scene.setHidden(by === 'itself' ? h : group, true);
    const { byLabel, omitted } = paste(scene as never, [a, edge]);
    expect(omitted).toEqual([]);
    expect(byLabel.get('edge')!.dependsOn).toEqual([byLabel.get('a')!.id, byLabel.get('h')!.id]);
    expect(byLabel.get('h')!.hidden).toBe(true);
    expect(byLabel.get('a')!.hidden).toBeUndefined();
  });
});

describe('pasting a group with a layout no registry names', () => {
  it('keeps the live strategy, a class\'s included, and drops what JSON left of one', () => {
    class Row {
      childPoses() { return new Map(); }
      getDropTargets() { return []; }
      reflowPoses() { return new Map(); }
      commitDrop() { return []; }
      readonly snap = { kind: 'none' };
    }
    const layout = new Row() as never;
    const scene: S = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: rect(0), data: { label: 'g' }, layout });
    expect(paste(scene, [g]).byLabel.get('g')!.layout).toBe(layout);
    const adapter = sceneToAdapter(scene);
    const parsed = JSON.parse(JSON.stringify(adapter.snapshotSelection([g])));
    expect(adapter.commitPaste(parsed, { dx: 0, dy: 0 })[0]!.layout).toBeUndefined();
  });
});

describe('pasting a snapshot that lists a child before its parent', () => {
  it('returns the parent first, so inserts in that order find it', () => {
    const scene: S = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: rect(0), data: { label: 'g' } });
    scene.add({ kind: 'mark', layer: 'main', parent: g, pose: rect(1), data: { label: 'a' } });
    scene.add({ kind: 'mark', layer: 'main', parent: g, pose: rect(2), data: { label: 'b' } });
    const adapter = sceneToAdapter(scene);
    const { items } = adapter.snapshotSelection([g]);
    const [group, a, b] = items;
    const created = adapter.commitPaste({ items: [a, b, group] } as never, { dx: 0, dy: 0 });
    expect(created.map((n) => (n.data as D).label)).toEqual(['g', 'a', 'b']);
    for (const node of created) scene.add(node as never);
    expect(scene.childrenOf(created[0]!.id)).toEqual([created[1]!.id, created[2]!.id]);
  });
});
