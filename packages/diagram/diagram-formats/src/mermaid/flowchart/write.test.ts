import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { asGraph } from '../../testing/asGraph';
import { DIAGRAM_THEMES, type DiagramData } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage } from '../../document';
import { documentFromScene } from '../../fromScene';
import { docScene } from '../../testing/docScene';
import { readFlowchart } from './read';
import { writeFlowchart } from './write';

const pageOf = (data: DiagramData, extra: Partial<Omit<GraphPage, 'kind'>> = {}): DiagramDocument =>
  ({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data, ...extra }], theme: 'paper' });
const back = (doc: DiagramDocument, page?: string) => readFlowchart(writeFlowchart(doc, page !== undefined ? { page } : {}).text).document.pages.map(asGraph)[0]!;
const topology = (data: DiagramData) => data.edges.map((e) => [e.from, e.to, e.label]);
const shapes = (data: DiagramData) => Object.fromEntries(data.nodes.map((n) => [n.id, [n.outline ?? 'rect', n.lines]]));

const FLOW: DiagramData = {
  nodes: [
    { id: 'a', lines: ['Start'], outline: 'stadium' },
    { id: 'b', lines: ['Is it', '"done"? #1 <b>'], outline: 'diamond' },
    { id: 'c', lines: ['Round [x] (y) {z} |p|'], outline: 'ellipse' },
    { id: 'd', lines: ['Hex'], outline: 'hexagon' },
    { id: 'e', lines: ['Lean'], outline: 'parallelogram' },
    { id: 'f', lines: ['Trap'], outline: 'trapezoid' },
    { id: 'g', lines: ['Plain'] },
    { id: 'h', lines: ['By hand'], outline: 'manualOperation' },
  ],
  edges: [
    { from: 'a', to: 'b', label: 'go | "now"' },
    { from: 'b', to: 'c', label: 'yes' },
    { from: 'b', to: 'g' },
    { from: 'c', to: 'd' }, { from: 'd', to: 'e' }, { from: 'e', to: 'f' },
  ],
  containers: [
    { id: 'outer', role: 'container', label: 'Outer box', members: ['c', 'inner'] },
    { id: 'inner', role: 'container', label: 'Inner', members: ['d'] },
  ],
};

describe('an id holding a combining mark', () => {
  it('is written as it is and read back as the same id', () => {
    const id = 'cafe\u0301';
    const { text } = writeFlowchart(pageOf({ nodes: [{ id }, { id: 'b' }], edges: [{ from: id, to: 'b' }] }));
    expect(text).toContain(`${id} --> b`);
    expect(back(pageOf({ nodes: [{ id }, { id: 'b' }], edges: [{ from: id, to: 'b' }] })).data.nodes.map((n) => n.id)).toEqual([id, 'b']);
  });
});

describe('writing Mermaid', () => {
  it('leaves out, with a warning, a link whose end is on no shape or box of the page, rather than invent one', () => {
    const doc = pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'z' }] });
    expect(back(doc).data.nodes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(writeFlowchart(doc).warnings).toContain('Mermaid connectors whose ends are not on their page were left out.');
  });

  it('reads back text that looks like an entity or a markdown string as written', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['`tick`'] }, { id: 'b', lines: ['Tom &amp; Jerry', 'A & B'] }],
      edges: [{ from: 'a', to: 'b', label: '&lt;3 &#65;' }],
    };
    const p = back(pageOf(data));
    expect(shapes(p.data)).toEqual({ a: ['rect', ['`tick`']], b: ['rect', ['Tom &amp; Jerry', 'A & B']] });
    expect(p.data.edges[0]!.label).toBe('&lt;3 &#65;');
  });

  it('reads back a label\'s line breaks, blank lines among them', () => {
    const doc = pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', label: 'one\n\ntwo' }] });
    expect(back(doc).data.edges[0]!.label).toBe('one\n\ntwo');
  });

  it('reads back the same topology, labels, shapes, and containers', () => {
    const p = back(pageOf(FLOW));
    expect(topology(p.data)).toEqual(topology(FLOW));
    expect(shapes(p.data)).toEqual(shapes(FLOW));
    expect(p.data.containers?.map((c) => [c.id, c.label, c.members])).toEqual([['outer', 'Outer box', ['c', 'inner']], ['inner', 'Inner', ['d']]]);
  });

  it('writes a flowchart titled for its page, running the way the page does', () => {
    const doc = pageOf(FLOW, { name: 'My: flow', direction: 'right' });
    expect(writeFlowchart(doc).text).toMatch(/^---\ntitle: "My: flow"\n---\nflowchart LR\n/);
    expect(back(doc)).toMatchObject({ name: 'My: flow', direction: 'right' });
    expect(writeFlowchart(pageOf(FLOW)).text).toMatch(/^flowchart TD\n/);
  });

  it('renames ids Mermaid cannot read, keeping their text', () => {
    const data: DiagramData = {
      nodes: [{ id: 'end', lines: ['End'] }, { id: 'two words' }, { id: 'two_words' }, { id: 'x-->y' }],
      edges: [{ from: 'end', to: 'two words' }, { from: 'two words', to: 'x-->y' }],
    };
    const p = back(pageOf(data));
    expect(p.data.nodes.map((n) => [n.id, n.lines])).toEqual([
      ['end_', ['End']], ['two_words_2', []], ['two_words', []], ['x_y', []],
    ]);
    expect(topology(p.data)).toEqual([['end_', 'two_words_2', undefined], ['two_words_2', 'x_y', undefined]]);
  });

  it('keeps ids that differ from a keyword only in case, which a flowchart reads as ids', () => {
    const data: DiagramData = { nodes: [{ id: 'Start' }, { id: 'End' }, { id: 'GRAPH' }, { id: 'Style' }], edges: [{ from: 'Start', to: 'End' }] };
    const p = back(pageOf(data));
    expect(p.data.nodes.map((n) => n.id)).toEqual(['Start', 'End', 'GRAPH', 'Style']);
    expect(topology(p.data)).toEqual([['Start', 'End', undefined]]);
  });

  it('keeps ids in other scripts, which a flowchart reads', () => {
    const data: DiagramData = { nodes: [{ id: 'café' }, { id: '日本' }, { id: 'Ωmega_2' }], edges: [{ from: 'café', to: '日本' }] };
    const p = back(pageOf(data));
    expect(p.data.nodes.map((n) => n.id)).toEqual(['café', '日本', 'Ωmega_2']);
    expect(topology(p.data)).toEqual([['café', '日本', undefined]]);
  });

  it('writes the theme\'s colors as the default class and each item\'s own over them', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], colors: { fill: 'rgba(255, 0, 0, 0.5)' } }, { id: 'b', lines: ['B'], colors: { fill: 'rgba(255, 0, 0, 0.5)' } }, { id: 'c' }],
      edges: [{ from: 'a', to: 'b', colors: { stroke: '#00ff00' } }, { from: 'b', to: 'c' }],
      containers: [{ id: 'k', role: 'container', members: ['c'], colors: { stroke: '#0000ff' } }],
    };
    const { text } = writeFlowchart(pageOf(data));
    expect(text).toMatch(/classDef default fill:#[0-9a-f]+,stroke:#[0-9a-f]+,color:#[0-9a-f]+\n/);
    expect(text).toMatch(/classDef s1 fill:#ff000080\n {2}class a,b s1\n/);
    const p = back(pageOf(data));
    expect(p.data.nodes[0]!.colors?.fill).toBe('#ff000080');
    expect(p.data.edges[0]!.colors?.stroke).toBe('#00ff00');
    expect(p.data.containers![0]!.colors?.stroke).toBe('#0000ff');
  });

  it('writes link strokes and heads', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: '1', from: 'a', to: 'b', colors: { markerEnd: null } },
        { id: '2', from: 'a', to: 'b', colors: { markerStart: 'circle', markerEnd: 'circle' } },
        { id: '3', from: 'a', to: 'b', colors: { markerStart: 'arrow' } },
        { id: '4', from: 'a', to: 'b', colors: { dash: [4, 4] } },
        { id: '5', from: 'a', to: 'b', colors: { width: 3 } },
      ],
    };
    expect(writeFlowchart(pageOf(data)).text).toMatch(/a 1@--- b\n {2}a 2@o--o b\n {2}a 3@<--> b\n {2}a 4@-.-> b\n {2}a 5@==> b\n/);
    const strokes = (e: DiagramData['edges'][number]) =>
      [e.colors?.markerStart, e.colors?.markerEnd, e.colors?.dash !== undefined, (e.colors?.width ?? 0) >= 3];
    expect(back(pageOf(data)).data.edges.map(strokes)).toEqual(data.edges.map(strokes));
  });

  it('writes an edge\'s id where reading it back would not give the edge that id', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: 'a-b', from: 'a', to: 'b' }, { id: 'go', from: 'a', to: 'b' }, { id: 'back', from: 'b', to: 'a' },
        { id: 'b-a', from: 'b', to: 'a' }, { from: 'b', to: 'a' },
      ],
    };
    const { text } = writeFlowchart(pageOf(data));
    expect(text).toContain('  a --> b\n  a go@--> b\n  b back@--> a\n  b b-a@--> a\n  b --> a\n');
    expect(back(pageOf(data)).data.edges.map((e) => e.id)).toEqual(['a-b', 'go', 'back', 'b-a', 'b-a-2']);
  });

  it('writes no edge id a node, a subgraph or an earlier edge holds, which a reader would mint another for anyway', () => {
    const data: DiagramData = {
      nodes: [{ id: 'A' }, { id: 'B' }],
      edges: [{ id: 'B', from: 'A', to: 'B' }, { id: 'S', from: 'B', to: 'A' }, { id: 'x', from: 'A', to: 'B' }, { id: 'x', from: 'B', to: 'A' }],
      containers: [{ id: 'S', role: 'container', members: ['A'] }],
    };
    const { text } = writeFlowchart(pageOf(data));
    expect(text).toContain('  A --> B\n  B --> A\n  A x@--> B\n  B --> A\n');
    expect(text).not.toMatch(/[BS]@/);
  });

  it('writes a dash other than a dotted link\'s own in its link style, so it reads back', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b', colors: { dash: [4, 4] } }, { from: 'a', to: 'b', colors: { dash: [2, 3] } }],
    };
    const { text } = writeFlowchart(pageOf(data));
    expect(text).not.toMatch(/linkStyle 0 /);
    expect(back(pageOf(data)).data.edges.map((e) => e.colors?.dash)).toEqual([[4, 4], [2, 3]]);
  });

  it('writes the page in view, and warns for what Mermaid cannot hold', () => {
    const doc = documentFromScene(docScene());
    const { warnings } = writeFlowchart(doc, { page: 'p2' });
    expect(back(doc, 'p2').data.containers?.map((c) => [c.id, c.members])).toEqual([['p', ['l1', 'l2']], ['l1', ['d']], ['l2', undefined]]);
    expect(warnings).toEqual([
      'Mermaid holds one page; connectors to other pages were dropped.',
      'Mermaid fits a box to what it holds; containers\' own places, sizes and padding were dropped.',
      'Mermaid holds no positions; the page is laid out again when read.',
      'Mermaid has no pools or lanes; they were written as nested subgraphs.',
    ]);
  });

  it('warns for ports and for ends Mermaid cannot draw', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b', fromPort: 'e' }, { from: 'a', to: 'b', colors: { markerStart: 'circle' } }],
    };
    expect(writeFlowchart(pageOf(data)).warnings).toEqual([
      'Mermaid has no ports; connectors\' ports were dropped.',
      'Mermaid draws a link\'s two heads alike; some ends were changed.',
    ]);
  });

  it('writes a cylinder, a double ellipse, and a rounded rect in brackets, and an outline it has none for as a rectangle', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'a', lines: ['Store'], outline: 'cylinder' },
        { id: 'b', lines: ['Event'], outline: 'doubleEllipse' },
        { id: 'c', lines: ['Fold'], outline: 'note' },
        { id: 'd', lines: ['Round'], outline: 'roundRect' },
      ],
      edges: [],
    };
    const { text, warnings } = writeFlowchart(pageOf(data));
    expect(shapes(readFlowchart(text).document.pages.map(asGraph)[0]!.data)).toEqual({
      a: ['cylinder', ['Store']], b: ['doubleEllipse', ['Event']], c: ['rect', ['Fold']], d: ['roundRect', ['Round']],
    });
    expect(warnings).toContain('Mermaid has no bracket shape for some outlines; they were written as rectangles.');
  });

  it('writes BPMN figures as the nearest bracket shape, and says what they lost', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'a', lines: ['Start'], outline: 'event' },
        { id: 'b', lines: ['Wait'], outline: 'intermediateEvent' },
        { id: 'c', lines: ['Which'], outline: 'exclusiveGateway' },
        { id: 'd', lines: ['Sub'], outline: 'subprocess' },
      ],
      edges: [],
    };
    const { text, warnings } = writeFlowchart(pageOf(data));
    expect(shapes(readFlowchart(text).document.pages.map(asGraph)[0]!.data)).toEqual({
      a: ['ellipse', ['Start']], b: ['doubleEllipse', ['Wait']], c: ['diamond', ['Which']], d: ['roundRect', ['Sub']],
    });
    expect(warnings).toEqual([expect.stringMatching(/^Mermaid has no BPMN figures; .*gateways as diamonds without their markers/)]);
  });

  it('warns that a trimmed connector was written whole', () => {
    const data: DiagramData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { trim: { end: 0.5 } } }] };
    expect(writeFlowchart(pageOf(data)).warnings).toEqual(['Mermaid draws a connector whole; trims were dropped.']);
  });

  it('renames a node named accTitle or accDescr, so its edges read back', () => {
    for (const id of ['accTitle', 'accDescr']) {
      const text = writeFlowchart({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id }, { id: 'b' }], edges: [{ from: id, to: 'b' }] } }] }).text;
      expect(asGraph(readFlowchart(text).document.pages[0]!).data.edges).toHaveLength(1);
    }
  });

  it('warns that an end it has no head for was written as an arrow', () => {
    for (const markerEnd of ['diamond', 'crow-many'] as const) {
      const { text, warnings } = writeFlowchart({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd } }] } }] });
      expect(text).toContain('a --> b');
      expect(warnings).toContain('Mermaid flowchart links end in arrows or circles; other ends were written as arrows.');
    }
  });
});

describe('ids the flowchart reader takes', () => {
  it('are written as they are: a leading digit, a hyphen, and a dot', () => {
    const doc = readFlowchart('flowchart TD\n  1 --> node-1\n  a.b --> 1').document;
    const ids = (d: DiagramDocument) => asGraph(d.pages[0]!).data.nodes.map((n) => n.id).sort();
    expect(ids(readFlowchart(writeFlowchart(doc).text).document)).toEqual(['1', 'a.b', 'node-1']);
  });
});

describe('a node outlined by a path', () => {
  it('is written as a rectangle, with a warning', () => {
    const { text, warnings } = writeFlowchart(pageOf({ nodes: [{ id: 'a', outline: rectPath(0, 0, 10, 10) }], edges: [] }));
    expect(text).toContain('a[" "]');
    expect(warnings).toContain('Mermaid has no bracket shape for some outlines; they were written as rectangles.');
  });
});

describe('an edge id the flowchart cannot hold', () => {
  const LOST = 'Mermaid link ids are one word; other link ids were dropped and read back as their ends.';

  it('is dropped with a warning', () => {
    const { text, warnings } = writeFlowchart(pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: 'checkout complete', from: 'a', to: 'b' }] }));
    expect(text).toContain('  a --> b\n');
    expect(warnings).toContain(LOST);
  });

  it('is not warned of where the id is written, or is only one a reader minted from its ends', () => {
    const writable = writeFlowchart(pageOf({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: 'done', from: 'a', to: 'b' }] }));
    expect(writable.text).toContain('  a done@--> b\n');
    expect(writable.warnings).not.toContain(LOST);
    const read = readFlowchart('flowchart TD\n  my-node["x y"] --> b\n  my-node --> b').document;
    expect(writeFlowchart(read).warnings).not.toContain(LOST);
    const renamed = writeFlowchart(pageOf({ nodes: [{ id: 'a b' }, { id: 'c' }], edges: [{ id: 'a b-c', from: 'a b', to: 'c' }, { id: 'a b-c-2', from: 'a b', to: 'c' }] }));
    expect(renamed.warnings).not.toContain(LOST);
  });
});

describe('the page\'s default link width and dash', () => {
  const paper = DIAGRAM_THEMES.paper!;
  const themed = (edge: Partial<typeof paper.edge>, edges: DiagramData['edges']): DiagramDocument =>
    ({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges } }], theme: { ...paper, edge: { ...paper.edge, ...edge } } });
  const widths = (doc: DiagramDocument) => back(doc).data.edges.map((e) => e.colors?.width);
  const dashes = (doc: DiagramDocument) => back(doc).data.edges.map((e) => e.colors?.dash);

  it('writes the theme\'s width in linkStyle default, and an edge\'s own width over it', () => {
    const doc = themed({ width: 2 }, [{ from: 'a', to: 'b' }, { from: 'a', to: 'b', colors: { width: 3 } }]);
    expect(writeFlowchart(doc).text).toMatch(/linkStyle default stroke:#[0-9a-f]+,color:#[0-9a-f]+,stroke-width:2px\n/);
    expect(widths(doc)).toEqual([2, 3]);
  });

  it('writes the theme\'s dash, and an edge\'s own dotted or solid line over it', () => {
    const doc = themed({ dash: [6, 2] }, [{ from: 'a', to: 'b' }, { from: 'a', to: 'b', colors: { dash: [4, 4] } }, { from: 'a', to: 'b', colors: { dash: [] } }]);
    expect(writeFlowchart(doc).text).toContain(',stroke-dasharray:6 2\n');
    expect(dashes(doc)).toEqual([[6, 2], [4, 4], []]);
  });
});
