import { describe, expect, it } from 'vitest';
import { clusterLabelIdOf, clusterRowIdOf } from './dataClusters';
import type { ClusterRow } from './dataTypes';
import { diagramScene, type DiagramData } from './fromData';

const data = (rows?: readonly ClusterRow[]): DiagramData => ({
  nodes: [{ id: 'a', lines: ['a'] }],
  edges: [],
  clusters: [{ id: 'g', members: ['a'], label: 'group', ...(rows ? { rows } : {}) }],
});

describe('diagramScene cluster rows', () => {
  it('draws each row under the label, in order, and makes room for them above the members', () => {
    const plain = diagramScene(data());
    const specs = diagramScene(data([{ kind: 'field', label: 'rate', value: '2×' }, { kind: 'label', text: 'owner' }]));
    const at = (s: typeof specs, id: string) => s.find((x) => x.id === id)!;
    const title = at(specs, clusterLabelIdOf('g'));
    const rate = at(specs, clusterRowIdOf('g', 0));
    const owner = at(specs, clusterRowIdOf('g', 1));
    expect((rate.data as { text: string }).text).toBe('rate: 2×');
    expect((owner.data as { text: string }).text).toBe('owner');
    expect(rate.pose.y).toBeGreaterThanOrEqual(title.pose.y + title.pose.height);
    expect(owner.pose.y).toBeGreaterThanOrEqual(rate.pose.y + rate.pose.height);
    expect(owner.pose.x).toBe(title.pose.x);

    const box = at(specs, 'g').pose;
    const node = at(specs, 'a').pose;
    expect(node.y).toBeGreaterThan(owner.pose.y + owner.pose.height);
    expect(box.height).toBeGreaterThan(at(plain, 'g').pose.height);
  });

  it('widens the box to its widest row', () => {
    const wide = 'a row much wider than the member and the label put together';
    const specs = diagramScene(data([{ kind: 'label', text: wide }]));
    const row = specs.find((x) => x.id === clusterRowIdOf('g', 0))!;
    const box = specs.find((x) => x.id === 'g')!;
    expect(box.pose.width).toBeGreaterThanOrEqual(row.pose.width);
  });
});
