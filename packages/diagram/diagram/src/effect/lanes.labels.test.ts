import { describe, expect, it } from 'vitest';
import { rectsOverlap, type Rect } from '@weasel-js/geom';
import { diagramScene, edgeIdOf } from '../fromData';
import { edgeLabelIdOf } from '../edgeLabel';
import type { DiagramData, DiagramSceneOptions } from '../dataTypes';
import { nestClusters } from '../clusterTree';
import { LOOK_THEME } from './draw';
import { editorScene } from './editorMapping';
import { lanes } from './lanes';
import { P } from './lanesFixture';
import { inkOf, worldSpecs } from './lanesRoutes';
import { specPath } from './specPath';
import { labelCenter } from '../label';
import type { DiagramLabel } from '../labelTrait';
import { applyLookRoutes, setLookRoute, wireEnds } from './lookRoutes';
import { io, w } from './skipFixture';
import type { EffectDoc, EffectPipeline } from './types';

/** `P` with its decision's exits named, and its blur wire named too. */
const NAMED: EffectPipeline = {
  ...P,
  stages: P.stages.map((s) => (s.id === 'q'
    ? { ...s, outputs: [{ id: 'yes', type: 'image', label: 'sharp enough' }, { id: 'no', type: 'image', label: 'too soft' }] }
    : s)),
};

/** A decision whose exit, with a long name, runs one column on to the next stage. */
const SHORT: EffectPipeline = {
  stages: [
    io('src', { kind: 'source', inputs: [] }),
    { id: 'q', title: 'q', kind: 'decision', inputs: [{ id: 'in', type: 'image' }],
      outputs: [{ id: 'yes', type: 'image', label: 'the long way round, past everything' }, { id: 'no', type: 'image' }] },
    io('a'), io('b', { kind: 'sink', outputs: [] }),
  ],
  wires: [w(['src', 'out'], ['q', 'in']), w(['q', 'yes'], ['a', 'in']), w(['q', 'no'], ['b', 'in']), w(['a', 'out'], ['b', 'in'])],
};

const BIG_LABELS = { ...LOOK_THEME, label: { ...LOOK_THEME.label, font: { family: LOOK_THEME.font.family, size: 24 } } };

/** Each drawn label that covers a stage, or a cluster box holding neither end of its wire, as words. */
function covered(data: DiagramData, scene: DiagramSceneOptions): { labels: number; hits: string[] } {
  const specs = worldSpecs(data, scene);
  const pose = (id: string) => specs.find((s) => s.id === id)?.pose as Rect | undefined;
  const stages = data.nodes.filter((n) => !n.id.startsWith('~lane:')).map((n) => n.id);
  const clusters = nestClusters(data.clusters ?? [], (id) => stages.includes(id));
  let labels = 0;
  const hits: string[] = [];
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  for (const e of data.edges) {
    // A label spec's pose is its size; where it sits follows from its placement along the drawn path.
    const label = byId.get(edgeLabelIdOf(edgeIdOf(e)));
    const edge = byId.get(edgeIdOf(e));
    const path = edge === undefined ? null : specPath(byId, edge, pose);
    if (label === undefined || path === null) continue;
    const size = label.pose as Rect;
    const center = labelCenter(path, (label.data as { diagram: { label: DiagramLabel } }).diagram.label, size)!;
    const box = { x: center.x - size.width / 2, y: center.y - size.height / 2, width: size.width, height: size.height };
    labels++;
    for (const id of stages) {
      if (inkOf(id, specs).some((b) => rectsOverlap(box, b))) hits.push(`${edgeIdOf(e)} on ${id}`);
    }
    for (const g of clusters.filter((c) => !c.members.includes(e.from) && !c.members.includes(e.to))) {
      const wall = pose(g.id);
      if (wall !== undefined && rectsOverlap(box, wall)) hits.push(`${edgeIdOf(e)} on group ${g.id}`);
    }
  }
  return { labels, hits };
}

describe('lanes labels', () => {
  const cases = { NAMED, SHORT };
  const options = { default: {}, 'a larger label font': { theme: BIG_LABELS }, 'the avoid router': { router: 'avoid' as const } };
  for (const [name, p] of Object.entries(cases)) {
    for (const [how, opts] of Object.entries(options)) {
      it(`cover no stage and no unrelated group, measured as drawn: ${name}, ${how}`, () => {
        const drawn = lanes(p, opts);
        const { labels, hits } = covered(drawn.data, drawn.scene);
        expect(hits).toEqual([]);
        expect(labels).toBeGreaterThan(0);
      });
    }
  }

  it('makes room for a long exit name on a short wire rather than drawing it over a stage', () => {
    const drawn = lanes(SHORT);
    const exit = drawn.data.edges.find((e) => e.from === 'q' && e.fromPort === 'yes')!;
    expect(exit.label).toBe('the long way round, past everything');
    expect(covered(drawn.data, drawn.scene).hits).toEqual([]);
  });

  it('places a hand-routed wire\'s label again for its new route', () => {
    const doc: EffectDoc = { pipeline: NAMED, places: {} };
    const built = editorScene(doc, 'lanes');
    const own = diagramScene(built.data, built.scene);
    const edge = built.data.edges.find((e) => e.from === 'q' && e.fromPort === 'no')!;
    const id = edgeIdOf(edge);
    const wire = built.wireOf(id)!;
    const ends = wireEnds(own, id)!;
    const blur = own.find((s) => s.id === 'blur')!.pose as Rect;
    // Round the far side of the blur stage, below it.
    const bend = [{ x: blur.x + blur.width / 2, y: blur.y + blur.height + 12 }];
    const routed = setLookRoute(doc, 'lanes', wire, bend, ends);
    const rebuilt = editorScene(routed, 'lanes');
    const specs = applyLookRoutes(diagramScene(rebuilt.data, rebuilt.scene), routed, 'lanes', rebuilt);
    const drawnEdge = specs.find((s) => s.id === id)!;
    expect((drawnEdge.data as { diagram: { waypoints?: unknown } }).diagram.waypoints).toEqual(bend);
    const label = specs.find((s) => s.id === edgeLabelIdOf(id));
    if (label === undefined) return;
    const at = (label.data as { diagram?: { label?: { at?: unknown } } }).diagram?.label?.at;
    expect(at).not.toEqual(edge.labelPlacement?.at);
  });
});
