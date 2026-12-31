import { describe, expect, it } from 'vitest';
import { createScene, derivedDepOf, type RectPose } from '@weasel-js/core';
import { pointAlongPath } from '@weasel-js/geom';
import { edgeLabelIdOf } from '../edgeLabel';
import { withDiagramRegistry } from '../edge';
import { diagramScene, edgeIdOf, type DiagramSpec } from '../fromData';
import { P as LANES_P } from './lanesFixture';
import { moveInChain } from './chainEdit';
import { removeStages, removeWires, setLaneOrder, setWireRoute } from './edit';
import { editorScene, type EditorLook } from './editorMapping';
import { applyLookRoutes, setLookRoute, wireEnds } from './lookRoutes';
import { io, w } from './skipFixture';
import type { EffectDoc } from './types';

/** A main line `a`, `b`, `c`, and `s` feeding `c` a mask from the side. */
const DOC: EffectDoc = {
  pipeline: {
    stages: [
      io('a', { inputs: [] }),
      io('b'),
      io('c', { inputs: [{ id: 'in', type: 'image' }, { id: 'aux', type: 'mask' }] }),
      { id: 's', title: 's', outputs: [{ id: 'out', type: 'mask' }] },
    ],
    wires: [
      { id: 'w1', ...w(['a', 'out'], ['b', 'in']) },
      { id: 'w2', ...w(['b', 'out'], ['c', 'in']) },
      { id: 'w3', ...w(['s', 'out'], ['c', 'aux']) },
    ],
  },
  places: {},
};

const BEND = [{ x: -500, y: -500 }];

function drawn(doc: EffectDoc, look: EditorLook) {
  const built = editorScene(doc, look);
  const own = diagramScene(built.data, built.scene);
  return { built, own, specs: applyLookRoutes(own, doc, look, built) };
}

const edgeOf = (doc: EffectDoc, look: EditorLook, wire: string) => {
  const { built, specs } = drawn(doc, look);
  expect(built.wireOf(wire)).toBe(wire);
  return specs.find((s) => s.id === wire) as DiagramSpec & { data: { diagram: { waypoints?: unknown } } };
};

/** `doc` with `wire` routed through `BEND` under `look`, from where its ends are drawn now. */
function routed(doc: EffectDoc, look: 'rack' | 'lanes', wire: string): EffectDoc {
  return setLookRoute(doc, look, wire, BEND, wireEnds(drawn(doc, look).own, wire)!);
}

describe.each(['rack', 'lanes'] as const)('look routes under %s', (look) => {
  it('draws a wire through its route while its ends are where they were', () => {
    const doc = routed(DOC, look, 'w3');
    expect(edgeOf(doc, look, 'w3').data.diagram.waypoints).toEqual(BEND);
    expect(edgeOf(doc, look, 'w2').data.diagram.waypoints).not.toEqual(BEND);
  });

  it('ignores the route once a reorder moves an end of the wire', () => {
    const doc = routed(DOC, look, 'w3');
    const moved = moveInChain(doc, 'c', 1)!;
    expect(wireEnds(drawn(moved, look).own, 'w3')).not.toEqual(doc.lookRoutes![look]!.w3!.ends);
    expect(moved.lookRoutes?.[look]?.w3).toBeDefined();
    expect(edgeOf(moved, look, 'w3').data.diagram.waypoints).not.toEqual(BEND);
  });

  it('ignores the route once a deleted stage moves an end of the wire', () => {
    const doc = routed(DOC, look, 'w2');
    const gone = removeStages(doc, ['a']);
    expect(wireEnds(drawn(gone, look).own, 'w2')).not.toEqual(wireEnds(drawn(doc, look).own, 'w2'));
    expect(gone.lookRoutes?.[look]?.w2).toBeDefined();
    expect(edgeOf(gone, look, 'w2').data.diagram.waypoints).not.toEqual(BEND);
  });

  it('keeps a route drawn again over a route it already has', () => {
    const doc = routed(routed(DOC, look, 'w3'), look, 'w3');
    expect(edgeOf(doc, look, 'w3').data.diagram.waypoints).toEqual(BEND);
  });

  it('reads each end where the drawn path starts and ends, at whichever site of its port it uses', () => {
    const doc: EffectDoc = { pipeline: LANES_P, places: {} };
    const { built, own } = drawn(doc, look);
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: own as never, registry: withDiagramRegistry() });
    for (const e of built.data.edges) {
      const id = edgeIdOf(e);
      const path = derivedDepOf(scene as never, id as never)?.path;
      if (path === undefined || path === null) continue;
      const ends = wireEnds(own, id)!;
      for (const [i, t] of [[0, 0], [1, 1]] as const) {
        const at = pointAlongPath(path as never, t)!.point;
        expect(ends[i].x).toBeCloseTo(at.x, 6);
        expect(ends[i].y).toBeCloseTo(at.y, 6);
      }
    }
  });

  it('keeps the other look out of it', () => {
    const other = look === 'rack' ? 'lanes' : 'rack';
    const doc = routed(DOC, look, 'w3');
    expect(edgeOf(doc, other, 'w3').data.diagram.waypoints).not.toEqual(BEND);
    expect(edgeOf(doc, 'nodeGraph', 'w3').data.diagram.waypoints).toBeUndefined();
  });
});

describe('setLookRoute', () => {
  it('keeps the route and its ends under the look, and clears it given no waypoints', () => {
    const doc = setLookRoute(DOC, 'lanes', 'w1', BEND, [{ x: 1, y: 2 }, { x: 3, y: 4 }]);
    expect(doc.lookRoutes).toEqual({ lanes: { w1: { waypoints: BEND, ends: [{ x: 1, y: 2 }, { x: 3, y: 4 }] } } });
    expect(setLookRoute(doc, 'lanes', 'w1', [], [{ x: 1, y: 2 }, { x: 3, y: 4 }]).lookRoutes).toBeUndefined();
  });
});

describe('pruning look routes', () => {
  const both = (doc: EffectDoc, wire: string) => setLookRoute(setLookRoute(doc, 'rack', wire, BEND, [BEND[0]!, BEND[0]!]), 'lanes', wire, BEND, [BEND[0]!, BEND[0]!]);

  it('drops a removed wire’s routes', () => {
    expect(removeWires(both(DOC, 'w3'), ['w3']).lookRoutes).toBeUndefined();
  });

  it('drops the routes of a removed stage’s wires', () => {
    const doc = removeStages(both(both(DOC, 'w3'), 'w1'), ['s']);
    expect(Object.keys(doc.lookRoutes!.rack!)).toEqual(['w1']);
    expect(Object.keys(doc.lookRoutes!.lanes!)).toEqual(['w1']);
  });

  it('drops the routes of the wires a reorder rewires, and keeps the rest', () => {
    const doc = moveInChain(both(both(DOC, 'w3'), 'w1'), 'c', 1)!;
    expect(doc.pipeline.wires.find((x) => x.id === 'w1')!.to.stage).toBe('c');
    expect(Object.keys(doc.lookRoutes!.rack!)).toEqual(['w3']);
  });

  it('keeps a dropped wire’s routes off the new wire a reorder mints under its id', () => {
    const doc = moveInChain(setWireRoute(both(DOC, 'w2'), 'w2', BEND), 'c', 1)!;
    expect(doc.pipeline.wires.find((x) => x.id === 'w2')).toMatchObject({ from: { stage: 'c' }, to: { stage: 'b' } });
    expect(doc.lookRoutes).toBeUndefined();
    expect(doc.routes).toEqual({});
  });

  it('leaves a lane reorder’s routes to their ends', () => {
    const doc = setLaneOrder(both(DOC, 'w3'), ['mask', 'image']);
    expect(doc.lookRoutes?.lanes?.w3).toBeDefined();
  });
});

it('reflows lanes when a label is authored without a hand route', () => {
  const pipeline = {
    ...DOC.pipeline,
    wires: DOC.pipeline.wires.map((wire) => ({ ...wire, label: wire.id! })),
  };
  const clean = { ...DOC, pipeline };
  const authored = { ...clean, labels: { w3: { at: 0.5, offset: 20 } } };
  const labeled = drawn(authored, 'lanes');
  expect(labeled.specs).not.toBe(labeled.own);
  const reset = drawn(clean, 'lanes');
  expect(reset.specs).toBe(reset.own);
});

it('gives a withheld lanes label another chance when a hand route holds', () => {
  const built = editorScene(DOC, 'lanes', { laneHeight: 240, rankGap: 140 });
  const withheld = { ...built, withheldLabels: new Map([['w3', 'side input']]) };
  const own = diagramScene(withheld.data, withheld.scene);
  const label = edgeLabelIdOf('w3');
  expect(own.some((s) => s.id === label)).toBe(false);
  const ends = wireEnds(own, 'w3')!;
  const lane = own.find((s) => s.id === '~lane:image')!.pose;
  const y = lane.y + 50;
  const edited = setLookRoute(DOC, 'lanes', 'w3', [{ x: ends[0].x, y }, { x: ends[1].x, y }], ends);
  expect(applyLookRoutes(own, edited, 'lanes', withheld).some((s) => s.id === label)).toBe(true);
});
