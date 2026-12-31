import { describe, expect, it } from 'vitest';
import { commitOps, createScene } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import {
  EDGE_DERIVE_PATH, FLOWCHART_STENCILS, FLOWCHART_TYPE, MIND_MAP_STENCILS, MIND_MAP_TYPE, ORG_CHART_TYPE, ORG_STENCILS,
  diagramTypeOf, sceneParticipants, setDiagramType, stencilInsertOps, type ContainerStencil, type DiagramStencil, type DiagramType,
} from '@weasel-js/diagram';
import { addDocumentScene, documentSpecs } from '@weasel-js/diagram-formats';
import { autoLayoutAction } from './autoLayout';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose, type ChartScene } from './chartDocument';

const TREE = ORG_CHART_TYPE;

/** Two shapes side by side, joined by a connector, so a tree layout stacks them. */
function joined() {
  const scene = createScene<ChartData, ChartLayer, ChartPose>({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
  const ids = [100, 400].map((x) => {
    const built = stencilInsertOps(FLOWCHART_STENCILS[0]!, { x, y: 100, width: 0, height: 0 }, { layer: 'shapes', newId: () => scene.mintId() });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    return built.id;
  });
  scene.add({
    kind: 'mark', layer: 'shapes', pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { diagram: { from: {}, to: {}, router: 'straight' }, stroke: { paint: { color: '#000' }, width: 2 } },
    dependsOn: ids as never, derivePath: EDGE_DERIVE_PATH as never,
  });
  return { scene, ids, participants: sceneParticipants<ChartPose>(scene) };
}

const stencil = (list: readonly (DiagramStencil | ContainerStencil)[], id: string) => list.find((s) => s.id === id) as DiagramStencil;

/** Shapes all dropped at one spot and joined parent to child, for a layout to sort out. */
function sketch(shapes: Record<string, DiagramStencil>, edges: readonly (readonly [string, string])[]) {
  const scene = createScene<ChartData, ChartLayer, ChartPose>({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
  const ids: Record<string, string> = {};
  for (const [name, s] of Object.entries(shapes)) {
    const built = stencilInsertOps(s, { x: 200, y: 200, width: 0, height: 0 }, { layer: 'shapes', newId: () => scene.mintId() });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    ids[name] = built.id;
  }
  for (const [from, to] of edges) {
    scene.add({
      kind: 'mark', layer: 'shapes', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, router: 'straight' }, stroke: { paint: { color: '#000' }, width: 2 } },
      dependsOn: [ids[from], ids[to]] as never, derivePath: EDGE_DERIVE_PATH as never,
    });
  }
  const box = (name: string) => scene.get(ids[name] as never)!.pose;
  return { scene, box, participants: sceneParticipants<ChartPose>(scene) };
}

type Participants = ReturnType<typeof joined>['participants'];

/** Whether Auto layout is on for `scene`. */
const on = (scene: ChartScene, type: DiagramType, participants: Participants): boolean => {
  if (diagramTypeOf(scene).id !== type.id) setDiagramType(scene, type.id);
  return autoLayoutAction(scene, participants).enabled!({ scene } as unknown as ActionDeps) === true;
};

/** Runs Auto layout, which is on. */
function layOut(scene: ChartScene, type: DiagramType, participants: Participants): void {
  expect(on(scene, type, participants)).toBe(true);
  const { invoker } = autoLayoutAction(scene, participants);
  if (invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  void invoker.run({ scene } as unknown as ActionDeps, undefined);
}

describe('autoLayoutAction', () => {
  it('stacks an org chart top-down, each manager above the people reporting to them', () => {
    const person = stencil(ORG_STENCILS, 'person');
    const { scene, box, participants } = sketch(
      { ceo: stencil(ORG_STENCILS, 'executive'), cto: person, cfo: person, dev: person },
      [['ceo', 'cto'], ['ceo', 'cfo'], ['cto', 'dev']],
    );
    layOut(scene, ORG_CHART_TYPE, participants);
    const bottom = (name: string) => box(name).y + box(name).height;
    expect(box('cto').y).toBeGreaterThan(bottom('ceo'));
    expect(box('cfo').y).toBeGreaterThan(bottom('ceo'));
    expect(box('dev').y).toBeGreaterThan(bottom('cto'));
  });

  it('spreads a mind map to both sides of its central topic', () => {
    const main = stencil(MIND_MAP_STENCILS, 'main-topic');
    const { scene, box, participants } = sketch(
      { hub: stencil(MIND_MAP_STENCILS, 'central-topic'), a: main, b: main, c: main, d: main },
      [['hub', 'a'], ['hub', 'b'], ['hub', 'c'], ['hub', 'd']],
    );
    layOut(scene, MIND_MAP_TYPE, participants);
    const hub = box('hub');
    const right = ['a', 'b', 'c', 'd'].filter((n) => box(n).x >= hub.x + hub.width);
    const left = ['a', 'b', 'c', 'd'].filter((n) => box(n).x + box(n).width <= hub.x);
    expect(right).toHaveLength(2);
    expect(left).toHaveLength(2);
  });

  it("runs the type's layout as one undo entry, which puts every shape back", () => {
    const { scene, ids, participants } = joined();
    const before = ids.map((id) => scene.get(id as never)!.pose);
    setDiagramType(scene, TREE.id);
    const depth = scene.historyIndex();
    layOut(scene, TREE, participants);
    expect(ids.map((id) => scene.get(id as never)!.pose)).not.toEqual(before);
    expect(scene.historyIndex()).toBe(depth + 1);
    scene.undo();
    expect(ids.map((id) => scene.get(id as never)!.pose)).toEqual(before);
  });

  it('lays out an org chart page in a flowchart and preserves routes on the flowchart page', () => {
    const { scene, participants } = joined();
    addDocumentScene(scene, documentSpecs({
      pages: [
        {
          kind: 'graph', id: 'flow', width: 800, height: 600,
          data: {
            nodes: [{ id: 'a', at: { x: 100, y: 100 } }, { id: 'b', at: { x: 350, y: 100 } }],
            edges: [{ id: 'ab', from: 'a', to: 'b', waypoints: [{ x: 250, y: 150 }] }],
          },
        },
        {
          kind: 'graph', id: 'org', type: ORG_CHART_TYPE.id, width: 800, height: 600,
          data: {
            nodes: [{ id: 'boss', at: { x: 100, y: 100 } }, { id: 'report', at: { x: 350, y: 100 } }],
            edges: [{ from: 'boss', to: 'report' }],
          },
        },
      ],
    }, { layer: 'shapes' }));
    const flow = scene.get('ab' as never);
    layOut(scene, FLOWCHART_TYPE, participants);
    expect(scene.get('report' as never)!.pose.y).toBeGreaterThan(scene.get('boss' as never)!.pose.y);
    expect(scene.get('ab' as never)).toBe(flow);
  });

  it('is off with nothing to lay out: an empty chart, one laid out already, and a type with no layout', () => {
    const empty = createScene<ChartData, ChartLayer, ChartPose>({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
    expect(on(empty, TREE, sceneParticipants<ChartPose>(empty))).toBe(false);
    const { scene, participants } = joined();
    expect(on(scene, FLOWCHART_TYPE, participants)).toBe(false);
    layOut(scene, TREE, participants);
    expect(on(scene, TREE, participants)).toBe(false);
    scene.undo();
    expect(on(scene, TREE, participants)).toBe(true);
  });
});
