import { describe, expect, it } from 'vitest';
import { addOnPages, createPageRun, createScene, worldPoses, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import {
  DIAGRAM_THEME_KEY, DIAGRAM_TYPE_DOC_KEY, diagramScene, edgeLabelIdOf, withDiagramRegistry,
  type DiagramData, type DiagramEdge, type DiagramLabel, type DiagramTypeDoc,
} from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage, ImportResult, PageEmbed } from './document';
import { documentFromScene } from './fromScene';
import { DIAGRAM_JSON } from './jsonFormat';
import { documentSpecs } from './toScene';
import { authoredScene } from './testing/authoredScene';
import { MEASURE, THEME, drawnScene, type DocScene } from './testing/docScene';

/** `doc` written as Diagram JSON and read back. */
const throughJson = (doc: DiagramDocument): DiagramDocument =>
  (DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text) as ImportResult).document;

const reopened = (doc: DiagramDocument) => drawnScene(documentSpecs(throughJson(doc), { measure: MEASURE }));

const typeOf = (doc: DiagramDocument) =>
  (documentSpecs(doc, { measure: MEASURE }).doc[DIAGRAM_TYPE_DOC_KEY] as DiagramTypeDoc | undefined)?.type;

describe('a connector between vertically stacked pages, through Diagram JSON', () => {
  /** Pages `p1` over `p2`, 200 apart, on a pasteboard: `c` on `p2` runs to `g` in the gap, bending at a waypoint,
   *  its label near the bend. */
  function stackedScene(): DocScene {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 40, y: 40 } }, { id: 'c', lines: ['C'], at: { x: 100, y: 960 } }, { id: 'g', lines: ['Gap'], at: { x: 400, y: 740 } }],
      edges: [{
        id: 'cg', from: 'c', to: 'g', router: 'orthogonal', label: 'down',
        waypoints: [{ x: 420, y: 850 }], labelPlacement: { at: { near: { x: 300, y: 850 } } },
      }],
    };
    const scene = createScene<unknown, string, RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), doc: { [DIAGRAM_THEME_KEY]: THEME.id },
    });
    scene.untracked(() => scene.batch('Load', () => {
      createPageRun(scene, [{ id: 'p1', width: 1000, height: 700 }, { id: 'p2', width: 1000, height: 700 }], {
        pasteboard: true, direction: 'column', gap: 200,
      });
      addOnPages(scene, diagramScene(data, { layout: 'none', theme: THEME, measure: MEASURE }) as never);
    }));
    return scene;
  }

  /** The connector's bends and label point, from the corner of the shape it leaves. */
  function fromEnd(scene: DocScene) {
    const c = worldPoses(scene, 'document')('c' as NodeId);
    const less = (p: { x: number; y: number }) => ({ x: p.x - c.x, y: p.y - c.y });
    const edge = (scene.get('cg' as NodeId)!.data as { diagram: DiagramEdge }).diagram;
    const label = (scene.get(edgeLabelIdOf('cg') as NodeId)!.data as { diagram: { label: DiagramLabel } }).diagram.label;
    return { bends: edge.waypoints!.map(less), label: less((label.at as { near: { x: number; y: number } }).near) };
  }

  it('writes its bends and label from the page it leaves, and reopens them there', () => {
    const scene = stackedScene();
    const doc = throughJson(documentFromScene(scene));
    expect(doc.crossPageEdges).toEqual([expect.objectContaining({
      id: 'cg', waypoints: [{ x: 420, y: -50 }], labelPlacement: { at: { near: { x: 300, y: -50 } } },
    })]);
    expect(fromEnd(drawnScene(documentSpecs(doc, { measure: MEASURE })))).toEqual(fromEnd(scene));
  });
});

describe('a diagram type its notation cannot tell, through Diagram JSON', () => {
  it.each(['network', 'bpmn', 'orgChart'])('reopens a %s diagram as its type', (type) => {
    const { scene } = authoredScene(type);
    const back = throughJson(documentFromScene(scene));
    expect((back.pages[0] as GraphPage).type).toBe(type);
    expect(typeOf(back)).toBe(type);
    expect((documentFromScene(drawnScene(documentSpecs(back, { measure: MEASURE }))).pages[0] as GraphPage).type).toBe(type);
  });

  it('records no type a notation tells', () => {
    expect((documentFromScene(authoredScene('flowchart').scene).pages[0] as GraphPage).type).toBeUndefined();
    expect((documentFromScene(authoredScene('umlClass').scene).pages[0] as GraphPage).type).toBeUndefined();
  });

  it('keeps each page\'s type when the pages disagree', () => {
    const network = documentFromScene(authoredScene('network').scene).pages[0]!;
    const cls = documentFromScene(authoredScene('umlClass').scene).pages[0]!;
    const doc: DiagramDocument = { pages: [{ ...network, id: 'n' }, { ...cls, id: 'c' }] };
    expect(typeOf(doc)).toBeUndefined();
    const back = documentFromScene(drawnScene(documentSpecs(throughJson(doc), { measure: MEASURE }))).pages as GraphPage[];
    expect(back.map((p) => [p.id, p.type, p.notation])).toEqual([['n', 'network', undefined], ['c', undefined, 'class']]);
  });
});

describe('a plot and a sequence nested on a graph page, through Diagram JSON', () => {
  const pie: PageEmbed = {
    kind: 'plot', id: 'pie', container: 'k', box: { x: 200, y: 100, width: 200, height: 150 },
    data: { kind: 'pie', slices: [{ label: 'A', value: 1 }] },
  };
  const seq: PageEmbed = {
    kind: 'sequence', id: 'seq', box: { x: 650, y: 100, width: 10, height: 10 },
    data: { participants: [{ id: 'p' }, { id: 'q' }], steps: [] },
  };
  const DOC: DiagramDocument = {
    pages: [{
      kind: 'graph', id: 'g', width: 1000, height: 700, embeds: [pie, seq],
      data: {
        nodes: [{ id: 'a', lines: ['A'], at: { x: 40, y: 40 } }], edges: [],
        containers: [{ id: 'k', role: 'container', label: 'Box', members: ['a'], box: { x: 20, y: 20, width: 600, height: 400 } }],
      },
    }],
  };
  
  it('draws the plot in its container and the sequence in a group of its own', () => {
    const scene = reopened(DOC);
    expect(scene.get('pie' as NodeId)!.parent).toBe('k');
    expect(scene.get('seq' as NodeId)!.parent).toBe('seq/group');
    expect(worldPoses(scene, 'document')('pie' as NodeId)).toMatchObject(pie.box);
  });

  it('keeps both on their graph page, where they were', () => {
    const warnings: string[] = [];
    const back = documentFromScene(reopened(DOC), { warn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
    const page = back.pages[0] as GraphPage;
    expect(page.kind).toBe('graph');
    expect(page.data.nodes.map((n) => n.id)).toEqual(['a']);
    expect(page.embeds).toEqual([pie, { ...seq, box: { ...seq.box, width: expect.any(Number), height: expect.any(Number) } }]);
    expect(documentFromScene(reopened(back))).toEqual(back);
  });
});

describe('an embed\'s group beside a shape holding the id it would take', () => {
  const chart: PageEmbed = { kind: 'plot', id: 'chart', box: { x: 300, y: 100, width: 200, height: 150 }, data: { kind: 'pie', slices: [{ label: 'A', value: 1 }] } };
  const shape = { id: 'chart/group', lines: ['S'], at: { x: 40, y: 40 } };
  const page = (id: string, nodes: GraphPage['data']['nodes'], embeds?: PageEmbed[]): GraphPage =>
    ({ kind: 'graph', id, width: 1000, height: 700, data: { nodes, edges: [] }, ...(embeds ? { embeds } : {}) });

  it.each([
    ['on the same page', { pages: [page('g', [shape], [chart])] }],
    ['on another page', { pages: [page('g', [], [chart]), page('h', [shape])] }],
  ])('takes a free id, so both are drawn and read back, %s', (_, doc: DiagramDocument) => {
    const ids = documentSpecs(doc, { measure: MEASURE }).specs.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const scene = reopened(doc);
    expect(scene.get('chart' as NodeId)!.parent).toBe('chart/group-2');
    const back = documentFromScene(scene).pages as GraphPage[];
    expect(back.flatMap((p) => p.data.nodes.map((n) => n.id))).toEqual(['chart/group']);
    expect(back.flatMap((p) => (p.embeds ?? []).map((e) => e.id))).toEqual(['chart']);
  });
});

describe('a turned or mirrored embed through Diagram JSON', () => {
  const pie: PageEmbed = { kind: 'plot', id: 'pie', box: { x: 300, y: 100, width: 200, height: 150 }, data: { kind: 'pie', slices: [{ label: 'A', value: 1 }] } };
  const seq: PageEmbed = { kind: 'sequence', id: 'seq', box: { x: 100, y: 400, width: 10, height: 10 }, data: { participants: [{ id: 'p' }, { id: 'q' }], steps: [] } };
  const docOf = (embeds: PageEmbed[], containers?: GraphPage['data']['containers']): DiagramDocument => ({
    pages: [{ kind: 'graph', id: 'g', width: 1000, height: 700, embeds, data: { nodes: [{ id: 'a', lines: ['A'], at: { x: 40, y: 40 } }], edges: [], ...(containers ? { containers } : {}) } }],
  });
  const close = (a: Record<string, unknown>, b: Record<string, unknown>) => {
    for (const k of Object.keys(b)) {
      const want = b[k];
      if (Array.isArray(want)) want.forEach((n: number, i) => expect((a[k] as number[])[i]).toBeCloseTo(n));
      else expect(a[k] as number).toBeCloseTo(want as number);
    }
  };

  it.each([
    ['a turned plot', { ...pie, rotation: Math.PI / 6 }],
    ['a turned sequence', { ...seq, rotation: -Math.PI / 4 }],
    ['a mirrored plot', { ...pie, transform: [-1, 0, 0, 1] as const }],
  ])('draws %s turned, and writes it back so', (_, embed: PageEmbed) => {
    const scene = reopened(docOf([embed]));
    const world = worldPoses(scene, 'document')(embed.id as NodeId) as RectPose;
    close(world as never, { ...(embed.rotation !== undefined ? { rotation: embed.rotation } : {}), ...(embed.transform ? { transform: embed.transform } : {}) });
    const back = documentFromScene(scene).pages[0] as GraphPage;
    const read = back.embeds![0]!;
    close(read as never, { ...(embed.rotation !== undefined ? { rotation: embed.rotation } : {}), ...(embed.transform ? { transform: embed.transform } : {}) });
    close(read.box as never, embed.kind === 'plot' ? embed.box as never : { x: embed.box.x, y: embed.box.y });
    expect(documentFromScene(reopened({ pages: [back] })).pages[0]).toEqual(back);
  });

  it('turns one in a container on its own root, the container upright', () => {
    const containers = [{ id: 'k', role: 'container' as const, label: 'Box', members: ['a'], box: { x: 20, y: 20, width: 700, height: 500 } }];
    const scene = reopened(docOf([{ ...pie, container: 'k', rotation: 0.5 }], containers));
    expect(scene.get('pie' as NodeId)!.parent).toBe('k');
    expect((scene.get('pie' as NodeId)!.pose as RectPose).rotation).toBeCloseTo(0.5);
    expect((scene.get('k' as NodeId)!.pose as RectPose).rotation ?? 0).toBe(0);
    close((documentFromScene(scene).pages[0] as GraphPage).embeds![0] as never, { rotation: 0.5 });
  });

  it('records the turn of a group it was drawn in, turned in the scene', () => {
    const scene = reopened(docOf([pie]));
    const group = scene.get('pie' as NodeId)!.parent!;
    scene.setPose(group as never, { ...(scene.get(group as never)!.pose as RectPose), rotation: 1 });
    const read = (documentFromScene(scene).pages[0] as GraphPage).embeds![0]!;
    close(read as never, { rotation: 1 });
    close(read.box as never, pie.box as never);
  });

  it('reads an older file with neither field as upright', () => {
    const back = documentFromScene(reopened(docOf([pie]))).pages[0] as GraphPage;
    expect(back.embeds![0]).not.toHaveProperty('rotation');
    expect(back.embeds![0]).not.toHaveProperty('transform');
  });

  it('refuses a rotation or transform that is not finite numbers', () => {
    const withEmbed = (extra: object) => {
      const json = JSON.parse(DIAGRAM_JSON.write!(docOf([pie])).text) as { pages: { embeds: object[] }[] };
      json.pages[0]!.embeds[0] = { ...json.pages[0]!.embeds[0], ...extra };
      return () => DIAGRAM_JSON.read!(JSON.stringify(json));
    };
    expect(withEmbed({ rotation: 'x' })).toThrow(/rotation is not a finite number/);
    expect(withEmbed({ transform: [1, 0, 0] })).toThrow(/transform is not four finite numbers/);
    expect(withEmbed({ rotation: 0.5, transform: [1, 0, 0.2, 1] })).not.toThrow();
  });
});
