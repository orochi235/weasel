import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { asGraph } from '../../testing/asGraph';
import type { DataNode, DiagramData } from '@weasel-js/diagram';
import { readFlowchart } from './read';
import { documentSpecs } from '../../toScene';

const FLOW = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'flowchart', 'flow.mmd'), 'utf8');
const page = (text: string) => readFlowchart(text).document.pages.map(asGraph)[0]!;
const node = (data: DiagramData, id: string) => data.nodes.find((n) => n.id === id) as DataNode;

describe('reading Mermaid', () => {
  it('reads a flowchart to one page named by its title, laid out the way its header says', () => {
    const p = page(FLOW);
    expect(p).toMatchObject({ name: 'Order flow', direction: 'right' });
    expect(p.data.nodes.every((n) => n.at === undefined)).toBe(true);
    expect(page('flowchart BT\nA').direction).toBe('up');
    expect(page('graph TD\nA').direction).toBe('down');
  });

  it('reads each shape of the table, and the rest as rects with a warning', () => {
    const { document, warnings } = readFlowchart(FLOW);
    const outlines = Object.fromEntries(document.pages.map(asGraph)[0]!.data.nodes.map((n) => [n.id, n.outline]));
    expect(outlines).toEqual({
      start: 'stadium', check: 'diamond', pick: 'rect', wait: 'ellipse', pack: 'hexagon', label: 'parallelogram',
      ship: 'trapezoid', done: 'rect', db: 'cylinder',
    });
    expect(warnings.some((w) => w.startsWith('Mermaid shapes read as rectangles'))).toBe(false);
    const meta = readFlowchart('flowchart TD\nA(round) & B@{ shape: diam, label: "Meta" } & C@{ shape: cloud } & D@{ shape: bolt }');
    expect(meta.document.pages.map(asGraph)[0]!.data.nodes.map((n) => [n.outline, n.lines]))
      .toEqual([['roundRect', ['round']], ['diamond', ['Meta']], ['cloud', ['C']], ['rect', ['D']]]);
    expect(meta.warnings).toContain('Mermaid shapes read as rectangles: bolt.');
  });

  it('reads text: quoted, with entities and line breaks, and the id when there is none', () => {
    const p = page(FLOW);
    expect(node(p.data, 'done').lines).toEqual(['Done: "shipped"', 'and billed']);
    expect(node(p.data, 'pick').lines).toEqual(['Pick the order']);
    expect(page('flowchart TD\nA --> B').data.nodes.map((n) => n.lines)).toEqual([['A'], ['B']]);
    expect(node(page('flowchart TD\nA["`**Bold** move`"]').data, 'A').lines).toEqual(['Bold move']);
  });

  it('reads edges: chains, & groups, labels both ways, and strokes', () => {
    const p = page(FLOW);
    expect(p.data.edges.map((e) => [e.from, e.to, e.label])).toEqual([
      ['start', 'check', undefined], ['check', 'pick', 'Yes'], ['check', 'wait', 'No'], ['wait', 'check', undefined],
      ['pick', 'pack', undefined], ['pick', 'label', undefined], ['label', 'ship', undefined], ['ship', 'done', undefined],
      ['pack', 'db', undefined],
    ]);
    expect(p.data.edges[3]!.colors).toEqual({ dash: [4, 4] });
    expect(p.data.edges[4]!.colors).toEqual({ width: 3 });
    expect(p.data.edges[7]!.colors).toEqual({ markerEnd: null });
  });

  it('keeps the line breaks in an edge or subgraph label, blank lines among them', () => {
    const p = page('flowchart TD\n  subgraph g ["Floor<br>one"]\n    A -->|"one<br><br>two"| B\n  end');
    expect(p.data.edges[0]!.label).toBe('one\n\ntwo');
    expect(p.data.containers![0]!.label).toBe('Floor\none');
  });

  it('reads an edge id as the edge\'s id, and drops an edge\'s metadata with a warning', () => {
    const { document, warnings } = readFlowchart('flowchart TD\nA e1@--> B --> C\nA & B e2@-.- C\ne1@{ animate: true }');
    const p = asGraph(document.pages[0]!);
    expect(p.data.edges.map((e) => [e.id, e.from, e.to])).toEqual([
      ['e1', 'A', 'B'], ['B-C', 'B', 'C'], ['e2', 'A', 'C'], ['B-C-2', 'B', 'C'],
    ]);
    expect(p.data.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C']);
    expect(warnings).toContain('Mermaid edge metadata was dropped.');
  });

  it('reads heads at either end', () => {
    const p = page('flowchart TD\nA <--> B o--o C --o D --- E');
    expect(p.data.edges.map((e) => e.colors)).toEqual([
      { markerStart: 'arrow' }, { markerStart: 'circle', markerEnd: 'circle' }, { markerEnd: 'circle' }, { markerEnd: null },
    ]);
  });

  it('reads subgraphs as containers, a node in the deepest that names it', () => {
    const p = page(FLOW);
    expect(p.data.containers).toEqual([
      { id: 'warehouse', role: 'container', label: 'Warehouse floor', members: ['pick', 'pack', 'dock'], colors: { fill: '#eee' } },
      { id: 'dock', role: 'container', label: 'Loading dock', members: ['ship'] },
    ]);
  });

  it('reads an edge to a subgraph as one to its container', () => {
    const p = page('flowchart TD\nA --> S\nsubgraph S\nB\nend');
    expect(p.data.nodes.map((n) => n.id)).toEqual(['A', 'B']);
    expect(p.data.edges[0]).toMatchObject({ from: 'A', to: 'S' });
  });

  it('reads colors from classDef, class, :::, style, and linkStyle, the later over the earlier', () => {
    const p = page(FLOW);
    expect(node(p.data, 'check').colors).toEqual({ fill: '#f96', stroke: '#333', strokeWidth: 4 });
    expect(node(p.data, 'done').colors).toEqual({ fill: '#bbf', text: '#000' });
    expect(p.data.edges[0]!.colors).toEqual({ stroke: '#f00', label: '#00f' });
    const q = page('flowchart TD\nclassDef default fill:#111\nclassDef x fill:#222\nA:::x --> B\nstyle A fill:#333\nlinkStyle default stroke:#444,stroke-dasharray: 5 5');
    expect(q.data.nodes.map((n) => n.colors)).toEqual([{ fill: '#333' }, { fill: '#111' }]);
    expect(q.data.edges[0]!.colors).toEqual({ stroke: '#444', dash: [5, 5] });
  });

  it('names the page by its accessible title where there is no front matter title, as every other kind does', () => {
    const named = readFlowchart('flowchart TD\n  accTitle: Checkout flow\n  accDescr: Steps\n  A --> B');
    expect(named.document.pages[0]!.name).toBe('Checkout flow');
    expect(named.warnings).toEqual(['Mermaid accessible descriptions were dropped.']);
    const titled = readFlowchart('---\ntitle: T\n---\nflowchart TD\n  accTitle: Checkout flow\n  A --> B');
    expect(titled.document.pages[0]!.name).toBe('T');
    expect(titled.warnings).toEqual(['Mermaid accessible titles were dropped; the page is named by the title.']);
  });

  it('reads an apostrophe inside a plain metadata value as text, and a quoted value past a brace', () => {
    expect(node(readFlowchart('flowchart TD\n  A@{ shape: rect, label: it\'s done }').document.pages[0]!.data as DiagramData, 'A').lines).toEqual(['it\'s done']);
    expect(node(readFlowchart('flowchart TD\n  A@{ label: \'a } b\' }').document.pages[0]!.data as DiagramData, 'A').lines).toEqual(['a } b']);
  });

  it('warns that front matter other than the title was dropped', () => {
    expect(readFlowchart('---\nconfig:\n  look: handDrawn\n---\nflowchart TD\nA --> B').warnings)
      .toEqual(['Mermaid front matter other than the title was dropped.']);
  });

  it('warns for each construct a diagram does not hold', () => {
    expect(readFlowchart(FLOW).warnings).toEqual([
      'Mermaid statements a diagram does not hold were dropped: click.',
      'Mermaid subgraph directions were dropped; the page runs one way.',
      'Mermaid style properties a diagram does not hold were dropped: font-size.',
      'Mermaid configuration directives were dropped.',
    ]);
    expect(readFlowchart('flowchart TD\nA ~~~ B\nA --x B').warnings).toEqual([
      'Mermaid invisible links were dropped.', 'Mermaid cross ends read as arrows.',
    ]);
  });

  it('gives a subgraph a container id of its own where a node has its id', () => {
    const read = readFlowchart('flowchart TD\nsubgraph O\n  subgraph A\n    B\n  end\nend\nA[x] --> B');
    const data = asGraph(read.document.pages[0]!).data;
    expect(data.containers?.map((c) => [c.id, c.members])).toEqual([['O', ['A-1']], ['A-1', ['B']]]);
    expect(data.edges).toMatchObject([{ from: 'A', to: 'B' }]);
    expect(() => documentSpecs(read.document)).not.toThrow();
  });

  it('drops a stroke width or dash that is not a number, with a warning', () => {
    const read = readFlowchart('flowchart TD\nA-->B\nstyle A stroke-width:thick,stroke-dasharray:5 abc\nlinkStyle 0 stroke-width:thick');
    const data = asGraph(read.document.pages[0]!).data;
    expect(data.nodes.find((n) => n.id === 'A')!.colors).toBeUndefined();
    expect(data.edges[0]!.colors).toBeUndefined();
    expect(read.warnings).toContain('Mermaid style lengths that are not numbers were dropped: stroke-width:thick, stroke-dasharray:5 abc.');
  });

  it('warns that a lean-left shape reads as its mirror image', () => {
    const read = readFlowchart('flowchart LR\n  A[\\x\\] --> B[\\y/]\n  C@{ shape: trap-t }');
    expect(read.warnings).toContain('Mermaid shapes read as their mirror images: lean-left.');
  });

  it('reads an inverted trapezoid, trap-t, and manual as a manual operation', () => {
    const read = readFlowchart('flowchart LR\n  A[\\x/] --> B@{ shape: trap-t }\n  C@{ shape: manual }');
    expect(page('flowchart LR\n  A[\\x/] --> B@{ shape: trap-t }\n  C@{ shape: manual }').data.nodes.map((n) => n.outline))
      .toEqual(['manualOperation', 'manualOperation', 'manualOperation']);
    expect(read.warnings.some((w) => w.startsWith('Mermaid shapes read as their mirror images'))).toBe(false);
  });

  it('reads a `v` direction as down, and warns of one it does not know', () => {
    expect(readFlowchart('graph v\n  A --> B').document.pages[0]).toMatchObject({ direction: 'down' });
    expect(readFlowchart('flowchart XY\n  A --> B').warnings).toContain('Mermaid flowchart directions it does not know were read as top to bottom: XY.');
  });
});

describe('an escaped comma in a style value', () => {
  it('separates dash lengths without ending the property, through linkStyle and classDef', () => {
    const read = readFlowchart('flowchart TD\nA:::d --> B\nclassDef d stroke-dasharray:2\\,6,fill:#f00\nlinkStyle 0 stroke-dasharray:5\\,3,stroke:#00f');
    const data = asGraph(read.document.pages[0]!).data;
    expect(data.edges[0]!.colors).toEqual({ dash: [5, 3], stroke: '#00f' });
    expect(node(data, 'A').colors).toEqual({ fill: '#f00', dash: [2, 6] });
    expect(read.warnings).toEqual([]);
  });
});

describe('a linkStyle number past the last link', () => {
  it('is dropped with a warning naming it, counting invisible links, wherever the statement sits', () => {
    const read = readFlowchart('flowchart TD\nlinkStyle 1,5 stroke:#f00\nA --> B\nB ~~~ C\nlinkStyle 0,3 stroke:#0f0');
    expect(read.warnings).toContain('Mermaid linkStyle numbers that match no link were dropped: 5, 3.');
    expect(read.warnings.some((w) => /match no link.*\b[01]\b/.test(w))).toBe(false);
  });
});

describe('a class assigned to a named edge', () => {
  it('styles the edge under linkStyle, over its arrow syntax, wherever the class statement sits', () => {
    const read = readFlowchart([
      'flowchart TD', 'class e1,e2 emphasis', 'A e1@==> B', 'B e2@-.-> C', 'C --> D',
      'classDef emphasis stroke:#f00,stroke-width:5px,color:#0f0,stroke-dasharray:2 2', 'classDef default stroke:#999',
      'linkStyle default color:#00f', 'linkStyle 1 stroke:#000',
    ].join('\n'));
    const edges = asGraph(read.document.pages[0]!).data.edges;
    expect(edges[0]!.colors).toEqual({ stroke: '#f00', width: 5, label: '#00f', dash: [2, 2] });
    expect(edges[1]!.colors).toEqual({ stroke: '#000', width: 5, label: '#00f', dash: [2, 2] });
    expect(edges[2]!.colors).toEqual({ label: '#00f' });
  });
});

describe('a Markdown label over several lines', () => {
  it('reads as the node\'s lines, one per source line', () => {
    const data = asGraph(readFlowchart('flowchart TD\nA["`- one\n- two`"] --> B').document.pages[0]!).data;
    expect(node(data, 'A').lines).toEqual(['- one', '- two']);
  });
});

describe('a node whose id is a keyword', () => {
  it('keeps its links when a blank comes between it and the link', () => {
    const data = asGraph(readFlowchart('flowchart TD; style --> A; class & direction --> B').document.pages[0]!).data;
    expect(data.edges.map((e) => [e.from, e.to])).toEqual([['style', 'A'], ['class', 'B'], ['direction', 'B']]);
  });
});

describe('a subgraph title holding a character reference', () => {
  it('keeps its id and reads the reference in its title', () => {
    const data = asGraph(readFlowchart('flowchart TD\nsubgraph g [Review#59; approve]\nA\nend').document.pages[0]!).data;
    expect(data.containers?.map((c) => [c.id, c.label, c.members])).toEqual([['g', 'Review; approve', ['A']]]);
  });
});

describe('subgraphs declared by the same title', () => {
  it('stay apart, nested or side by side, where the title holds a space', () => {
    const nested = readFlowchart('flowchart TD\nsubgraph "In review"\nA\nsubgraph "In review"\nB\nend\nend');
    const data = asGraph(nested.document.pages[0]!).data;
    expect(data.containers?.map((c) => [c.id, c.label, c.members])).toEqual([
      ['In review', 'In review', ['A', 'In review-1']], ['In review-1', 'In review', ['B']],
    ]);
    expect(nested.warnings).toEqual([]);
    const siblings = asGraph(readFlowchart('flowchart TD\nsubgraph In review\nA\nend\nsubgraph In review\nB\nend').document.pages[0]!).data;
    expect(siblings.containers?.map((c) => [c.id, c.members])).toEqual([['In review', ['A']], ['In review-1', ['B']]]);
  });

  it('join under the first where the title is one word, which is its id, with a warning naming it', () => {
    const read = readFlowchart('flowchart TD\nsubgraph S [First]\nA\nend\nsubgraph S [Second]\nB\nend');
    expect(asGraph(read.document.pages[0]!).data.containers?.map((c) => [c.id, c.label, c.members])).toEqual([['S', 'First', ['A', 'B']]]);
    expect(read.warnings).toEqual(['Mermaid subgraphs declared twice were joined under the first, its title and place kept: S.']);
  });
});

describe('a node and a subgraph of one id', () => {
  it('tells them apart by how each reference is written, edges, inline classes, and metadata alike', () => {
    const read = readFlowchart([
      'flowchart TD', 'A e1@--> B', 'subgraph O', '  subgraph S', '    X', '  end', 'end', 'S[Separate node]:::alert --> C', 'S --> D',
      'S:::calm', 'e1@{ label: "Retry" } --> E', 'classDef alert fill:#f00', 'classDef calm fill:#0f0', 'class S bold',
      'classDef bold stroke:#00f', 'style S color:#fff',
    ].join('\n'));
    const data = asGraph(read.document.pages[0]!).data;
    expect(data.containers?.map((c) => [c.id, c.members, c.colors])).toEqual([
      ['O', ['S-1'], undefined], ['S-1', ['X'], { fill: '#0f0', stroke: '#00f', text: '#fff' }],
    ]);
    expect(node(data, 'S').colors).toEqual({ fill: '#f00', stroke: '#00f', text: '#fff' });
    expect(data.edges.map((e) => [e.from, e.to])).toEqual([['A', 'B'], ['S', 'C'], ['S-1', 'D'], ['e1', 'E']]);
    expect(node(data, 'e1').lines).toEqual(['Retry']);
    expect(read.warnings).not.toContain('Mermaid edge metadata was dropped.');
    expect(() => documentSpecs(read.document)).not.toThrow();
  });

  it('still drops a link\'s metadata written in a statement of its own, with a warning', () => {
    expect(readFlowchart('flowchart TD\nA e1@--> B\ne1@{ curve: basis }').warnings).toContain('Mermaid edge metadata was dropped.');
  });
});

describe('reading a linkStyle curve', () => {
  it('keeps the styles after "interpolate <curve>", and warns that the curve was dropped', () => {
    const { document, warnings } = readFlowchart('flowchart TD\nA-->B\nlinkStyle 0 interpolate basis stroke:#f00,stroke-width:4px');
    expect(asGraph(document.pages[0]!).data.edges[0]!.colors).toMatchObject({ stroke: '#f00' });
    expect(warnings).toEqual(['Mermaid link curves (linkStyle … interpolate) were dropped.']);
  });
});

describe('a node whose id is also a link\'s', () => {
  it('is read as a node where it carries no metadata', () => {
    const { document, warnings } = readFlowchart('flowchart TD\n  A e1@--> B\n  e1 --> C');
    const data = document.pages[0]!.data as DiagramData;
    expect(data.nodes.map((n) => n.id).sort()).toEqual(['A', 'B', 'C', 'e1']);
    expect(data.edges.map((e) => [e.from, e.to])).toEqual([['A', 'B'], ['e1', 'C']]);
    expect(warnings).not.toContain('Mermaid edge metadata was dropped.');
  });
});

describe('node metadata other than a shape and a label', () => {
  it('is dropped with a warning naming each key', () => {
    const { warnings } = readFlowchart('flowchart TD\n  A@{ shape: rect, icon: "fa:user", w: 80, img: "x.png" }');
    expect(warnings.find((m) => m.startsWith('Mermaid node metadata'))).toMatch(/icon.*w.*img|icon, w, img/);
  });
});
