import { describe, expect, it } from 'vitest';
import {
  commitOps, copyOps, composeWorldPose, contentRoots, createPageRun, createScene, placedPagesOf, scenePoseAdapter,
  type RectPose,
} from '@weasel-js/core';
import type { ActionDeps, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { DIAGRAM_THEMES, DIAGRAM_THEME_KEY, diagramScene, offPageOps, sequenceRootOf, setDiagramColor, withDiagramRegistry, type DataEdge, type DataNode, type Row, type SequenceData } from '@weasel-js/diagram';
import { plotRootOf } from '@weasel-js/plot';
import { documentFromScene } from './fromScene';
import { PAGE_TEMPLATES } from './templates/catalog';
import { addTemplatePage } from './templates/templateScene';
import { documentSpecs } from './toScene';
import { DOC_DATA, MEASURE, THEME, docScene, drawnScene, pagedDocScene, type DocScene } from './testing/docScene';
import type { DiagramDocument } from './document';
import { asGraph } from './testing/asGraph';
import { moveAction } from '@weasel-js/editing';

const pageOf = (scene: DocScene, id: string) => documentFromScene(scene).pages.map(asGraph).find((p) => p.id === id)!;
const nodeOf = (scene: DocScene, page: string, id: string): DataNode => pageOf(scene, page).data.nodes.find((n) => n.id === id)!;
const edgeOf = (scene: DocScene, id: string): DataEdge => {
  const doc = documentFromScene(scene);
  return [...doc.pages.map(asGraph).flatMap((p) => p.data.edges), ...(doc.crossPageEdges ?? [])].find((e) => e.id === id)!;
};
const MODS = { alt: false, ctrl: false, meta: false, shift: false };

/** Drag `ids` `dx` to the right with the move action, pressing on the first. */
function dragBy(scene: DocScene, ids: string[], dx: number): void {
  const at = composeWorldPose(scenePoseAdapter(scene as never), ids[0]!, scene.composition.compose as never) as RectPose;
  const from = { x: at.x + 1, y: at.y + 1 };
  const to = { x: from.x + dx, y: from.y };
  const base = { world: from, modifiers: MODS, deps: { operands: { get: () => ids }, scene, nodeAtPoint: () => null } };
  const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, { params: {} } as never) as OngoingHandle;
  const ctx = { ...base, world: to, drag: { start: from, current: to, delta: { x: dx, y: 0 } } } as unknown as InvocationCtx;
  handle.onMove!(ctx);
  handle.onEnd!(ctx, 'commit');
}

const editEdge = (scene: DocScene, id: string, trait: Record<string, unknown>) => {
  const data = scene.get(id as never)!.data as { diagram: Record<string, unknown> };
  scene.update(id as never, { data: { ...data, diagram: { ...data.diagram, ...trait } } });
};

describe('documentFromScene', () => {
  it('reads the pages and the theme the scene names', () => {
    const doc = documentFromScene(docScene());
    expect(doc.pages.map(asGraph).map(({ id, name, width, height }) => ({ id, name, width, height }))).toEqual([
      { id: 'p1', name: undefined, width: 1000, height: 700 },
      { id: 'p2', name: 'Second', width: 1000, height: 700 },
    ]);
    expect(doc.theme).toBe('night');
  });

  it('reads a scene with no pages as one page around its shapes, not around the origin its connectors are stored at', () => {
    const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    const specs = diagramScene({
      nodes: [{ id: 'a', at: { x: 500, y: 400 }, width: 60, height: 30 }, { id: 'b', at: { x: 800, y: 400 }, width: 60, height: 30 }],
      edges: [{ id: 'e', from: 'a', to: 'b' }],
    }, { layout: 'none' });
    for (const spec of specs) scene.add(spec as never);
    const page = asGraph(documentFromScene(scene).pages[0]!);
    expect({ width: page.width, height: page.height }).toEqual({ width: 360, height: 30 });
    expect(page.data.nodes.map((n) => n.at)).toEqual([{ x: 0, y: 0 }, { x: 300, y: 0 }]);
  });

  it('reads a scene with no pages as one page around a turned shape as it is drawn, and its upright box', () => {
    const turned = () => {
      const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
      for (const spec of diagramScene({ nodes: [{ id: 'a', at: { x: 500, y: 400 }, width: 200, height: 20 }], edges: [] }, { layout: 'none' })) scene.add(spec as never);
      scene.setPose('a' as never, { ...(scene.get('a' as never)!.pose as RectPose), rotation: Math.PI / 2 });
      return scene;
    };
    const page = asGraph(documentFromScene(turned()).pages[0]!);
    expect(page.width).toBeCloseTo(200);
    expect(page.height).toBeCloseTo(200);
    const scene = turned();
    addTemplatePage(scene, PAGE_TEMPLATES.flowchart!, { theme: THEME });
    const held = placedPagesOf(scene)[0]!;
    expect([held.x, held.y, held.width, held.height].map((n) => Math.round(n))).toEqual([500, 310, 200, 200]);
  });

  it('measures a page around its shapes only, leaving out an empty page run', () => {
    const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    createPageRun(scene, []);
    const specs = diagramScene({ nodes: [{ id: 'a', at: { x: 500, y: 400 }, width: 60, height: 30 }], edges: [] }, { layout: 'none' });
    for (const spec of specs) scene.add(spec as never);
    const page = asGraph(documentFromScene(scene).pages[0]!);
    expect({ width: page.width, height: page.height }).toEqual({ width: 60, height: 30 });
    expect(page.data.nodes[0]!.at).toEqual({ x: 0, y: 0 });
  });

  it('puts each shape on the page it sits on, at its place on that page', () => {
    const scene = docScene();
    expect(pageOf(scene, 'p1').data.nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'm']);
    expect(nodeOf(scene, 'p2', 'c').at).toEqual({ x: 60, y: 60 });
    expect(nodeOf(scene, 'p1', 'a').at).toEqual({ x: 40, y: 40 });
  });

  it('reads a shape\'s outline, text, size, and role', () => {
    const scene = docScene();
    const b = scene.get('b' as never)!.pose as { width: number; height: number };
    expect(nodeOf(scene, 'p1', 'b')).toMatchObject({ outline: 'diamond', lines: ['Check'], width: b.width, height: b.height });
    expect(nodeOf(scene, 'p1', 'a').style).toBe('accent');
  });

  it("reads a shape's marks back, leaving out what they default to", () => {
    const marks: DataNode['marks'] = [
      { d: 'M0 0 L1 1' },
      { d: 'M0 1 L1 0', fill: '#ff0000', opacity: 0.5 },
      { d: 'M0 0 L1 0', stroke: '#00ff00', strokeWidth: 3, dash: [2, 2] },
      { text: 'note', at: { u: 1, v: 0 }, self: { u: 0, v: 1 }, offset: { x: 2, y: -2 }, color: '#0000ff', style: { fontSize: 9, bold: true, italic: true } },
      { text: 'plain', at: { u: 0.5, v: 1 } },
    ];
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200,
      data: { nodes: [{ id: 'a', lines: ['A'], at: { x: 10, y: 10 }, width: 80, height: 40, marks }], edges: [] } }] };
    const back = documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME })));
    expect(asGraph(back.pages[0]!).data.nodes[0]!.marks).toEqual(marks);
  });

  it('records the theme it read colors against when the scene names none', () => {
    const data = { nodes: [{ id: 'a', lines: ['A'], at: { x: 10, y: 10 }, width: 80, height: 40 }], edges: [] };
    const read = (theme: typeof THEME) => documentFromScene(
      pagedDocScene(diagramScene(data, { layout: 'none', measure: MEASURE, theme }), { doc: { [DIAGRAM_THEME_KEY]: undefined } }), { theme },
    );
    const paper = DIAGRAM_THEMES.paper!;
    expect(read(paper).theme).toBe('paper');
    const custom = { ...paper, id: 'mine' };
    expect(read(custom).theme).toBe(custom);
  });

  it('records the theme it read colors against when the scene names one this build cannot resolve', () => {
    const data = { nodes: [{ id: 'a', lines: ['A'], at: { x: 10, y: 10 }, width: 80, height: 40 }], edges: [] };
    const paper = DIAGRAM_THEMES.paper!;
    const read = (value: unknown, theme?: typeof THEME) => documentFromScene(
      pagedDocScene(diagramScene(data, { layout: 'none', measure: MEASURE, theme: paper }), { doc: { [DIAGRAM_THEME_KEY]: value } }), theme === undefined ? {} : { theme },
    ).theme;
    expect(read('from-a-newer-build', paper)).toBe('paper');
    expect(read('from-a-newer-build')).toBe('night');
    expect(read({ id: 'broken' }, paper)).toBe('paper');
    const custom = { ...paper, id: 'mine' };
    expect(read('from-a-newer-build', custom)).toBe(custom);
    // The scene's doc holds its own copy of a whole theme, written back as it holds it.
    expect(read(custom, paper)).toEqual(custom);
    expect(read('paper', DIAGRAM_THEMES.night)).toBe('paper');
  });

  it('keeps only the colors the theme does not give', () => {
    const scene = docScene();
    expect(nodeOf(scene, 'p1', 'b').colors).toEqual({ fill: '#123456' });
    expect(nodeOf(scene, 'p1', 'a').colors).toBeUndefined();
    setDiagramColor(scene as never, ['a'], 'stroke', '#00ff00');
    expect(nodeOf(scene, 'p1', 'a').colors).toEqual({ stroke: '#00ff00' });
  });

  it('reads an edge\'s ends, router, waypoints, and label', () => {
    expect(edgeOf(docScene(), 'ab')).toMatchObject({
      from: 'a', to: 'b', router: 'orthogonal', waypoints: [{ x: 200, y: 160 }], label: 'yes',
    });
  });

  it("reads an edge's stroke trim back as its own", () => {
    const scene = docScene();
    expect(edgeOf(scene, 'ab').colors?.trim).toBeUndefined();
    const data = scene.get('ab' as never)!.data as { stroke: Record<string, unknown> };
    scene.update('ab' as never, { data: { ...data, stroke: { ...data.stroke, trim: { end: 0.5 } } } });
    expect(edgeOf(scene, 'ab').colors?.trim).toEqual({ end: 0.5 });
  });

  it('keeps an edge whose ends are on different pages apart, without waypoints', () => {
    const doc = documentFromScene(docScene());
    expect(doc.crossPageEdges?.map((e) => e.id)).toEqual(['ac']);
    expect(doc.crossPageEdges![0]).toMatchObject({ from: 'a', to: 'c', router: 'bezier', label: 'away' });
    expect(doc.pages.map(asGraph).flatMap((p) => p.data.edges).map((e) => e.id)).toEqual(['ab', 'bm']);
  });

  it('reads a route layout owns, and an avoiding route, as routed rather than as waypoints', () => {
    const scene = docScene();
    editEdge(scene, 'ab', { laidOut: [{ x: 200, y: 160 }] });
    editEdge(scene, 'bm', { router: 'avoid', route: [{ x: 300, y: 260 }] });
    expect(edgeOf(scene, 'ab')).toMatchObject({ routed: [{ x: 200, y: 160 }] });
    expect(edgeOf(scene, 'ab').waypoints).toBeUndefined();
    expect(edgeOf(scene, 'bm')).toMatchObject({ router: 'avoid', routed: [{ x: 300, y: 260 }] });
  });

  it('reads a collapsed node back collapsed, with the rows it hides', () => {
    const rows: Row[] = [{ kind: 'header', text: 'User' }, { kind: 'field', label: 'id', value: 'int' }, { kind: 'divider' }, { kind: 'label', text: 'save()' }];
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200,
      data: { nodes: [{ id: 'u', rows, collapsed: true, at: { x: 10, y: 10 } }], edges: [] } }] };
    const back = asGraph(documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }))).pages[0]!).data.nodes[0]!;
    expect(back).toMatchObject({ collapsed: true });
    expect(back.rows?.map((r) => r.kind)).toEqual(['header', 'field', 'divider', 'label']);
    expect(back.rows?.slice(1)).toEqual(rows.slice(1));
  });

  it('reads back the own text color of a node whose only text row is its header', () => {
    const header: Row = { kind: 'header', text: 'User' };
    for (const rows of [[header], [header, { kind: 'label', text: 'save()' } as Row]]) {
      const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200, data: { nodes: [{
        id: 'u', rows, ...(rows.length > 1 ? { collapsed: true } : {}), colors: { text: '#ff0000' }, at: { x: 10, y: 10 },
      }], edges: [] } }] };
      const back = asGraph(documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }))).pages[0]!).data.nodes[0]!;
      expect(back.colors?.text).toBe('#ff0000');
    }
  });

  it('reads a node whose header has no title back with that header, collapsed or not', () => {
    const rows: Row[] = [{ kind: 'header', text: '' }, { kind: 'label', text: 'save()' }];
    for (const collapsed of [true, false]) {
      const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200,
        data: { nodes: [{ id: 'u', rows, ...(collapsed ? { collapsed } : {}), at: { x: 10, y: 10 } }], edges: [] } }] };
      const back = asGraph(documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }))).pages[0]!).data.nodes[0]!;
      expect(back.collapsed).toBe(collapsed ? true : undefined);
      expect(back.rows).toEqual(rows);
    }
  });

  it("reads a container's and a pool's own stroke width, and no lane's", () => {
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200, data: {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 40 } }], edges: [],
      containers: [
        { id: 'k', role: 'container', members: ['a'], colors: { strokeWidth: 3 } },
        { id: 'q', role: 'pool', box: { x: 100, y: 0, width: 150, height: 100 }, colors: { strokeWidth: 4 }, lanes: [{ id: 'l', size: 100 }] },
      ],
    } }] };
    const back = asGraph(documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }))).pages[0]!).data.containers!;
    expect(back.find((c) => c.id === 'k')!.colors).toEqual({ strokeWidth: 3 });
    const pool = back.find((c) => c.id === 'q')!;
    expect(pool.colors).toEqual({ strokeWidth: 4 });
    expect(pool.lanes![0]!.colors).toBeUndefined();
  });

  it("reads a container's reorder axis, as it does a cluster's", () => {
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 300, height: 200, data: {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 40 } }, { id: 'b', lines: ['B'], at: { x: 120, y: 40 } }], edges: [],
      containers: [{ id: 'k', role: 'container', members: ['a', 'b'], reorder: 'y' }],
    } }] };
    const back = documentFromScene(drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME })));
    expect(asGraph(back.pages[0]!).data.containers?.[0]).toMatchObject({ id: 'k', reorder: 'y' });
  });

  it('reads containers, with their members and boxes on their page', () => {
    const scene = docScene();
    expect(pageOf(scene, 'p1').data.containers).toEqual([
      { id: 'k', role: 'container', label: 'Box', members: ['m'], box: { x: 300, y: 40, width: 220, height: 140 } },
    ]);
  });

  it.each([
    { source: 'k', page: 'p1', label: 'Box', lanes: undefined },
    { source: 'p', page: 'p2', label: 'Pool', lanes: ['One', 'Two'] },
  ])('exports the duplicated region $label and its titles', ({ source, page, label, lanes }) => {
    const scene = docScene();
    const { ops, copies: [id] } = copyOps(scene as never, [source], (_id, node) => ({ pose: node.pose }), 'Duplicate');
    commitOps({ scene } as unknown as ActionDeps, ops, 'Duplicate');
    const region = pageOf(scene, page).data.containers!.find((container) => container.id === id);
    expect(region?.label).toBe(label);
    expect(region?.lanes?.map((lane) => lane.label)).toEqual(lanes);
  });

  it('reads a pool\'s axis, box, and lanes, each lane with its size and members', () => {
    const [pool] = pageOf(docScene(), 'p2').data.containers!;
    expect(pool).toMatchObject({ id: 'p', role: 'pool', label: 'Pool', axis: 'y', box: { x: 40, y: 300, width: 400, height: 240 } });
    expect(pool!.lanes).toEqual([
      { id: 'l1', label: 'One', size: 120, laidOut: 120, members: ['d'] },
      { id: 'l2', label: 'Two', size: 120, laidOut: 120 },
    ]);
  });

  it('leaves out a fitted container\'s box, which fits its members again', () => {
    const data = { ...DOC_DATA, containers: [{ ...DOC_DATA.containers![0]!, box: undefined }] };
    expect(pageOf(docScene(data), 'p1').data.containers![0]!.box).toBeUndefined();
  });

  describe('a shape on the pasteboard, in the gap between pages', () => {
    // 37 wide, the narrowest a shape gets, so at x 1001 or 1002 it fits the 40 gap with 1 and 2 to spare.
    const withGap = (x: number, edge: DataEdge): DocScene => docScene({
      ...DOC_DATA,
      nodes: [...DOC_DATA.nodes, { id: 'g', lines: ['Gap'], at: { x, y: 60 }, width: 37 }],
      edges: [...DOC_DATA.edges, edge],
    }, { pasteboard: true });

    it('exports a shape in the gap with the page nearest it, not the first', () => {
      const scene = withGap(1002, { id: 'gc', from: 'g', to: 'c' });
      expect(pageOf(scene, 'p2').data.nodes.map((n) => n.id)).toContain('g');
      expect(pageOf(scene, 'p1').data.nodes.map((n) => n.id)).not.toContain('g');
    });

    it('marks a connector cross-page exactly when the scene splits it', () => {
      const scene = withGap(1002, { id: 'gc', from: 'g', to: 'c' });
      const doc = documentFromScene(scene);
      expect(doc.crossPageEdges?.map((e) => e.id)).toEqual(['ac']);
      expect(pageOf(scene, 'p2').data.edges.map((e) => e.id)).toEqual(['gc']);
    });

    it('keeps a connector from a gap shape to another page whole, with its waypoints', () => {
      const wp = [{ x: 1020, y: 200 }];
      const scene = withGap(1001, { id: 'gc', from: 'g', to: 'c', router: 'orthogonal', waypoints: wp });
      const doc = documentFromScene(scene);
      expect(pageOf(scene, 'p1').data.nodes.map((n) => n.id)).toContain('g');
      expect(doc.crossPageEdges?.find((e) => e.id === 'gc')?.waypoints).toEqual(wp);
    });

    it('opens the gap shape onto the nearest page, with no pasteboard, which splits its connector to the other', () => {
      const doc = documentFromScene(withGap(1001, { id: 'gc', from: 'g', to: 'c' }));
      const live = drawnScene(documentSpecs(doc, { measure: MEASURE }));
      expect(live.get('g' as never)!.parent).toBe('p1');
      const splitIds = offPageOps(live, 'all').filter((o) => o.name === 'setData').map((o) => (o.args as { id: string }).id);
      expect(splitIds).toEqual(expect.arrayContaining(['ac', 'gc']));
    });
  });

  describe('where the scene splits a connector', () => {
    it('reads a cluster at its derived box, not its stale stored pose', () => {
      const scene = docScene({
        ...DOC_DATA,
        nodes: [
          ...DOC_DATA.nodes,
          { id: 'e', lines: ['E'], at: { x: 1500, y: 400 }, width: 64 },
          { id: 'f', lines: ['F'], at: { x: 1500, y: 500 }, width: 64 },
        ],
        clusters: [{ id: 'G', members: ['e', 'f'] }],
        edges: [...DOC_DATA.edges, { id: 'Gb', from: 'G', to: 'b', router: 'orthogonal', waypoints: [{ x: 500, y: 600 }] }],
      });
      dragBy(scene, ['e', 'f'], -1400);
      expect(scene.get('G' as never)!.parent).toBe('p1');
      expect((scene.get('G' as never)!.pose as { x: number }).x).toBeGreaterThan(1000);
      expect(pageOf(scene, 'p1').data.clusters?.map((g) => g.id)).toEqual(['G']);
      expect(pageOf(scene, 'p1').data.edges.find((e) => e.id === 'Gb')?.waypoints).toBeDefined();
      expect(documentFromScene(scene).crossPageEdges?.map((e) => e.id)).not.toContain('Gb');
    });

    it('puts a shape in a container on the container\'s page, and keeps its connector to that page on it', () => {
      const scene = docScene({
        ...DOC_DATA,
        nodes: [...DOC_DATA.nodes, { id: 'q', lines: ['Q'], at: { x: 1050, y: 320 }, width: 64 }],
        edges: [...DOC_DATA.edges, { id: 'qa', from: 'q', to: 'a' }],
        containers: [
          ...DOC_DATA.containers!,
          { id: 'K2', role: 'container', label: 'Wide', members: ['q'], box: { x: 700, y: 300, width: 450, height: 140 } },
        ],
      });
      const doc = documentFromScene(scene);
      expect(pageOf(scene, 'p1').data.nodes.map((n) => n.id)).toContain('q');
      expect(doc.crossPageEdges?.map((e) => e.id)).not.toContain('qa');
      expect(pageOf(scene, 'p1').data.edges.map((e) => e.id)).toContain('qa');
    });
  });

  it('reads a shape\'s divider rows back in their places among its text rows', () => {
    const rows: DataNode['rows'] = [{ kind: 'label', text: 'Order' }, { kind: 'divider' }, { kind: 'label', text: 'id' }, { kind: 'divider', inset: 4 }];
    const scene = docScene({ ...DOC_DATA, nodes: [...DOC_DATA.nodes, { id: 'u', rows, at: { x: 600, y: 300 } }] });
    expect(nodeOf(scene, 'p1', 'u').rows).toEqual([
      { kind: 'label', text: 'Order' }, { kind: 'divider' }, { kind: 'label', text: 'id' }, { kind: 'divider', inset: 4 },
    ]);
    expect(nodeOf(scene, 'p1', 'u').lines).toBeUndefined();
  });

  it('reads a field row back as a field, and as text once its label is edited away', () => {
    const rows: DataNode['rows'] = [{ kind: 'label', text: 'Order' }, { kind: 'divider' }, { kind: 'field', label: 'int', value: 'id PK' }];
    const scene = docScene({ ...DOC_DATA, nodes: [...DOC_DATA.nodes, { id: 'u', rows, at: { x: 600, y: 300 } }] });
    expect(nodeOf(scene, 'p1', 'u').rows).toEqual(rows);
    const row = scene.childrenOf('u' as never).find((id) => (scene.get(id)!.data as { bodyField?: string }).bodyField === 'int')!;
    scene.update(row, { data: { ...(scene.get(row)!.data as object), text: 'renamed' } });
    expect(nodeOf(scene, 'p1', 'u').rows![2]).toEqual({ kind: 'label', text: 'renamed' });
  });

  it('reads the labels at an edge\'s ends', () => {
    const endLabelPlacements = { to: { at: 0.8, offset: 12 } };
    const edges = DOC_DATA.edges.map((e, i) => (i === 0 ? { ...e, endLabels: { from: '1', to: '0..*' }, endLabelPlacements } : e));
    const scene = docScene({ ...DOC_DATA, edges });
    const id = DOC_DATA.edges[0]!.id!;
    expect(edgeOf(scene, id).endLabels).toEqual({ from: '1', to: '0..*' });
    expect(edgeOf(scene, id).endLabelPlacements).toEqual(endLabelPlacements);
    expect(edgeOf(scene, id).label).toBe(DOC_DATA.edges[0]!.label);
  });
});

describe('documentFromScene leaving out a plot or sequence', () => {
  const sequence: SequenceData = { participants: [{ id: 'a' }, { id: 'b' }], steps: [] };
  /** A sequence's root and a plot's root on page `p1`, each then moved into a group of its own. */
  function nestedRoots() {
    const doc: DiagramDocument = {
      pages: [
        { kind: 'sequence', id: 's', width: 200, height: 200, data: sequence },
        { kind: 'plot', id: 'c', width: 200, height: 150, data: { kind: 'pie', slices: [{ label: 'A', value: 1 }] } },
      ],
    };
    const scene = pagedDocScene(documentSpecs(doc, { theme: THEME, measure: MEASURE }).specs);
    const roots = contentRoots(scene).filter((id) => sequenceRootOf(scene.get(id)!) !== null || plotRootOf(scene.get(id)!) !== null);
    for (const id of roots) {
      const node = scene.get(id)!;
      const group = scene.add({ kind: 'group', layer: 'main', pose: node.pose, parent: node.parent ?? undefined, data: {} });
      scene.move(id, group);
    }
    return scene;
  }

  it('reads each nested in a group as an embed of its graph page, with no warning', () => {
    const warnings: string[] = [];
    const doc = documentFromScene(nestedRoots(), { warn: (m) => warnings.push(m) });
    expect(doc.pages.map((p) => p.kind)).toEqual(['graph', 'graph']);
    expect(asGraph(doc.pages[0]!).embeds?.map((e) => e.kind)).toEqual(['sequence', 'plot']);
    expect(warnings).toEqual([]);
  });

  it('warns of one nested on a page another plot exports', () => {
    const scene = nestedRoots();
    const group = contentRoots(scene).find((id) => plotRootOf(scene.get(scene.childrenOf(id)[0]!)) !== null)!;
    scene.move(scene.childrenOf(group)[0]!, scene.get(group)!.parent ?? null);
    const warnings: string[] = [];
    const doc = documentFromScene(scene, { warn: (m) => warnings.push(m) });
    expect(doc.pages[0]!.kind).toBe('plot');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/^The sequence "[^"]+" inside a group or container on page "p1" was left out: its page exports another plot or sequence\.$/);
  });

  it('says nothing of a plot or sequence that is its page', () => {
    const warnings: string[] = [];
    const doc: DiagramDocument = { pages: [{ kind: 'sequence', id: 's', width: 200, height: 200, data: sequence }] };
    documentFromScene(pagedDocScene(documentSpecs(doc, { theme: THEME, measure: MEASURE }).specs), { warn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
  });
});

it('reports standalone text omitted from a diagram document', () => {
  const scene = pagedDocScene(diagramScene({
    nodes: [{ id: 'a', at: { x: 100, y: 100 }, width: 80, height: 40, lines: ['Process'] }], edges: [],
  }, { layout: 'none', measure: MEASURE }));
  scene.add({
    kind: 'mark', layer: 'main', pose: { x: 120, y: 60, width: 80, height: 20 },
    data: { text: 'Heading' },
  } as never);
  const warnings: [string, string][] = [];
  documentFromScene(scene, { warn: (message, page) => warnings.push([message, page]) });
  expect(warnings).toEqual([[expect.stringContaining('"Heading"'), expect.any(String)]]);
});
