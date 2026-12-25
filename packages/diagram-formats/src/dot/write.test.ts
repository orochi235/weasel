import { describe, expect, it } from 'vitest';
import type { DataNode, DiagramData } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage } from '../document';
import { documentFromScene } from '../fromScene';
import { docScene } from '../testing/docScene';
import { readDot } from './read';
import { writeDot } from './write';
import { asGraph } from '../testing/asGraph';

const pageOf = (data: DiagramData, extra: Partial<Omit<GraphPage, 'kind'>> = {}): DiagramDocument =>
  ({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data, ...extra }], theme: 'paper' });
const back = (doc: DiagramDocument, page?: string) => readDot(writeDot(doc, page !== undefined ? { page } : {}).text).document.pages.map(asGraph)[0]!;
const topology = (data: DiagramData) => data.edges.map((e) => [e.from, e.to, e.label]);
const shapes = (data: DiagramData) => Object.fromEntries(data.nodes.map((n) => [n.id, [n.outline ?? 'rect', n.lines]]));

const FLOW: DiagramData = {
  nodes: [
    { id: 'a', lines: ['Start'], outline: 'stadium' },
    { id: 'b', lines: ['Is it', '"done"?'], outline: 'diamond' },
    { id: 'c', lines: ['Back\\slash'], outline: 'ellipse' },
    { id: 'd', lines: ['Hex'], outline: 'hexagon' },
    { id: 'e', lines: ['Lean'], outline: 'parallelogram' },
    { id: 'f', lines: ['Trap'], outline: 'trapezoid' },
    { id: 'm', lines: ['By hand'], outline: 'manualOperation' },
    { id: 'node', lines: ['Keyword'] },
    { id: 'two words', lines: ['Spaced'] },
  ],
  edges: [
    { from: 'a', to: 'b', label: 'go' },
    { from: 'b', to: 'c', label: 'yes', fromPort: 's', toPort: 'n' },
    { from: 'b', to: 'node' },
    { from: 'node', to: 'two words' },
    { from: 'c', to: 'd' }, { from: 'd', to: 'e' }, { from: 'e', to: 'f' },
  ],
  containers: [
    { id: 'outer', role: 'container', label: 'Outer', members: ['c', 'inner'] },
    { id: 'inner', role: 'container', label: 'Inner', members: ['d'] },
  ],
};

describe('writing DOT', () => {
  it('reads back the same topology, labels, shapes, ports, and containers', () => {
    const p = back(pageOf(FLOW));
    expect(topology(p.data)).toEqual(topology(FLOW));
    expect(shapes(p.data)).toEqual(shapes(FLOW));
    expect(p.data.edges[1]).toMatchObject({ fromPort: 's', toPort: 'n' });
    expect(p.data.containers?.map((c) => [c.id, c.label, c.members])).toEqual([['outer', 'Outer', ['c', 'inner']], ['inner', 'Inner', ['d']]]);
  });

  it('writes a digraph named for its page, running the way the page does', () => {
    const { text } = writeDot(pageOf(FLOW, { name: 'My flow', direction: 'left' }));
    expect(text).toMatch(/^digraph "My flow" \{\n {2}rankdir=RL;\n {2}label="My flow";/);
    expect(back(pageOf(FLOW, { name: 'My flow', direction: 'left' }))).toMatchObject({ name: 'My flow', direction: 'left' });
    expect(writeDot(pageOf(FLOW)).text).not.toMatch(/rankdir/);
  });

  it('writes the theme\'s colors as defaults and each item\'s own over them', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], colors: { fill: '#ff0000' } }, { id: 'b', lines: ['B'], style: 'accent' }],
      edges: [{ from: 'a', to: 'b', colors: { stroke: '#00ff00', dash: [6, 4] } }],
    };
    const { text } = writeDot(pageOf(data));
    expect(text).toMatch(/node \[shape=box, style=filled, fillcolor="#[0-9a-f]+", color="#[0-9a-f]+", fontcolor="#[0-9a-f]+"\]/);
    const p = back(pageOf(data));
    expect(p.data.nodes[0]!.colors?.fill).toBe('#ff0000');
    expect(p.data.edges[0]!.colors).toMatchObject({ stroke: '#00ff00', dash: [6, 4] });
  });

  it('leaves a cluster unfilled when DOT cannot write its fill', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }], edges: [], containers: [{ id: 'c', role: 'container', members: ['a'], colors: { fill: 'var(--x)' } }] };
    const { text, warnings } = writeDot(pageOf(data));
    expect(warnings).toContain('DOT has no form for these colors, which were left out: var(--x).');
    expect(text).not.toMatch(/subgraph[^}]*style=filled/);
  });

  it('writes arrowheads and their absence', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: '1', from: 'a', to: 'b', colors: { markerEnd: null } },
        { id: '2', from: 'a', to: 'b', colors: { markerStart: 'circle' } },
        { id: '3', from: 'a', to: 'b', colors: { markerStart: 'arrow', markerEnd: null } },
      ],
    };
    const markers = (e: DiagramData['edges'][number]) => ({ markerStart: e.colors?.markerStart, markerEnd: e.colors?.markerEnd });
    expect(back(pageOf(data)).data.edges.map(markers)).toEqual(data.edges.map(markers));
  });

  it('writes a container\'s own stroke width as its cluster\'s penwidth', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }], edges: [], containers: [{ id: 'c', role: 'container', members: ['a'], colors: { strokeWidth: 3 } }] };
    expect(writeDot(pageOf(data)).text).toMatch(/subgraph cluster_c \{[^}]*penwidth=3;/);
    expect(back(pageOf(data)).data.containers![0]!.colors?.strokeWidth).toBe(3);
  });

  it('writes a group nested in a container with a stroke width so it does not read back with the container\'s', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }],
      edges: [],
      containers: [{ id: 'outer', role: 'container', members: ['inner'], colors: { strokeWidth: 4 } }],
      clusters: [{ id: 'inner', members: ['a'] }],
    };
    expect(back(pageOf(data)).data.containers?.map((c) => [c.id, c.colors?.strokeWidth])).toEqual([['outer', 4], ['inner', undefined]]);
  });

  it('resets a nested cluster\'s inherited colors when DOT cannot write its own', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }],
      edges: [],
      containers: [
        { id: 'outer', role: 'container', members: ['inner'], colors: { fill: '#ff0000', stroke: '#00ff00', text: '#0000ff' } },
        { id: 'inner', role: 'container', members: ['a'], colors: { fill: 'var(--f)', stroke: 'var(--s)', text: 'var(--t)' } },
      ],
    };
    const inner = back(pageOf(data)).data.containers?.find((c) => c.id === 'inner');
    expect(inner?.colors?.fill).not.toBe('#ff0000');
    expect(inner?.colors?.stroke).not.toBe('#00ff00');
    expect(inner?.colors?.text).not.toBe('#0000ff');
  });

  it('warns for a dash pattern DOT draws differently, and not for the two it has', () => {
    const data = (dash: number[]): DiagramData => ({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: '1', from: 'a', to: 'b', colors: { dash } }] });
    const warning = 'DOT draws only dashed and dotted lines; other dash patterns were written as dashed.';
    expect(writeDot(pageOf(data([10, 2]))).warnings).toContain(warning);
    expect(writeDot(pageOf({ nodes: [{ id: 'a', colors: { dash: [1, 1] } }], edges: [] })).warnings).toContain(warning);
    for (const dash of [[6, 4], [2, 3]]) expect(writeDot(pageOf(data(dash))).warnings).not.toContain(warning);
  });

  it('writes an open chevron, which DOT has no arrowhead for, as an arrow with a warning', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: '1', from: 'a', to: 'b', colors: { markerEnd: 'arrow-open' } }] };
    const { text, warnings } = writeDot(pageOf(data));
    expect(text).not.toMatch(/arrowhead/);
    expect(warnings).toContain('DOT has no arrowhead for some markers; they were written as arrows.');
  });

  it('writes every node\'s place, size, and the page box when all are placed', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', at: { x: 10, y: 20 }, width: 100, height: 40 }, { id: 'b', at: { x: 200, y: 150 }, width: 80, height: 50 }],
      edges: [],
    };
    const p = back(pageOf(data));
    expect(p).toMatchObject({ width: 400, height: 300 });
    expect(p.data.nodes.map((n: DataNode) => [n.at, n.width, n.height])).toEqual(data.nodes.map((n) => [n.at, n.width, n.height]));
  });

  it('writes the page in view, and warns for what DOT cannot hold', () => {
    const doc = documentFromScene(docScene());
    const { text, warnings } = writeDot(doc, { page: 'p2' });
    expect(text).toMatch(/subgraph cluster_p \{[\s\S]*subgraph cluster_l1 \{[\s\S]*"?d"? \[/);
    expect(back(doc, 'p2').data.containers?.map((c) => [c.id, c.members])).toEqual([['p', ['l1', 'l2']], ['l1', ['d']], ['l2', undefined]]);
    expect(warnings).toEqual([
      'DOT holds one page; connectors to other pages were dropped.',
      'DOT fits a box to what it holds; containers\' own places, sizes and padding were dropped.',
      'DOT has no pools or lanes; they were written as nested clusters.',
    ]);
    expect(writeDot(doc).warnings).toEqual([
      'DOT holds one page; connectors to other pages were dropped.',
      'DOT fits a box to what it holds; containers\' own places, sizes and padding were dropped.',
      'DOT holds no routes; connectors\' bends were dropped.',
      'DOT holds no connector routers; connectors read back curved.',
      'DOT draws only dashed and dotted lines; other dash patterns were written as dashed.',
    ]);
  });

  it('warns for groups, drawn outlines, ports DOT has no name for, and connectors to containers', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', ports: [{ id: 'out', at: { u: 1, v: 0.5 } }] }, { id: 'b', outline: { commands: [] } as never }],
      edges: [{ from: 'a', to: 'b', fromPort: 'out' }, { from: 'a', to: 'k' }],
      clusters: [{ id: 'g', members: ['a'] }],
      containers: [{ id: 'k', role: 'container', members: ['b'] }],
    };
    expect(writeDot(pageOf(data)).warnings).toEqual([
      'DOT has no groups; they were written as clusters, which read back as containers.',
      'DOT has no ports of a shape\'s own; shapes\' ports and port labels were dropped.',
      'DOT has no drawn outlines; those shapes were written as rectangles.',
      'DOT draws only dashed and dotted lines; other dash patterns were written as dashed.',
      'DOT has only compass ports; connectors\' other ports were dropped.',
      'DOT joins nodes only; connectors to containers and groups were dropped.',
    ]);
  });

  it('warns for a connector from a container on the written page to another page', () => {
    const doc: DiagramDocument = {
      ...pageOf({ nodes: [{ id: 'a' }], edges: [], containers: [{ id: 'k', role: 'container', members: ['a'] }] }),
      crossPageEdges: [{ id: 'kc', from: 'k', to: 'c' }],
    };
    expect(writeDot(doc).warnings).toContain('DOT holds one page; connectors to other pages were dropped.');
  });

  it('leaves out, with a warning, a connector whose end is on no shape or box of the page', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'z' }] };
    const { text, warnings } = writeDot(pageOf(data));
    expect(text).toContain('a -> b');
    expect(text).not.toContain('z');
    expect(warnings).toEqual(['DOT connectors whose ends are not on their page were left out.']);
  });

  it('warns that a shape\'s own ports and port labels were dropped, carried from a scene as `ports` alone', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', ports: [{ id: 'n', at: { u: 0.5, v: 0 }, label: 'top' }, { id: 'e', at: { u: 1, v: 0.5 } }] }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b' }],
    };
    expect(writeDot(pageOf(data)).warnings).toEqual(['DOT has no ports of a shape\'s own; shapes\' ports and port labels were dropped.']);
    expect(writeDot(pageOf({ nodes: [{ id: 'a', portLabels: { n: 'top' } }], edges: [] })).warnings)
      .toEqual(['DOT has no ports of a shape\'s own; shapes\' ports and port labels were dropped.']);
  });

  it('writes the outlines DOT has a shape for, and the rest as boxes with a warning', () => {
    const data: DiagramData = {
      nodes: (['cylinder', 'note', 'folder', 'octagon', 'triangle', 'cube', 'doubleEllipse', 'document'] as const)
        .map((outline) => ({ id: outline, lines: [outline], outline })),
      edges: [],
    };
    const { text, warnings } = writeDot(pageOf(data));
    expect(Object.fromEntries(readDot(text).document.pages.map(asGraph)[0]!.data.nodes.map((n) => [n.id, n.outline ?? 'rect']))).toEqual({
      cylinder: 'cylinder', note: 'note', folder: 'folder', octagon: 'octagon', triangle: 'triangle', cube: 'cube',
      doubleEllipse: 'doubleEllipse', document: 'document',
    });
    expect(warnings).toContain('DOT has no shape for some outlines; they were written as boxes.');
  });

  it('marks a stadium, and an outline DOT has no shape for, so both come back while Graphviz draws boxes', () => {
    const data: DiagramData = {
      nodes: (['stadium', 'roundRect', 'server', 'exclusiveGateway'] as const).map((outline) => ({ id: outline, lines: [outline], outline })),
      edges: [],
    };
    const { text } = writeDot(pageOf(data));
    expect(text).toMatch(/"stadium".*style="rounded,filled".*weasel_outline=stadium/);
    expect(text).toMatch(/"server".*weasel_outline=server/);
    expect(text).not.toMatch(/"roundRect".*weasel_outline/);
    expect(Object.fromEntries(readDot(text).document.pages.map(asGraph)[0]!.data.nodes.map((n) => [n.id, n.outline]))).toEqual({
      stadium: 'stadium', roundRect: 'roundRect', server: 'server', exclusiveGateway: 'exclusiveGateway',
    });
  });

  it('round-trips the crow\'s-foot and hollow-triangle heads', () => {
    const heads = ['triangle-hollow', 'crow-one', 'crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many'] as const;
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'] }, { id: 'b', lines: ['B'] }],
      edges: heads.map((h) => ({ from: 'a', to: 'b', colors: { markerEnd: h } })),
    };
    expect(back(pageOf(data)).data.edges.map((e) => e.colors?.markerEnd)).toEqual([...heads]);
  });

  it('writes the labels at an edge\'s ends as its tail and head labels, and reads them back', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', endLabels: { from: '1', to: '0..*' } }] };
    expect(writeDot(pageOf(data)).text).toContain('taillabel="1"');
    expect(back(pageOf(data)).data.edges[0]!.endLabels).toEqual({ from: '1', to: '0..*' });
  });

  it('writes ids and a page name holding backslashes and quotes so they read back as they were', () => {
    const data: DiagramData = { nodes: [{ id: 'ends\\' }, { id: 'say "\\"' }], edges: [{ from: 'ends\\', to: 'say "\\"' }] };
    const p = back(pageOf(data, { name: 'C:\\' }));
    expect(p.name).toBe('C:\\');
    expect(p.data.nodes.map((n) => n.id)).toEqual(['ends\\', 'say "\\"']);
    expect(topology(p.data)).toEqual([['ends\\', 'say "\\"', undefined]]);
  });

  it('writes an unlabeled cluster nested in a labeled one so it does not read back with its parent\'s label', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }],
      edges: [],
      containers: [
        { id: 'outer', role: 'container', label: 'Outer', members: ['inner'] },
        { id: 'inner', role: 'container', members: ['a'] },
      ],
    };
    expect(back(pageOf(data)).data.containers?.map((c) => [c.id, c.label])).toEqual([['outer', 'Outer'], ['inner', undefined]]);
  });

  it('writes a lane, which draws no fill, so it does not read back with its pool\'s fill', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }],
      edges: [],
      containers: [{ id: 'p', role: 'pool', label: 'Pool', lanes: [{ id: 'l', members: ['a'] }] }],
    };
    const containers = back(pageOf(data)).data.containers!;
    expect(containers.find((c) => c.id === 'p')!.colors?.fill).toBeDefined();
    expect(containers.find((c) => c.id === 'l')!.colors?.fill).toBeUndefined();
  });

  it('writes a dotted dash as dotted, so a dotted DOT edge or node reads back dotted', () => {
    const dot = 'digraph { a [style="filled,dotted"]; b; a -> b [style=dotted]; }';
    const p = readDot(writeDot(readDot(dot).document).text).document.pages.map(asGraph)[0]!;
    expect(p.data.nodes[0]!.colors?.dash).toEqual([2, 3]);
    expect(p.data.edges[0]!.colors?.dash).toEqual([2, 3]);
  });

  it('warns that a trimmed connector was written whole', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { trim: { end: 0.5 } } }] };
    expect(writeDot(pageOf(data)).warnings).toEqual(['DOT draws a connector whole; trims were dropped.']);
  });

  it('writes a stroke width too small or too large for plain digits as a numeral the reader takes', () => {
    const doc = pageOf({ nodes: [{ id: 'a', colors: { strokeWidth: 1e-7 } }, { id: 'b', colors: { strokeWidth: 1e21 } }], edges: [{ from: 'a', to: 'b', colors: { width: 1e21 } }] });
    const page = back(doc);
    expect(page.data.nodes.map((n) => n.colors?.strokeWidth)).toEqual([0, 1e21]);
    expect(page.data.edges[0]!.colors?.width).toBe(1e21);
  });

  it('resets an outer cluster\'s stroke and font color in a group\'s cluster inside it', () => {
    const doc = pageOf({ nodes: [{ id: 'a' }], edges: [], clusters: [{ id: 'g', members: ['a'] }], containers: [
      { id: 'c', role: 'container', label: 'C', colors: { stroke: '#ff0000', text: '#00ff00' }, members: ['g'] },
    ] });
    const g = back(doc).data.containers!.find((k) => k.id === 'g')!;
    expect(g.colors?.stroke).toBeUndefined();
    expect(g.colors?.text).toBeUndefined();
  });

  it('writes a container\'s dash as its cluster\'s style, and reads a dashed or dotted cluster back with one', () => {
    const doc = pageOf({ nodes: [{ id: 'a' }], edges: [], clusters: [{ id: 'g', members: ['a'] }], containers: [
      { id: 'c', role: 'container', label: 'C', colors: { dash: [2, 3] }, members: ['g'] },
    ] });
    expect(writeDot(doc).text).toContain('style="filled,dotted";');
    const containers = back(doc).data.containers!;
    expect(containers.find((k) => k.id === 'c')!.colors?.dash).toEqual([2, 3]);
    expect(containers.find((k) => k.id === 'g')!.colors?.dash).toBeUndefined();
    const read = asGraph(readDot('digraph { subgraph cluster_x { style=dashed; a } }').document.pages[0]!);
    expect(read.data.containers![0]!.colors?.dash).toEqual([6, 4]);
  });

  it('writes the theme\'s stroke widths as the node and edge defaults, so Graphviz and the reader draw them', () => {
    const doc: DiagramDocument = { ...pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] }), theme: 'night' };
    const { text } = writeDot(doc);
    expect(text).toMatch(/node \[[^\]]*penwidth=1\.5/);
    expect(text).toMatch(/edge \[[^\]]*penwidth=2/);
    const page = asGraph(readDot(text).document.pages[0]!);
    expect(page.data.nodes.map((n) => n.colors?.strokeWidth)).toEqual([1.5, 1.5]);
    expect(page.data.edges[0]!.colors?.width).toBe(2);
  });

  it('writes a node\'s size on a page that is not placed', () => {
    const page = back(pageOf({ nodes: [{ id: 'a', width: 144, height: 72 }, { id: 'b' }], edges: [] }));
    expect(page.data.nodes.map((n) => [n.id, n.width, n.height])).toEqual([['a', 144, 72], ['b', undefined, undefined]]);
  });

  it('throws on a page the document does not have, rather than writing the first', () => {
    expect(() => writeDot(pageOf({ nodes: [], edges: [] }), { page: 'p9' })).toThrow(/no page "p9"/);
  });

  it('names a shape in both a container and a group, which DOT writes in the container alone', () => {
    const doc = pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [], clusters: [{ id: 'g', members: ['a', 'b'] }], containers: [
      { id: 'k', role: 'container', members: ['a'] },
    ] });
    expect(writeDot(doc).warnings).toContain('DOT puts a shape or box in one box only; these were left out of the others: a.');
  });
});
