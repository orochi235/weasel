import { describe, expect, it, vi } from 'vitest';
import { createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import { asNodeId, type RectPose } from '@weasel-js/core';
import { stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { solid, solidStroke } from '@weasel-js/paint';
import type { Action } from '@weasel-js/routing';
import { makeSelection, ongoingInvoker } from './paintActionTestUtils';
import { setFillAction } from './setFill';

type Data = Record<string, unknown>;
const RED = { paint: solid('#ff0000ff') };
const BLUE = { paint: solid('#0000ffff') };
const YELLOW = { paint: solid('#ffff00ff') };
const pose: RectPose = { x: 0, y: 0, width: 10, height: 10 };

/** A scene of `[id, data, parent]` nodes, those with a child being groups. */
function rig(nodes: [string, Data, string?][]) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const parents = new Set(nodes.map(([, , parent]) => parent));
  const add = ([id, data, parent]: [string, Data, string?]) => scene.add({
    id: asNodeId(id), kind: parents.has(id) ? 'group' : 'mark', layer: 'main', data, pose,
    ...(parent ? { parent: asNodeId(parent) } : {}),
  });
  nodes.forEach(add);
  const applyOps = vi.fn((ops, label) => { scene.applyBatch(ops, label, defaultCommitAdapter(scene as never)); });
  const data = (id: string) => scene.get(asNodeId(id))?.data as Data;
  const start = (action: Action, ids: string[], params: Data) => {
    const deps = stubDeps({ scene, operands: makeSelection(ids), applyOps });
    const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps, params } as never;
    const h = ongoingInvoker(action).start(ctx, { params });
    return { ...h, commit: () => h.onEnd?.(ctx, 'commit') };
  };
  return { scene, add, applyOps, data, start };
}

describe('a paint gesture whose scene changes under it', () => {
  const family = (): [string, Data, string?][] => [['g', { fill: RED }], ['c', { fill: 'inherit' }, 'g']];

  it('writes a child given its own fill mid-gesture', () => {
    const { scene, data, start } = rig(family());
    const h = start(setFillAction, ['g', 'c'], { paint: BLUE.paint });
    scene.update(asNodeId('c'), { data: { fill: YELLOW } });
    expect(h.previewData?.('c')?.value).toEqual({ fill: BLUE });
    h.commit();
    expect([data('g').fill, data('c').fill]).toEqual([BLUE, BLUE]);
  });

  it('previews another field’s edit without waiting for a move', () => {
    const { scene, data, start } = rig([['a', { fill: RED, stroke: solidStroke('#000000ff', 1) }]]);
    const h = start(setFillAction, ['a'], { paint: BLUE.paint });
    const stroke = solidStroke('#ff0000ff', 1);
    scene.update(asNodeId('a'), { data: { ...data('a'), stroke } });
    expect(h.previewData?.('a')?.value).toEqual({ fill: BLUE, stroke });
  });

  it('hands back one preview object until the scene or the paint changes', () => {
    const { start } = rig([['a', { fill: RED }]]);
    const h = start(setFillAction, ['a'], { paint: BLUE.paint });
    expect(h.previewData?.('a')?.value).toBe(h.previewData?.('a')?.value);
  });

  it('leaves a node put in a target’s place alone, and writes the other targets', () => {
    const { scene, add, data, start } = rig([['a', { fill: RED }], ['b', { fill: RED }]]);
    const h = start(setFillAction, ['a', 'b'], { paint: BLUE.paint });
    scene.remove(asNodeId('a'));
    add(['a', { fill: YELLOW }]);
    expect(h.previewIds?.()).toEqual(['b']);
    h.commit();
    expect([data('a').fill, data('b').fill]).toEqual([YELLOW, BLUE]);
  });

  it('writes and previews nothing while a target is locked', () => {
    const { scene, applyOps, start } = rig([['a', { fill: RED }], ['b', { fill: RED }]]);
    const h = start(setFillAction, ['a', 'b'], { paint: BLUE.paint });
    scene.setLocked(asNodeId('b'), true);
    expect(h.previewIds?.()).toEqual([]);
    h.commit();
    expect(applyOps).not.toHaveBeenCalled();
  });

  it('ignores the lock of a node put in a target’s place', () => {
    const { scene, add, data, start } = rig([['a', { fill: RED }], ['b', { fill: RED }]]);
    const h = start(setFillAction, ['a', 'b'], { paint: BLUE.paint });
    scene.remove(asNodeId('b'));
    add(['b', { fill: YELLOW }]);
    scene.setLocked(asNodeId('b'), true);
    h.commit();
    expect([data('a').fill, data('b').fill]).toEqual([BLUE, YELLOW]);
  });

  it('writes the child itself when the container it inherited from was replaced', () => {
    const { scene, add, data, start } = rig(family());
    const h = start(setFillAction, ['g', 'c'], { paint: BLUE.paint });
    scene.move(asNodeId('c'), null);
    scene.remove(asNodeId('g'));
    add(['g', { fill: YELLOW }]);
    h.commit();
    expect([data('g').fill, data('c').fill]).toEqual([YELLOW, BLUE]);
  });
});

describe('three generations painted together', () => {
  for (const [name, paint, painted] of [['a color', BLUE.paint, BLUE], ['None', null, {}]] as const) {
    it(`leave both inheriting ones inheriting under ${name}`, () => {
      const { data, start } = rig([['g', { fill: RED }], ['s', { fill: 'inherit' }, 'g'], ['m', { fill: 'inherit' }, 's']]);
      start(setFillAction, ['g', 's', 'm'], { paint }).commit();
      expect([data('g').fill, data('s').fill, data('m').fill]).toEqual([painted, 'inherit', 'inherit']);
    });
  }
});
