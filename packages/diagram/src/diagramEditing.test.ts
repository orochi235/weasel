import { describe, expect, it } from 'vitest';
import { createScene, RIGID_POSE_COMPOSITION, worldPosesOf, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { removedData, resizeReports } from './diagramEditing';
import { withDiagramRegistry } from './edge';
import { diagramScene, edgeIdOf, type DiagramData, type DiagramSceneData } from './fromData';
import { offPageTagSpec } from './offPage/tag';

const DATA: DiagramData = {
  nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }, { id: 'c', lines: ['c'] }],
  edges: [{ from: 'a', to: 'c' }, { from: 'b', to: 'c' }],
  containers: [
    { id: 'k', role: 'container', members: ['a'] },
    { id: 'p', role: 'pool', lanes: [{ id: 'l1', members: ['k'] }, { id: 'l2', members: ['b'] }] },
  ],
};

const sceneOf = (data: DiagramData) =>
  createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: diagramScene(data, { layout: 'none' }), registry: withDiagramRegistry() });

describe('removedData', () => {
  it('takes a deleted pool with its lanes, every region and node inside them, and their edges', () => {
    const removed = removedData(sceneOf(DATA) as never, ['p']);
    expect([...removed.nodes].sort()).toEqual(['a', 'b', 'k', 'l1', 'l2', 'p']);
    expect([...removed.edges].sort()).toEqual([edgeIdOf({ from: 'a', to: 'c' }), edgeIdOf({ from: 'b', to: 'c' })].sort());
  });

  it('reports nothing for a selected off-page tag', () => {
    const edge = edgeIdOf({ from: 'a', to: 'c' });
    const look = { layer: 'main' as const, style: { fontFamily: 'sans-serif', fontSize: 10 }, fill: '#111111', background: '#ffffff' };
    const tag = offPageTagSpec(edge, 'from', 'p2 · A', look);
    const scene = createScene<DiagramSceneData, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: [...diagramScene(DATA, { layout: 'none' }), tag] as never, registry: withDiagramRegistry(),
    });
    expect(scene.get(tag.id as NodeId)).toBeDefined();
    expect(removedData(scene as never, [tag.id as string])).toEqual({ nodes: [], edges: [] });
  });

  it('takes a deleted lane with what it holds, and leaves its pool', () => {
    const removed = removedData(sceneOf(DATA) as never, ['l2']);
    expect([...removed.nodes].sort()).toEqual(['b', 'l2']);
  });
});

describe('resizeReports', () => {
  it('reports a node and a region resized inside a lane at the world boxes they draw at', () => {
    const scene = sceneOf(DATA);
    const world = worldPosesOf(diagramScene(DATA, { layout: 'none' }), RIGID_POSE_COMPOSITION);
    const grown = (id: string) => ({ ...(scene.get(id as never)!.pose as RectPose), width: 200 });
    const { resizes, boxes } = resizeReports(scene as never, new Map([['a', grown('a')], ['k', grown('k')]]), new Set(['a', 'k']));
    const a = world.get('a') as RectPose;
    const k = world.get('k') as RectPose;
    expect(a.x === (scene.get('a' as never)!.pose as RectPose).x && a.y === (scene.get('a' as never)!.pose as RectPose).y).toBe(false);
    expect(resizes).toEqual([{ id: 'a', x: a.x, y: a.y, width: 200, height: a.height }]);
    expect(boxes).toEqual([{ kind: 'box', id: 'k', box: { x: k.x, y: k.y, width: 200, height: k.height } }]);
  });
});

describe('removedData through a plain group', () => {
  it('takes the nodes a group inside a deleted region holds, and their edges', () => {
    const specs = diagramScene(DATA, { layout: 'none' });
    const group = { id: 'g', kind: 'group', layer: 'main', parent: 'k', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} };
    const initial: unknown[] = specs.flatMap((s): unknown[] => (s.id === 'k' ? [s, group] : s.id === 'a' ? [{ ...s, parent: 'g' }] : [s]));
    const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: initial as never, registry: withDiagramRegistry() });
    expect(scene.get('a' as never)!.parent).toBe('g');
    const removed = removedData(scene as never, ['k']);
    expect([...removed.nodes].sort()).toEqual(['a', 'k']);
    expect(removed.edges).toEqual([edgeIdOf({ from: 'a', to: 'c' })]);
  });

  it('takes the data nodes a selected top-level group holds, and their edges', () => {
    const specs = diagramScene(DATA, { layout: 'none' });
    const group = { id: 'g', kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} };
    const initial: unknown[] = [group, ...specs.map((s) => (s.id === 'c' ? { ...s, parent: 'g' } : s))];
    const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: initial as never, registry: withDiagramRegistry() });
    expect(scene.get('c' as never)!.parent).toBe('g');
    const removed = removedData(scene as never, ['g']);
    expect(removed.nodes).toEqual(['c']);
    expect([...removed.edges].sort()).toEqual([edgeIdOf({ from: 'a', to: 'c' }), edgeIdOf({ from: 'b', to: 'c' })].sort());
  });
});
