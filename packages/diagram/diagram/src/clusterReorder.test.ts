import { describe, expect, it, vi } from 'vitest';
import { createScene, RIGID_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import type { ActionDeps, ImmediateInvoker, InvocationCtx, NodeId } from '@weasel-js/routing';
import { diagramScene, type DiagramData } from './fromData';
import { withDiagramRegistry } from './edge';
import { createClusterReorderContribution, createStepReorderAction } from './clusterReorder';
import { REORDER_ACTION_ID } from './reorder';

const DATA: DiagramData = {
  nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }],
  edges: [],
  clusters: [{ id: 'rows', members: ['a', 'b'], reorder: 'y' }],
};

function setup(selected: string) {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: diagramScene(DATA) as never, registry: withDiagramRegistry(),
  });
  const report = vi.fn();
  const action = createStepReorderAction(report);
  const deps = { scene, operands: { get: () => [selected] } } as unknown as ActionDeps;
  const step = (axis: 'x' | 'y', step: -1 | 1) => {
    const params = { axis, step };
    const enabled = action.enabled!(deps, undefined, undefined, params) === true;
    (action.invoker as ImmediateInvoker).run(deps, params);
    return { enabled, reported: report.mock.calls.splice(0).length };
  };
  return { step };
}

describe('the step reorder action', () => {
  it('is enabled exactly where a step moves the selected member', () => {
    const top = setup('a');
    expect(top.step('y', 1)).toEqual({ enabled: true, reported: 1 });
    expect(top.step('y', -1)).toEqual({ enabled: false, reported: 0 });
    expect(top.step('x', 1)).toEqual({ enabled: false, reported: 0 });
    expect(setup('b').step('y', 1)).toEqual({ enabled: false, reported: 0 });
  });
});

describe('the reorder drag', () => {
  /** A row `k` of three members, `m2` laid half over `m1`, and a second row `j` holding `n`. */
  function drag(pressed: string, at: { x: number; y: number }) {
    const node = (id: string, x: number, y = 140) => ({ id, lines: [id], width: 60, height: 40, at: { x, y }, pinned: true });
    const row = (id: string, members: string[], y: number) => (
      { id, role: 'container' as const, label: id, members, reorder: 'x' as const, box: { x: 0, y, width: 500, height: 100 }, pinned: true });
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), composition: RIGID_POSE_COMPOSITION,
      initial: diagramScene({
        nodes: [node('m1', 60), node('m2', 90), node('m3', 260), node('n', 60, 340), node('loose', 600)],
        edges: [],
        containers: [row('k', ['m1', 'm2', 'm3'], 100), row('j', ['n'], 300)],
      }, { layout: 'none' }) as never,
    });
    const report = vi.fn();
    const action = createClusterReorderContribution(report).actions!.find((a) => a.id === REORDER_ACTION_ID)!;
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const ctx = (x: number) => ({
      world: { x, y: at.y }, drag: { start: at }, modifiers: {}, deps: { scene, nodeAtPoint: () => pressed },
    }) as unknown as InvocationCtx;
    const handle = action.invoker.start(ctx(at.x));
    return {
      scene, report,
      move: (x: number) => handle.onMove!(ctx(x)),
      release: (x: number) => handle.onEnd!(ctx(x), 'commit'),
      shown: () => scene.overrides.read('m3' as NodeId),
    };
  }

  it('picks up the member pressed where it lies over another', () => {
    const { report, release } = drag('m2', { x: 100, y: 160 });
    release(400);
    expect(report).toHaveBeenCalledExactlyOnceWith({ parent: 'k', order: ['m1', 'm3', 'm2'] });
  });

  it('still lands after a member only moved', () => {
    const { scene, report, release } = drag('m1', { x: 70, y: 160 });
    scene.setPose('m3' as NodeId, { ...scene.get('m3' as NodeId)!.pose, x: 300 });
    release(480);
    expect(report).toHaveBeenCalledExactlyOnceWith({ parent: 'k', order: ['m2', 'm3', 'm1'] });
  });

  it.each([
    ['the member is moved to another row', 'm1', 'j'],
    ['a member is taken out', 'm2', null],
    ['a member is added', 'loose', 'k'],
  ] as const)('changes nothing on release, and drops its preview, when %s mid-drag', (_what, id, parent) => {
    const { scene, report, move, release, shown } = drag('m1', { x: 70, y: 160 });
    move(400);
    expect(shown()).toBeDefined();
    scene.move(id as NodeId, parent as NodeId | null);
    release(400);
    expect(report).not.toHaveBeenCalled();
    expect(shown()).toBeUndefined();
  });

  it('changes nothing on release when a member is removed mid-drag', () => {
    const { scene, report, move, release, shown } = drag('m1', { x: 70, y: 160 });
    move(400);
    scene.remove('m2' as NodeId);
    release(400);
    expect(report).not.toHaveBeenCalled();
    expect(shown()).toBeUndefined();
  });
});
