import { describe, expect, it } from 'vitest';
import { readDot } from './read';
import { asGraph } from '../testing/asGraph';

const page = (text: string) => readDot(text).document.pages.map(asGraph)[0]!;
const ends = (text: string) => page(text).data.edges.map((e) => `${e.from}->${e.to}`);

describe('reading DOT edge ends', () => {
  it('joins every node of a reopened subgraph, from each of its openings', () => {
    expect(ends('digraph { subgraph s { a } subgraph s { b } -> c }').sort()).toEqual(['a->c', 'b->c']);
  });

  it('keeps the compass point of an end that names a record port too, dropping only the port', () => {
    const { document, warnings } = readDot('digraph { a:p:n -> b [headport="q:s"] }');
    expect(asGraph(document.pages[0]!).data.edges[0]).toMatchObject({ fromPort: 'n', toPort: 's' });
    expect(warnings).toEqual(['DOT ports a diagram does not have were dropped: a:p, b:q.']);
  });

  it('reads the center compass point as no port, without a warning', () => {
    const { document, warnings } = readDot('digraph { a:c -> b:p:c }');
    expect(asGraph(document.pages[0]!).data.edges[0]!.fromPort).toBeUndefined();
    expect(warnings).toEqual(['DOT ports a diagram does not have were dropped: b:p.']);
  });

  it('keeps the lines of a multi-line edge or cluster label', () => {
    const p = page('digraph { subgraph cluster_k { label="top\\nbottom"; a } a -> b [label="yes\\nretry", taillabel="1\\n2"] }');
    expect(p.data.edges[0]).toMatchObject({ label: 'yes\nretry', endLabels: { from: '1\n2' } });
    expect(p.data.containers![0]!.label).toBe('top\nbottom');
  });
});

describe('reading DOT styles and arrowheads', () => {
  it('warns for style words a diagram does not draw', () => {
    const { warnings } = readDot(
      'digraph { a [style="bold,filled,solid"]; a -> b [style="bold,tapered"]; subgraph cluster_x { style=striped; c } }',
    );
    expect(warnings).toEqual(['DOT styles a diagram does not draw were dropped: bold, tapered, striped.']);
  });

  it('warns for inverted arrowheads, which are drawn pointing forward', () => {
    const { warnings } = readDot('digraph { a -> b [arrowhead=inv]; b -> c [arrowhead=oinv, dir=both, arrowtail=invempty] }');
    expect(warnings).toEqual(['DOT arrowheads drawn pointing the other way: inv, oinv, invempty.']);
  });
});

describe('reading DOT positions', () => {
  it('places the page around visible nodes only', () => {
    const p = page('graph { a [pos="0,0", width=1, height=1]; b [pos="2,0", width=1, height=1]; z [pos="-10,0", style=invis] }');
    expect(p.data.nodes.map((n) => n.at)).toEqual([{ x: 0, y: 0 }, { x: 144, y: 0 }]);
    expect(p.width).toBe(216);
  });

  it('keeps positions when only an invisible node has none', () => {
    const { document, warnings } = readDot('graph { a [pos="0,0"]; z [style=invis] }');
    expect(asGraph(document.pages[0]!).data.nodes[0]!.at).toEqual({ x: 0, y: 0 });
    expect(warnings).toEqual(['DOT invisible nodes and edges were left out: z.']);
  });

  it('reads a dir Graphviz does not know as the graph\'s default direction, with a warning', () => {
    const { document, warnings } = readDot('digraph { a -> b [dir=Forward] }');
    expect(asGraph(document.pages[0]!).data.edges[0]!.colors?.markerEnd).toBeUndefined();
    expect(warnings).toContain('DOT dir values Graphviz does not know were read as the default: Forward.');
    expect(page('graph { a -- b [dir=sideways] }').data.edges[0]!.colors).toEqual({ markerEnd: null });
  });
});
