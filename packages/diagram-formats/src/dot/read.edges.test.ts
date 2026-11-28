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
