import { describe, expect, it } from 'vitest';
import { createScene, IDENTITY_POSE_COMPOSITION, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { DiagramSceneData } from '../dataTypes';
import { edgeDerivePath, withDiagramRegistry } from '../edge';
import type { DiagramEdge } from '../edgeTrait';
import { diagramScene, edgeIdOf, type DiagramData, type DiagramSpec } from '../fromData';
import { specRenderOrder } from '../specWorld';
import { createSpecHops } from './specHops';

/** `a -> b` runs along y = 20 from x = 100 to 400; `c -> d` runs down x = 250 from y = -100 to 140, after it. */
const DATA: DiagramData = {
  nodes: [
    { id: 'a', lines: [], width: 100, height: 40, at: { x: 0, y: 0 } },
    { id: 'b', lines: [], width: 100, height: 40, at: { x: 400, y: 0 } },
    { id: 'c', lines: [], width: 100, height: 40, at: { x: 200, y: -140 } },
    { id: 'd', lines: [], width: 100, height: 40, at: { x: 200, y: 140 } },
  ],
  edges: [{ from: 'a', to: 'b', router: 'straight' }, { from: 'c', to: 'd', router: 'straight' }],
};
const AB = edgeIdOf(DATA.edges[0]!);
const CD = edgeIdOf(DATA.edges[1]!);

const edgeOf = (specs: readonly DiagramSpec[], id: string) =>
  (specs.find((s) => s.id === id)!.data as { diagram: DiagramEdge }).diagram;

describe('createSpecHops', () => {
  it('gives the later of two crossing edge specs a hop of the size asked for', () => {
    const specs = createSpecHops(6)(diagramScene(DATA, { layout: 'none' }));
    expect(edgeOf(specs, CD).hops).toEqual([{ at: { x: 250, y: 20 }, over: [AB], r: 6 }]);
    expect(edgeOf(specs, AB).hops).toBeUndefined();
  });

  it('finds a crossing at an end inside a container, where that end draws', () => {
    const data: DiagramData = {
      ...DATA,
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['c', 'd'], box: { x: 180, y: -180, width: 140, height: 380 }, pinned: true }],
    };
    const specs = createSpecHops(6)(diagramScene(data, { layout: 'none' }));
    expect(edgeOf(specs, CD).hops).toEqual([{ at: { x: 250, y: 20 }, over: [AB], r: 6 }]);
  });

  it('reads an end inside a container under the composition it is given', () => {
    const composition = IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>;
    const data: DiagramData = {
      ...DATA,
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['c', 'd'], box: { x: 180, y: -180, width: 140, height: 380 }, pinned: true }],
    };
    const specs = createSpecHops(6, { composition })(diagramScene(data, { layout: 'none', composition }));
    expect(edgeOf(specs, CD).hops).toEqual([{ at: { x: 250, y: 20 }, over: [AB], r: 6 }]);
  });

  it('finds crossings on the route an edge\'s own derivePath draws', () => {
    // `a -> b` goes round below `d`, so nothing crosses it.
    const derivePath = edgeDerivePath<RectPose>({
      routers: { straight: ({ from, to }) => [from.point, { x: from.point.x, y: 500 }, { x: to.point.x, y: 500 }, to.point] },
    });
    const specs = diagramScene(DATA, { layout: 'none' }).map((s) => (s.id === AB ? { ...s, derivePath } : s)) as DiagramSpec[];
    expect(edgeOf(createSpecHops(6)(specs), CD).hops).toBeUndefined();
  });

  it('ranks edges as the scene draws them, not as they are listed', () => {
    const base = diagramScene(DATA, { layout: 'none' });
    const group = { id: 'g', kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} };
    // The group is listed first and so draws first, `cd` with it, though `cd` is listed after `ab`.
    const nested = [group, ...base.map((s) => (s.id === CD ? { ...s, parent: 'g' } : s))] as DiagramSpec[];
    // Listed last, but put first among the roots.
    const indexed = base.map((s) => (s.id === CD ? { ...s, index: 0 } : s)) as DiagramSpec[];
    for (const specs of [nested, indexed]) {
      const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: specs });
      expect(specRenderOrder(specs).map((s) => s.id)).toEqual(scene.renderOrderNodes().map((n) => n.id));
      const hopped = createSpecHops(6)(specs);
      expect(hopped.map((s) => s.id)).toEqual(specs.map((s) => s.id));
      expect(edgeOf(hopped, AB).hops).toEqual([{ at: { x: 250, y: 20 }, over: [CD], r: 6 }]);
      expect(edgeOf(hopped, CD).hops).toBeUndefined();
    }
  });

  it('drops hops a spec carried once its edges no longer cross', () => {
    const hop = createSpecHops(5);
    const crossed = hop(diagramScene(DATA, { layout: 'none' }));
    const apart = crossed.map((s) => (s.id === 'c' || s.id === 'd' ? { ...s, pose: { ...(s.pose as object), x: 700 } } : s)) as DiagramSpec[];
    expect(edgeOf(hop(apart), CD).hops).toBeUndefined();
  });

  it('gives no hop to or over an edge split across pages', () => {
    const specs = diagramScene(DATA, { layout: 'none' }).map((s) => {
      if (s.id !== AB) return s;
      const data = s.data as { diagram: DiagramEdge };
      return { ...s, data: { ...data, diagram: { ...data.diagram, offPage: { ref: 'A', from: 'p1', to: 'p2' } } } } as DiagramSpec;
    });
    const hopped = createSpecHops(6)(specs);
    expect(edgeOf(hopped, CD).hops).toBeUndefined();
    expect(edgeOf(hopped, AB).hops).toBeUndefined();
  });

  it('gives no hop over a hidden edge spec, or one inside a hidden spec', () => {
    const base = diagramScene(DATA, { layout: 'none' });
    const hidden = base.map((s) => (s.id === AB ? { ...s, hidden: true } : s)) as DiagramSpec[];
    expect(edgeOf(createSpecHops(6)(hidden), CD).hops).toBeUndefined();
    const under = [{ id: 'g', kind: 'group', layer: base.find((s) => s.id === AB)!.layer, hidden: true, pose: { x: 0, y: 0, width: 0, height: 0 } }, ...base.map((s) => (s.id === AB ? { ...s, parent: 'g' } : s))] as DiagramSpec[];
    expect(edgeOf(createSpecHops(6)(under), CD).hops).toBeUndefined();
  });
});
