/** Join's per-anchor widths and colors where a path takes its paint from its group. */
import { describe, expect, it } from 'vitest';
import type { ActionDeps, ImmediateInvoker, NodeId } from '@weasel-js/routing';
import { asNodeId, createScene, defaultCommitAdapter, type RectPose } from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import { joinPathsAction } from './cutJoin';

const RED = { color: '#ff0000' };
const RED_TO_GREEN = [1, 0, 0, 1, 0, 1, 0, 1];

/** What `a` stores once `b`, which starts where it ends, is joined into it, both in a group holding `group`. */
function joined(group: object, a: object, b: object) {
  const scene = createScene<unknown, 'default', RectPose>({ systemLayers: [{ id: 'default' }] });
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 40, height: 10 }, data: group });
  const add = (id: string, x: number, data: object) => scene.add({
    id: asNodeId(id), kind: 'mark', layer: 'default', parent: asNodeId('g'), pose: { x, y: 0, width: 10, height: 10 },
    data: { path: pathFromD('M0 0 L10 10'), ...data },
  });
  add('a', 0, a);
  add('b', 20, b);
  let held: readonly NodeId[] = [asNodeId('a'), asNodeId('b')];
  const operands = { get: () => held, set: (next: readonly NodeId[]) => { held = next; } };
  const commit = defaultCommitAdapter(scene, { getSelection: () => [...held], setSelection: operands.set });
  const deps = { scene, operands, applyOps: (ops: never[], label: string) => scene.applyBatch(ops, label, commit) } as unknown as ActionDeps;
  expect(joinPathsAction.enabled!(deps)).toBe(true);
  (joinPathsAction.invoker as ImmediateInvoker).run(deps);
  expect(scene.get(asNodeId('b'))).toBeUndefined();
  return scene.get(asNodeId('a'))!.data as { stroke?: unknown; fill?: unknown; vertexColors?: number[] };
}

describe('Join of paths that inherit their paint', () => {
  it('shows a path with no vertex colors in the solid fill it inherits', () => {
    const made = joined({ fill: { paint: { color: '#0000ff' } } }, { vertexColors: RED_TO_GREEN, fill: { paint: RED } }, { fill: 'inherit' });
    // The fills differ, so each anchor stores the color it showed, over white.
    expect(made.fill).toEqual({ paint: { color: '#ffffff' } });
    expect(made.vertexColors).toEqual([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 1]);
  });

  it('writes the kept path\'s inherited stroke out with the widths it takes on', () => {
    const made = joined({ stroke: { paint: RED, width: 2 } }, { stroke: 'inherit' }, { stroke: { paint: RED, width: 4, vertexWidths: [1, 3] } });
    expect(made.stroke).toEqual({ paint: RED, width: 2, vertexWidths: [2, 2, 1, 3] });
  });

  it('leaves the kept path\'s stroke inherited where there is nothing per anchor to store', () => {
    const made = joined({ stroke: { paint: RED, width: 2 } }, { stroke: 'inherit' }, { stroke: { paint: RED, width: 4 } });
    expect(made.stroke).toBe('inherit');
  });

  it('drops the other path\'s widths where the kept path shows no stroke for them to shape', () => {
    const made = joined({}, { stroke: 'inherit' }, { stroke: { paint: RED, width: 4, vertexWidths: [1, 3] } });
    expect(made.stroke).toBe('inherit');
  });
});
