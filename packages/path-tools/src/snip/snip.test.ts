import { describe, expect, it, vi } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { ActionDisabledReason, type ImmediateInvoker, type NodeId } from '@weasel-js/routing';
import { asNodeId } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { planSnip, snipPathAction } from './snip';

interface StubNode { id: NodeId; kind: 'mark'; layer: string; pose: unknown; data: unknown; parent: NodeId | null }

/** Nodes storing their polygon as the pose, back to front in the order given. */
function setup(paths: Record<string, string>, selected: string[] = [], extra: Record<string, unknown> = {}) {
  const nodes = new Map<string, StubNode>();
  for (const [id, d] of Object.entries(paths)) {
    nodes.set(id, { id: asNodeId(id), kind: 'mark', layer: 'main', pose: pathFromD(d), data: {}, parent: null });
  }
  const scene = {
    overrides: { read: () => undefined },
    get: (id: NodeId) => nodes.get(id),
    childrenOf: () => [],
    get roots() { return [...nodes.keys()].map(asNodeId); },
    renderOrderNodes: () => [...nodes.values()],
  };
  let current = selected;
  const selection = { get: () => current, set: vi.fn((next: string[]) => { current = next; }) };
  const batches: Array<{ ops: Op[]; label: string }> = [];
  const applyOps = vi.fn((ops: Op[], label: string) => { batches.push({ ops, label }); });
  const deps = { scene, operands: selection, applyOps, ...extra } as never;
  return { deps, batches, operands: selection, nodes };
}

const poseOf = (op: Op) => Array.from(((op.args as { to: PolygonPath }).to).coords);
const run = (a: { invoker?: unknown }, deps: never, params?: Record<string, unknown>) =>
  (a.invoker as ImmediateInvoker).run(deps, params);

describe('snipPathAction', () => {
  const walls = { w1: 'M10 -10 V10', w2: 'M20 -10 V10' };

  it('removes the clicked piece between two crossings, in one undo step', () => {
    const { deps, batches } = setup({ line: 'M0 0 H30', ...walls });
    run(snipPathAction, deps, { press: { x: 15, y: 2 }, radiusPx: 3 });
    expect(batches).toHaveLength(1);
    expect(batches[0].label).toBe('Snip');
    expect(poseOf(batches[0].ops[0])).toEqual([0, 0, 10, 0, 20, 0, 30, 0]);
  });

  it('is disabled with no press to cut at, and enabled by a click or a press that reaches a piece', () => {
    // Shrunk by the scene-command property: two strokes, and the command run with no click.
    const { deps } = setup({ a: 'M-100 0 H-90', b: 'M-100 0 H-90' });
    expect(snipPathAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
    expect(snipPathAction.enabled!(deps, undefined, undefined, { press: { x: 500, y: 500 } })).toBe(ActionDisabledReason.NotApplicable);
    expect(snipPathAction.enabled!(deps, { x: 500, y: 500 })).toBe(true);
    const walled = setup({ line: 'M0 0 H30', ...walls });
    expect(snipPathAction.enabled!(walled.deps, undefined, undefined, { press: { x: 15, y: 2 }, radiusPx: 3 })).toBe(true);
  });

  it('snips the topmost stroke under the click', () => {
    const { deps, batches } = setup({ line: 'M0 0 H30', ...walls });
    run(snipPathAction, deps, { press: { x: 20, y: 6 } });
    expect((batches[0].ops[0].args as { id: string }).id).toBe('w2');
  });

  it('deletes a stroke with nothing left of it', () => {
    const { deps, batches } = setup({ stub: 'M10 0 H20', ...walls }, ['stub']);
    run(snipPathAction, deps, { press: { x: 15, y: 0 }, radiusPx: 3 });
    expect(batches[0].ops.map((op) => op.name)).toEqual(['delete', 'setSelection']);
    expect((batches[0].ops[1].args as { to: readonly string[] }).to).toEqual([]);
  });

  it('passes over a stroke whose deletion would remove a node depending on it', () => {
    const dependsOn = { removalClosure: (ids: readonly string[]) => (ids[0] === 'stub' ? ['stub', 'label'] : [...ids]) };
    const { deps, batches } = setup({ stub: 'M10 0 H20', ...walls }, [], {});
    Object.assign((deps as { scene: object }).scene, dependsOn);
    expect(planSnip(deps, { press: { x: 15, y: 0 }, radiusPx: 3 })).toBeNull();
    run(snipPathAction, deps, { press: { x: 15, y: 0 }, radiusPx: 3 });
    expect(batches).toHaveLength(0);
    // A partial snip of a stroke with dependents leaves the node, so it still goes ahead.
    const partial = setup({ line: 'M0 0 H30', ...walls });
    Object.assign((partial.deps as { scene: object }).scene, { removalClosure: (ids: readonly string[]) => [...ids, 'label'] });
    run(snipPathAction, partial.deps, { press: { x: 15, y: 2 }, radiusPx: 3 });
    expect(partial.batches).toHaveLength(1);
  });

  it("plans from a hover's pointer what the click would cut, and cuts nothing", () => {
    const { deps, batches } = setup({ line: 'M0 0 H30', ...walls });
    const plan = planSnip(deps, { world: { x: 15, y: 2 }, radiusPx: 3 })!;
    expect(plan.target.id).toBe('line');
    expect(Array.from(plan.result.removed.coords)).toEqual([10, 0, 20, 0]);
    expect(batches).toHaveLength(0);
  });

  it('snips a leaf drawn as its rect pose alone, writing the path it is left with', () => {
    const { deps, batches, nodes } = setup(walls);
    nodes.set('box', {
      id: asNodeId('box'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 30, height: 20 }, data: { tag: 1 }, parent: null,
    });
    // The walls are drawn first, so the box is topmost under the click.
    run(snipPathAction, deps, { press: { x: 15, y: 1 }, radiusPx: 3 });
    expect(batches).toHaveLength(1);
    const set = batches[0].ops.find((op) => op.name === 'setData')!;
    expect((set.args as { from: unknown }).from).toEqual({ tag: 1 });
    const to = (set.args as { to: { tag: number; path: PolygonPath } }).to;
    expect(to.tag).toBe(1);
    // The top edge loses its stretch between the walls: the rest runs open from x 20 round to x 10.
    expect(Array.from(to.path.coords)).toEqual([20, 0, 30, 0, 30, 20, 0, 20, 0, 0, 10, 0]);
  });

  it('reaches a stroke as far on screen as the other pickers do under non-uniform zoom', () => {
    const view = { get: () => ({ scale: { x: 1, y: 4 } }) };
    const { deps } = setup({ top: 'M0 -5 H30', bottom: 'M0 5 H30', post: 'M15 -10 V10' }, [], { view });
    // 4 world units right of the post is 4 px on screen, inside the default 6 px reach.
    expect(planSnip(deps, { press: { x: 19, y: 0 } })?.target.id).toBe('post');
  });

  it('misses a stroke past its screen reach along the more zoomed axis', () => {
    const view = { get: () => ({ scale: { x: 4, y: 1 } }) };
    const { deps } = setup({ top: 'M0 -20 H30', bottom: 'M0 20 H30', post: 'M15 -30 V30' }, [], { view });
    // 4 world units right of the post is 16 px on screen, outside the default 6 px reach.
    expect(planSnip(deps, { press: { x: 19, y: 0 } })).toBeNull();
    // 1 world unit right is 4 px, inside it.
    expect(planSnip(deps, { press: { x: 16, y: 0 } })?.target.id).toBe('post');
  });

  it('does nothing off every stroke, or on one nothing crosses', () => {
    const { deps, batches } = setup({ line: 'M0 0 H30', lone: 'M0 50 H30', ...walls });
    run(snipPathAction, deps, { press: { x: 15, y: 25 } });
    run(snipPathAction, deps, { press: { x: 15, y: 50 } });
    expect(batches).toHaveLength(0);
  });

  it('passes over a locked or hidden stroke for the one under it, and is not cut by a hidden one', () => {
    const { deps, batches } = setup({ line: 'M0 0 H30', ...walls, top: 'M0 1 H30' });
    const scene = (deps as { scene: Record<string, unknown> }).scene;
    scene.isLocked = (id: string) => id === 'top';
    scene.isHidden = (id: string) => id === 'w1';
    run(snipPathAction, deps, { press: { x: 15, y: 2 }, radiusPx: 3 });
    expect((batches[0].ops[0].args as { id: string }).id).toBe('line');
    expect(poseOf(batches[0].ops[0])).toEqual([20, 0, 30, 0]);
  });

  it('passes over a derived mark for the stroke under it, and is still cut by a derived one', () => {
    const { deps, batches, nodes } = setup({ line: 'M0 0 H30', ...walls, top: 'M0 1 H30' });
    const derive = () => pathFromD('M0 1 H30');
    Object.assign(nodes.get('top')!, { derivePath: derive });
    Object.assign(nodes.get('w1')!, { derivePose: () => pathFromD('M10 -10 V10') });
    run(snipPathAction, deps, { press: { x: 15, y: 2 }, radiusPx: 3 });
    expect((batches[0].ops[0].args as { id: string }).id).toBe('line');
    expect(poseOf(batches[0].ops[0])).toEqual([0, 0, 10, 0, 20, 0, 30, 0]);
  });

  it('builds the scene\'s outlines once per plan, not once per stroke it tries', () => {
    const paths = Object.fromEntries(Array.from({ length: 20 }, (_, k) => [`p${k}`, `M${k * 100} 0 H${k * 100 + 50}`]));
    const { deps } = setup(paths);
    const scene = (deps as { scene: { renderOrderNodes: () => unknown[] } }).scene;
    const walk = vi.spyOn(scene, 'renderOrderNodes');
    expect(planSnip(deps, { press: { x: 25, y: 500 } })).toBeNull();
    expect(walk.mock.calls.length).toBeLessThanOrEqual(2);
  });
});
