import { describe, expect, it } from 'vitest';
import { readDot } from './read';
import { asGraph } from '../testing/asGraph';

const page = (text: string) => readDot(text).document.pages.map(asGraph)[0]!;
const ends = (text: string) => page(text).data.edges.map((e) => `${e.from}->${e.to}`);

describe('reading DOT edge ends', () => {
  it('joins every node of a reopened subgraph, from each of its openings', () => {
    expect(ends('digraph { subgraph s { a } subgraph s { b } -> c }').sort()).toEqual(['a->c', 'b->c']);
  });
});
