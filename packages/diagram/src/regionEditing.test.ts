import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DiagramData, type DiagramSceneData } from './fromData';
import { applyDiagramEdit } from './applyEdit';
import { laneResizeReports, regionEditing } from './regionEditing';
import type { ContainerEdit } from './regionSync';
import type { NodeMove } from './sceneSync';
import { worldWith } from './worldWith';

const DATA: DiagramData = {
  nodes: [{ id: 'b', lines: ['b'], width: 60, height: 40, at: { x: 100, y: 150 } }],
  edges: [],
  containers: [
    { id: 'k', role: 'container', box: { x: 300, y: 130, width: 100, height: 80 } },
    {
      id: 'p', role: 'pool', box: { x: 0, y: 0, width: 500, height: 240 }, pinned: true,
      lanes: [{ id: 'l1', size: 120 }, { id: 'l2', size: 120, members: ['b', 'k'] }],
    },
  ],
};

describe('laneResizeReports', () => {
  it('reports the lanes with the new size, and moves what the later lanes carry', () => {
    const scene = createScene<DiagramSceneData, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: diagramScene(DATA, { layout: 'none' }), registry: withDiagramRegistry(),
    });
    const out = laneResizeReports(scene as never, { poolId: 'p', laneId: 'l1', size: 150 })!;
    expect(out.lanes).toEqual({ kind: 'lanes', pool: 'p', lanes: [{ id: 'l1', size: 150 }, { id: 'l2', size: 120 }] });
    expect(out.moves).toEqual([{ id: 'b', x: 100, y: 180 }]);
    expect(out.boxes).toEqual([{ kind: 'box', id: 'k', box: { x: 300, y: 160, width: 100, height: 80 } }]);
  });
});

describe('adding a first lane through the view', () => {
  it.each([
    ['fills a pool given a box', { box: { x: 0, y: 0, width: 500, height: 80 } }, 80],
    ['takes the default size in a pool given none', {}, 120],
  ])('%s', (_name, own, size) => {
    const scene = createScene<DiagramSceneData, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: diagramScene({ nodes: [], edges: [], containers: [{ id: 'p', role: 'pool', lanes: [], ...own }] }, { layout: 'none' }),
    });
    const edits: ContainerEdit[] = [];
    const [regions] = regionEditing(scene as never, () => [], { current: { onEditContainer: (e) => edits.push(e) } });
    const add = regions!.actions!.find((a) => a.id === 'diagram.addLane')!;
    const affordance = { kind: 'layer:diagram-lanes', payload: { targetId: 'p', poolId: 'p' } };
    (add.invoker as { run(deps: object, params: object): void }).run({ scene }, { affordance, world: { x: 0, y: 0 } });
    expect(edits).toMatchObject([{ kind: 'lanes', pool: 'p', lanes: [{ size }] }]);
  });
});

describe('releasing a region through the view', () => {
  const unplaced = (...ids: string[]) => ids.map((id) => ({ id, lines: [id], width: 60, height: 40 }));
  const held: DiagramData = {
    nodes: unplaced('a', 'b', 'c', 'd', 'e'),
    edges: [],
    containers: [
      { id: 'box', role: 'container', box: { x: 400, y: 300, width: 300, height: 260 }, members: ['a', 'fit', 'inner'] },
      { id: 'fit', role: 'container', members: ['b'] },
      { id: 'inner', role: 'container', box: { x: 420, y: 440, width: 120, height: 100 }, members: ['c'] },
      { id: 'pool', role: 'pool', box: { x: 0, y: 700, width: 500, height: 240 }, lanes: [{ id: 'l1', size: 120, members: ['d'] }, { id: 'l2', size: 120, members: ['e'] }] },
    ],
  };
  const build = (data: DiagramData) => createScene<DiagramSceneData, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: diagramScene(data, { layout: 'none' }), registry: withDiagramRegistry(),
  });

  it.each([
    ['box', ['a', 'b', 'c', 'fit', 'inner']], ['fit', ['b']], ['l1', ['d']], ['pool', ['d', 'e']],
  ])('keeps what %s held where it stood once the edit is stored and rebuilt', (id, kept) => {
    const scene = build(held);
    const moves: NodeMove[] = [];
    const containers: ContainerEdit[] = [];
    const [regions] = regionEditing(scene as never, () => [id], {
      current: { onMove: (m) => moves.push(...m), onEditContainer: (e) => containers.push(e) },
    });
    const release = regions!.actions!.find((a) => a.id === 'diagram.releaseMembers')!;
    (release.invoker as { run(deps: object): void }).run({});
    expect(containers.at(-1)).toEqual({ kind: 'release', id });
    const rebuilt = build(applyDiagramEdit(held, { moves, routes: [], containers }));
    expect(rebuilt.get(id as never)).toBeUndefined();
    const [was, now] = [worldWith(scene as never), worldWith(rebuilt as never)];
    for (const k of kept) expect(now(k)).toEqual(was(k));
  });
});
