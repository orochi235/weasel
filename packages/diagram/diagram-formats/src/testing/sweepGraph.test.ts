import { expect, it } from 'vitest';
import type { GraphPage } from '../document';
import { JSON_COVERAGE } from '../jsonFields';
import { samplePage } from './graphSamples';
import { sweepGraph } from './sweepGraph';

it('writes every page of a sweep from the fitted page, with its surroundings put around it once', () => {
  const { kind: _kind, ...plain } = samplePage();
  const written: GraphPage[] = [];
  sweepGraph(JSON_COVERAGE, (doc) => {
    written.push(doc.pages[0] as GraphPage);
    return { text: JSON.stringify(doc), warnings: [] };
  }, {
    page: { base: { ...plain, data: { ...plain.data, clusters: [{ id: 'held', members: [] }] } } },
    around: (data) => ({ ...data, nodes: [...data.nodes, { id: 'around' }] }),
  });
  expect(written.filter((p) => p.data.nodes.filter((n) => n.id === 'around').length !== 1)).toEqual([]);
  const held = (p: GraphPage) => p.data.clusters?.some((c) => c.id === 'held') === true;
  expect(held(written[0]!)).toBe(true);
  expect(written.filter((p) => p.data.containers !== undefined && !held(p))).toEqual([]);
});
