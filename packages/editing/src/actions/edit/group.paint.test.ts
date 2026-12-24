/** Grouping and ungrouping leave the paint each node shows as it was. */
import { describe, expect, it } from 'vitest';
import { createScene, inheritedPaintIn } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose } from '@weasel-js/core';
import { solid, solidStroke } from '@weasel-js/paint';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { groupAction, ungroupAction } from './group';

type Data = Record<string, unknown>;
const RED = { paint: solid('#ff0000ff') };
const BLUE = { paint: solid('#0000ffff') };
const STROKE = solidStroke('#00ff00ff', 3);
const pose: RectPose = { x: 0, y: 0, width: 10, height: 10 };

/** A scene of `[id, data, parent]` nodes, those with a child being groups. */
function rig(nodes: [string, Data, string?][]) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const parents = new Set(nodes.map(([, , parent]) => parent));
  for (const [id, data, parent] of nodes) {
    scene.add({
      id: asNodeId(id), kind: parents.has(id) ? 'group' : 'mark', layer: 'main', data, pose,
      ...(parent ? { parent: asNodeId(parent) } : {}),
    });
  }
  let selected: string[] = [];
  const operands = { get: () => selected as NodeId[], set: (ids: string[]) => { selected = ids; } };
  const run = (action: typeof groupAction, ids: string[], groupData?: Data) => {
    selected = ids;
    const insert = groupData && { peek: () => ({ data: groupData }) };
    (action.invoker as ImmediateInvoker).run({ scene, operands, insert } as never, undefined as never);
    return selected;
  };
  const data = (id: string) => scene.get(asNodeId(id))!.data;
  const shown = (id: string) => {
    const node = scene.get(asNodeId(id))!;
    return node.data.fill === 'inherit' ? inheritedPaintIn(scene, node)?.fill : node.data.fill;
  };
  return { scene, run, data, shown };
}

describe('ungrouping a group its children inherit paint from', () => {
  it('gives a freed child the fill and stroke it showed, in one undo entry', () => {
    const { scene, run, data } = rig([['g', { fill: RED, stroke: STROKE }], ['a', { fill: 'inherit', stroke: 'inherit' }, 'g'], ['b', { fill: BLUE }, 'g']]);
    run(ungroupAction, ['g']);
    expect([data('a'), data('b')]).toEqual([{ fill: RED, stroke: STROKE }, { fill: BLUE }]);
    scene.undo();
    expect(data('a')).toEqual({ fill: 'inherit', stroke: 'inherit' });
    expect(scene.get(asNodeId('a'))!.parent).toBe('g');
  });

  it('keeps a child inheriting where the paint comes from further up', () => {
    const { run, data } = rig([['o', { fill: RED }], ['g', { fill: 'inherit' }, 'o'], ['a', { fill: 'inherit' }, 'g']]);
    run(ungroupAction, ['g']);
    expect(data('a').fill).toBe('inherit');
  });

  it('gives the paint to a nested group, whose own children go on inheriting', () => {
    const { run, data, shown } = rig([['g', { fill: RED }], ['s', { fill: 'inherit' }, 'g'], ['a', { fill: 'inherit' }, 's']]);
    run(ungroupAction, ['g']);
    expect([data('s').fill, data('a').fill]).toEqual([RED, 'inherit']);
    expect(shown('a')).toEqual(RED);
  });

  it('holds through a group left standing between two it dissolves', () => {
    const { run, shown } = rig([['o', { fill: RED }], ['m', { fill: 'inherit' }, 'o'], ['i', { fill: 'inherit' }, 'm'], ['a', { fill: 'inherit' }, 'i']]);
    run(ungroupAction, ['o', 'i']);
    expect(shown('a')).toEqual(RED);
  });

  it('holds for a boolean group', () => {
    const { scene, run, data } = rig([['g', { fill: RED }], ['a', { fill: 'inherit' }, 'g']]);
    const boolean = scene.add({ kind: 'mark', layer: 'main', data: { fill: BLUE }, pose, consumesChildren: true });
    scene.move(asNodeId('a'), boolean);
    run(ungroupAction, [boolean]);
    expect(data('a').fill).toEqual(BLUE);
  });
});

describe('grouping members that inherit their paint', () => {
  const nested = (): [string, Data, string?][] => [['o', { fill: RED }], ['a', { fill: 'inherit' }, 'o'], ['b', { fill: 'inherit' }, 'o']];

  it('passes the outer group’s paint through the new one', () => {
    const { run, data, shown } = rig(nested());
    const [g] = run(groupAction, ['a', 'b']);
    expect([data(g!).fill, data('a').fill, shown('a')]).toEqual(['inherit', 'inherit', RED]);
    expect(data(g!)).not.toHaveProperty('stroke');
  });

  it('gives a member the paint it showed when the new group states its own', () => {
    const { run, data } = rig(nested());
    const [g] = run(groupAction, ['a', 'b'], { fill: BLUE });
    expect([data(g!).fill, data('a').fill, data('b').fill]).toEqual([BLUE, RED, RED]);
  });

  it('gives members from different groups the paint each showed', () => {
    const { run, data } = rig([['p', { fill: RED }], ['a', { fill: 'inherit' }, 'p'], ['q', { fill: BLUE }], ['b', { fill: 'inherit' }, 'q']]);
    const [g] = run(groupAction, ['a', 'b']);
    expect([data(g!), data('a').fill, data('b').fill]).toEqual([{}, RED, BLUE]);
  });
});
