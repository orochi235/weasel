import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { parseMindmap } from './parse';
import { readMindmap } from './read';
import { writeMindmap } from './write';

const LAUNCH = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'mindmap', 'launch.mmd'), 'utf8');
const page = (text: string) => onlyPage(readMindmap(text).document);

describe('reading a Mermaid mind map', () => {
  it('reads a page of notation mindmap, laid out radially', () => {
    expect(page(LAUNCH)).toMatchObject({ name: 'Product launch', notation: 'mindmap', layout: { name: 'radial' } });
  });

  it('reads each node with its shape, its own id or one from its place', () => {
    expect(page(LAUNCH).data.nodes.map((n) => [n.id, n.outline, n.lines])).toEqual([
      ['root', 'ellipse', ['Launch']], ['n2', undefined, ['Research']], ['n3', undefined, ['Interviews']], ['n4', undefined, ['Survey']],
      ['plan', 'rect', ['Plan']], ['n6', undefined, ['Timeline']], ['n7', undefined, ['Budget']],
      ['risks', 'cloud', ['Risks']], ['n9', undefined, ['Delays']], ['n10', undefined, ['Costs']],
      ['n11', undefined, ['Marketing']], ['n12', 'roundRect', ['Blog posts']], ['n13', 'hexagon', ['Ads']],
      ['n14', undefined, ['Support']], ['n15', 'cloud', ['Help desk']], ['n16', undefined, ['Docs site']],
    ]);
  });

  it('gives a repeated id of a node\'s own a unique one', () => {
    const ids = page('mindmap\n  a[A]\n    a[B]\n    a_2[C]\n    n4').data.nodes.map((n) => n.id);
    expect(ids).toEqual(['a', 'a_3', 'a_2', 'n4']);
  });

  it('joins each node to its parent by indentation, with no arrowheads', () => {
    const { edges } = page(LAUNCH).data;
    expect(edges.filter((e) => e.from === 'root').map((e) => e.to)).toEqual(['n2', 'plan', 'risks', 'n11', 'n14']);
    expect(edges.find((e) => e.to === 'n3')).toMatchObject({ from: 'n2', colors: { markerEnd: null } });
  });

  it('warns of icons, classes, and bangs', () => {
    expect(readMindmap(LAUNCH).warnings).toEqual(['Mermaid mind map icons were dropped.', 'Mermaid mind map bangs were read as clouds.']);
  });

  it('warns that a bang is read as a cloud', () => {
    const { document, warnings } = readMindmap('mindmap\n  root))Boom((\n');
    expect(warnings).toEqual(['Mermaid mind map bangs were read as clouds.']);
    expect(onlyPage(document).data.nodes[0]?.outline).toBe('cloud');
  });

  it('names the line of a second root and of an icon with no node', () => {
    expect(() => parseMindmap('mindmap\n  a\n  b')).toThrow('Mermaid, line 3: a mind map has one root; this line is indented no deeper than it');
    expect(() => parseMindmap('mindmap\n  ::icon(x)')).toThrow('Mermaid, line 2: an icon or class must follow a node');
  });
});

describe('writing a Mermaid mind map', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(LAUNCH);
    const text = writeMindmap({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeMindmap({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes the tree indented, ids only where a node gives its own, and brackets in plain text escaped', () => {
    const text = writeMindmap({ pages: [page(LAUNCH)] }).text;
    expect(text).toContain('mindmap\n  root((Launch))\n    Research\n      Interviews\n');
    expect(text).toContain('    risks)Risks(\n');
    expect(text).toContain('      (Blog posts)\n');
    const odd = writeMindmap({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a', lines: ['f(x)'] }, { id: 'b' }, { id: 'c' }], edges: [{ from: 'a', to: 'b' }] },
    }] });
    expect(odd.text).toContain('  f#40;x#41;\n');
    expect(page(odd.text).data.nodes[0]!.lines).toEqual(['f(x)']);
    expect(odd.warnings).toContain('Mermaid mind maps hold one tree; shapes outside the first root\'s were dropped.');
  });

  const graph = (ids: string[], edges: [string, string][]) => ({ pages: [{
    kind: 'graph' as const, id: 'p', width: 100, height: 100,
    data: { nodes: ids.map((id) => ({ id, lines: [id.toUpperCase()] })), edges: edges.map(([from, to]) => ({ from, to, colors: { markerEnd: null } })) },
  }] });
  const LOOP = 'Mermaid mind maps hold a tree; connectors that would join a shape to a second parent, or close a loop, were dropped.';
  const IDS = 'Mermaid mind map nodes with no shape hold no id; their ids were dropped.';

  it('warns that a plain node\'s own id was dropped, and not of one the reader would give it again', () => {
    expect(writeMindmap(graph(['n1', 'n2'], [['n1', 'n2']])).warnings).toEqual([]);
    expect(writeMindmap(graph(['n1', 'kept'], [['n1', 'kept']])).warnings).toEqual([IDS]);
  });

  it('roots the tree at a shape whose only parent is itself, and warns of the self-loop', () => {
    const out = writeMindmap(graph(['b', 'a'], [['a', 'a'], ['a', 'b']]));
    expect(out.text).toBe('mindmap\n  A\n    B\n');
    expect(out.warnings).toEqual([LOOP, IDS]);
  });

  it('roots a page whose connectors make a loop at its first shape, and warns of the connector closing it', () => {
    const out = writeMindmap(graph(['a', 'b', 'c'], [['a', 'b'], ['b', 'c'], ['c', 'a']]));
    expect(out.text).toBe('mindmap\n  A\n    B\n      C\n');
    expect(out.warnings).toEqual([LOOP, IDS]);
    expect(writeMindmap(graph(['a'], [['a', 'a']])).text).toBe('mindmap\n  A\n');
  });

  it('warns of a connector drawn with an arrow, which no branch has', () => {
    const out = writeMindmap({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'n1' }, { id: 'n2' }], edges: [{ from: 'n1', to: 'n2' }] } }] });
    expect(out.warnings).toEqual(['Mermaid draws a mind map\'s branches its own way; connectors\' widths, dashes and ends were dropped.']);
  });

  it('warns of a connector joining a shape to a second parent', () => {
    const out = writeMindmap(graph(['a', 'b', 'c', 'd'], [['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd']]));
    expect(out.text).toBe('mindmap\n  A\n    B\n      D\n    C\n');
    expect(out.warnings).toEqual([LOOP, IDS]);
    expect(writeMindmap(graph(['a', 'b'], [['a', 'b']])).warnings).toEqual([IDS]);
  });
});

describe('writing a mind map whose first connectors to a shape make a loop', () => {
  const graph = (ids: string[], edges: [string, string][]) => ({ pages: [{
    kind: 'graph' as const, id: 'p', width: 100, height: 100,
    data: { nodes: ids.map((id) => ({ id, lines: [id.toUpperCase()] })), edges: edges.map(([from, to]) => ({ from, to, colors: { markerEnd: null } })) },
  }] });

  it('places every shape the root reaches, dropping only the connector that closes the loop', () => {
    const out = writeMindmap(graph(['root', 'a', 'b'], [['b', 'a'], ['a', 'b'], ['root', 'a']]));
    expect(out.text).toBe('mindmap\n  ROOT\n    A\n      B\n');
    expect(out.warnings).not.toContain('Mermaid mind maps hold one tree; shapes outside the first root\'s were dropped.');
    expect(out.warnings).toContain('Mermaid mind maps hold a tree; connectors that would join a shape to a second parent, or close a loop, were dropped.');
  });
});

describe('writing a mind map\'s ids', () => {
  const doc = (nodes: object[], edges: [string, string][] = []) => ({ pages: [{
    kind: 'graph' as const, id: 'p', width: 100, height: 100,
    data: { nodes, edges: edges.map(([from, to]) => ({ from, to, colors: { markerEnd: null } })) } as never,
  }] });
  const ids = (text: string) => page(text).data.nodes.map((n) => n.id);

  it('writes a shaped node\'s id where the reader would number another node with it, so a plain one keeps its own', () => {
    const out = writeMindmap(doc([{ id: 'n1_2', lines: ['Root'] }, { id: 'n1', outline: 'rect', lines: ['Child'] }], [['n1_2', 'n1']]));
    expect(out.warnings).toEqual([]);
    expect(ids(out.text)).toEqual(['n1_2', 'n1']);
  });

  it('still warns of a plain node\'s id that is lost', () => {
    const out = writeMindmap(doc([{ id: 'kept', lines: ['Root'] }, { id: 'n1', outline: 'rect', lines: ['Child'] }], [['kept', 'n1']]));
    expect(out.warnings).toEqual(['Mermaid mind map nodes with no shape hold no id; their ids were dropped.']);
  });

  it('leaves off a shaped node\'s numbered id the reader gives back, and writes one it would not', () => {
    const out = writeMindmap(doc([{ id: 'n2', outline: 'rect', lines: ['A'] }, { id: 'n2_2', outline: 'rect', lines: ['B'] }], [['n2', 'n2_2']]));
    expect(out.text).toBe('mindmap\n  n2[A]\n    [B]\n');
    expect(out.warnings).toEqual([]);
    expect(ids(out.text)).toEqual(['n2', 'n2_2']);
    expect(writeMindmap(doc([{ id: 'n1', outline: 'rect', lines: ['A'] }, { id: 'n2', outline: 'rect', lines: ['B'] }], [['n1', 'n2']])).text)
      .toBe('mindmap\n  [A]\n    [B]\n');
  });

  it('warns that a shaped node\'s id it cannot write as given was rewritten', () => {
    const out = writeMindmap(doc([{ id: 'café', outline: 'ellipse', lines: ['Café'] }]));
    expect(out.warnings).toEqual(['Mermaid mind map ids are letters, digits, "-" or "_"; others were rewritten.']);
  });
});

describe('writing a mind map\'s cloud', () => {
  it('writes a cloud in a cloud\'s brackets, not a bang\'s', () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'sky', outline: 'cloud', lines: ['Sky'] }], edges: [] } as never }] };
    const text = writeMindmap(doc).text;
    expect(text).toContain('  sky)Sky(\n');
    expect(parseMindmap(text).root).toMatchObject({ id: 'sky', shape: 'cloud' });
  });
});

describe('writing a mind map node whose id is a statement word', () => {
  it('renames a node whose id would open an accTitle or accDescr statement, so the tree reads back whole', () => {
    for (const id of ['accTitle', 'accDescr']) {
      const nodes = [{ id, outline: 'hexagon', lines: ['Root'] }, { id: 'leaf', lines: ['Leaf'] }];
      const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: { nodes, edges: [{ id: 'e', from: id, to: 'leaf' }] } as never }] };
      const back = page(writeMindmap(doc).text);
      expect(back.data.nodes.map((n) => n.lines ?? n.rows), id).toHaveLength(2);
      expect(back.data.edges, id).toHaveLength(1);
    }
  });
});

describe('no-break spaces at the ends of a mind map label', () => {
  it('are read, as entities anywhere and as themselves in brackets, where Mermaid takes the text as it stands', () => {
    expect(page('mindmap\n  r[&nbsp;Root&nbsp;]\n    #160;leaf#160;').data.nodes.map((n) => n.lines)).toEqual([['\u00a0Root\u00a0'], ['\u00a0leaf\u00a0']]);
    expect(page('mindmap\n  r[ \u00a0Root\u00a0 ]').data.nodes[0]!.lines).toEqual(['\u00a0Root\u00a0']);
  });

  it('are written so that they read back, in brackets and plain', () => {
    const first = page('mindmap\n  r[&nbsp;Root&nbsp;]\n    #160;leaf#160;');
    expect(page(writeMindmap({ pages: [first] }).text).data.nodes.map((n) => n.lines)).toEqual([['\u00a0Root\u00a0'], ['\u00a0leaf\u00a0']]);
  });
});
