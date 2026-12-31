/** Insert and delete ops read back from JSON, on nodes carrying functions a registry holds, or does not. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Path } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { POSE, type Data, type Layer } from 'core/scene/testing/makeScene';
import { asNodeId } from 'core/scene/types';
import { createDeleteOp } from './delete';
import { createInsertOp } from './create';
import { defaultOpRegistry } from './registry';
import type { Op } from '@weasel-js/history';

const warn = vi.hoisted(() => vi.fn<(channel: string, message: string) => void>());
vi.mock('@weasel-js/routing', async (actual) => ({ ...(await actual<typeof import('@weasel-js/routing')>()), dwarn: warn }));
beforeEach(() => warn.mockClear());

const layout = {
  snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [],
  reflowPoses: () => new Map(), commitDrop: () => [],
};
const link = (): Path | null => null;
const G = asNodeId('g');
const E = asNodeId('e');
const group = { id: G, kind: 'group' as const, layer: 'structures' as const, pose: POSE, data: { label: 'g' }, parent: null };
const edge = { ...group, id: E, kind: 'mark' as const, dependsOn: [G], derivePath: link };

const reloaded = (op: Op): Op => defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;

function setup(registered = true) {
  const scene = createScene<Data, Layer>({
    systemLayers: [{ id: 'structures' }],
    registry: registered ? { layout: { rows: layout }, derivePath: { link } } : {},
  });
  const fns = () => [scene.get(G)?.layout, scene.get(E)?.derivePath];
  return { scene, m: sceneMutators(scene), fns };
}

describe('a node read back from JSON', () => {
  it('gets its registered functions back when its delete is undone, the root and what went with it', () => {
    const { scene, m, fns } = setup();
    scene.add({ ...group, layout });
    scene.add(edge);
    const del = createDeleteOp({ node: m.getNode(G)! });
    del.apply(m);
    const undo = reloaded(del).invert();
    undo.apply(m);
    expect(fns()).toEqual([layout, link]);
    undo.invert().apply(m);
    reloaded(undo).apply(m);
    expect(fns()).toEqual([layout, link]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('gets them back when its insert is redone', () => {
    const { scene, m, fns } = setup();
    const insert = createInsertOp({ node: { ...group, layout } });
    const insertEdge = createInsertOp({ node: edge });
    insert.apply(m);
    insertEdge.apply(m);
    scene.remove(G);
    for (const op of [insert, insertEdge]) reloaded(op).apply(m);
    expect(fns()).toEqual([layout, link]);
  });

  it('comes back without one the registry never held, or no longer holds, with a warning', () => {
    const a = setup(false);
    a.scene.add({ ...group, layout });
    a.scene.add(edge);
    const lost = createDeleteOp({ node: a.m.getNode(G)! });
    lost.apply(a.m);
    reloaded(lost).invert().apply(a.m);
    expect(a.fns()).toEqual([undefined, undefined]);
    expect(warn.mock.calls.map(([, message]) => message)).toEqual([
      expect.stringMatching(/"g" restored without its layout/), expect.stringMatching(/"e" restored without its derived path/),
    ]);

    const b = setup();
    b.scene.add({ ...group, layout });
    const del = createDeleteOp({ node: b.m.getNode(G)! });
    del.apply(b.m);
    const later = setup(false);
    const undo = reloaded(del).invert();
    undo.apply(later.m);
    expect(later.fns()[0]).toBeUndefined();
    // The key is kept for a scene that does register it.
    reloaded(undo).apply(b.m);
    expect(b.fns()[0]).toBe(layout);
  });
});

it('a live op puts back the functions it holds, registered or not', () => {
  const { scene, m, fns } = setup(false);
  scene.add({ ...group, layout });
  scene.add(edge);
  const del = createDeleteOp({ node: m.getNode(G)! });
  del.apply(m);
  del.invert().apply(m);
  expect(fns()).toEqual([layout, link]);
  expect(warn).not.toHaveBeenCalled();
});
