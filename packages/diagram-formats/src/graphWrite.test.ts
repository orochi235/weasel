import { describe, expect, it } from 'vitest';
import type { DataContainer, DataNode } from '@weasel-js/diagram';
import type { DiagramDocument } from './document';
import { DOT_COVERAGE } from './dot/coverage';
import { graphOut, type Cluster } from './graphWrite';

const docOf = (nodes: DataNode[], containers: DataContainer[]): DiagramDocument =>
  ({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: { nodes, edges: [], containers } }] });
/** Each cluster as `id: [its nodes], [its clusters' trees]`, roots first. */
const tree = (clusters: readonly Cluster[]): unknown => clusters.map((c) => [c.id, c.nodes, tree(c.clusters)]);

describe('the cluster tree a graph writer writes', () => {
  it('holds a container whose id is empty at the top, and only its own members in it', () => {
    const out = graphOut(docOf([{ id: 'x' }, { id: 'task' }], [{ id: '', role: 'container', members: ['x'] }]), undefined, 'DOT', DOT_COVERAGE)!;
    expect(tree(out.clusters)).toEqual([['', ['x'], []]]);
    expect(out.nodes.map((n) => n.id)).toEqual(['task']);
  });
});
