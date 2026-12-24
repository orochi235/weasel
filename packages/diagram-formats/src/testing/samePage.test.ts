import { describe, expect, it } from 'vitest';
import type { DataEdge } from '@weasel-js/diagram';
import type { GraphPage } from '../document';
import { sortedPage } from './samePage';

const page = (lanes: string[], clusters: string[]): GraphPage => ({
  kind: 'graph', id: 'p', width: 10, height: 10,
  data: {
    nodes: [], edges: [],
    containers: [{ id: 'pool', role: 'pool', lanes: lanes.map((id) => ({ id })) }],
    clusters: clusters.map((id) => ({ id, members: ['y', 'x'] })),
  },
});

describe('sortedPage', () => {
  it('keeps a pool\'s lane order, which is drawn order', () => {
    expect(sortedPage(page(['b', 'a'], []))).not.toEqual(sortedPage(page(['a', 'b'], [])));
  });

  it('keeps the order of a kanban column\'s cards, and of no other lane\'s members', () => {
    const lane = (members: string[], notation?: string): GraphPage => ({
      kind: 'graph', id: 'p', width: 10, height: 10, ...(notation !== undefined ? { notation } : {}),
      data: { nodes: [], edges: [], containers: [{ id: 'board', role: 'pool', lanes: [{ id: 'todo', members }] }] },
    });
    expect(sortedPage(lane(['b', 'a'], 'kanban'))).not.toEqual(sortedPage(lane(['a', 'b'], 'kanban')));
    expect(sortedPage(lane(['b', 'a']))).toEqual(sortedPage(lane(['a', 'b'])));
  });

  it('ignores the order clusters and their members were listed in', () => {
    expect(sortedPage(page([], ['g', 'f']))).toEqual(sortedPage(page([], ['f', 'g'])));
    expect(sortedPage(page([], ['g'])).data.clusters![0]!.members).toEqual(['x', 'y']);
  });

  it('orders ids that collation ties, and edges with no id, the same whatever order they were listed in', () => {
    const nodes = (ids: string[]): GraphPage => ({ kind: 'graph', id: 'p', width: 10, height: 10, data: {
      nodes: ids.map((id) => ({ id })), edges: ids.map((id) => ({ from: id, to: id })),
    } });
    expect(sortedPage(nodes(['a\u200b', 'a']))).toEqual(sortedPage(nodes(['a', 'a\u200b'])));
  });

  it('orders edges with no id the same whatever order their keys were set in', () => {
    const edges = (list: DataEdge[]): GraphPage => ({ kind: 'graph', id: 'p', width: 10, height: 10, data: { nodes: [], edges: list } });
    expect(sortedPage(edges([{ from: 'a', to: 'b', label: 'go' }, { label: 'stop', from: 'a', to: 'b' }])))
      .toEqual(sortedPage(edges([{ from: 'a', to: 'b', label: 'go' }, { from: 'a', to: 'b', label: 'stop' }])));
    expect(sortedPage(edges([{ label: 'stop', from: 'a', to: 'b' }, { from: 'a', to: 'b', label: 'go' }])))
      .toEqual(sortedPage(edges([{ from: 'a', to: 'b', label: 'go' }, { from: 'a', to: 'b', label: 'stop' }])));
  });
});
