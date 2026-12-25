import ELK from 'elkjs/lib/elk.bundled.js';
import { describe, expect, it } from 'vitest';
import { elkRootOptions } from './elkPlan';
import { graphOf, INSET, node } from './elkGraph.fixture';
import { toElk } from './toElk';

/** a cluster G at least 300 wide, holding a. */
const wide = () => graphOf([node('a', { cluster: 'G' })], [], [{ id: 'G', members: ['a'], inset: INSET, minWidth: 300 }]);

describe('toElk reading the root options', () => {
  it('reads a direction in any case, as ELK does', () => {
    const labeled = graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b', label: { width: 40, height: 16, offset: 30 } }]);
    const label = toElk(labeled, elkRootOptions({ elkOptions: { 'elk.direction': 'right' } })).root.edges![0]!.labels![0]!;
    expect(label.height).toBe(2 * (30 + 16));
    const cluster = toElk(wide(), elkRootOptions({ elkOptions: { 'elk.direction': 'down' } })).root.children![0]!;
    expect(cluster.layoutOptions!['elk.nodeSize.minimum']).toBe('(0, 300)');
  });
});

describe('toElk reading options by short id', () => {
  const labeled = () => graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b', label: { width: 40, height: 16, offset: 30 } }]);

  it('reads direction and hierarchy handling under their short ids', () => {
    const label = toElk(labeled(), { direction: 'RIGHT' }).root.edges![0]!.labels![0]!;
    expect(label.height).toBe(2 * (30 + 16));
    const cluster = toElk(wide(), { 'elk.algorithm': 'layered', direction: 'DOWN', hierarchyHandling: 'INCLUDE_CHILDREN' }).root.children![0]!;
    expect(cluster.layoutOptions!['elk.nodeSize.minimum']).toBe('(0, 300)');
  });

  it('reads no direction as layered\'s own, right', () => {
    const label = toElk(labeled(), { 'elk.algorithm': 'layered' }).root.edges![0]!.labels![0]!;
    expect(label.height).toBe(2 * (30 + 16));
  });

  it('hands clusters spacing and node placement given by short id', () => {
    const options = { 'spacing.edgeNode': '30', 'nodePlacement.bk.fixedAlignment': 'BALANCED', 'layered.spacing.edgeEdgeBetweenLayers': '20' };
    const cluster = toElk(wide(), elkRootOptions({ elkOptions: options })).root.children![0]!;
    expect(cluster.layoutOptions).toMatchObject(options);
  });
});

describe('toElk handing root options to clusters', () => {
  const pair = () => graphOf([node('a', { cluster: 'G' }), node('b', { cluster: 'G' })], [{ id: 'ab', from: 'a', to: 'b' }], [
    { id: 'G', members: ['a', 'b'], inset: INSET },
  ]);

  it('lays a cluster out by a non-layered algorithm and the diagram\'s direction', async () => {
    const { root, index } = toElk(pair(), elkRootOptions({ direction: 'down', elkOptions: { 'elk.algorithm': 'mrtree' } }));
    const laid = await new ELK().layout(root);
    const at = new Map(laid.children![0]!.children!.map((n) => [index.nodes.get(n.id)!.id, n]));
    expect(at.get('b')!.y!).toBeGreaterThan(at.get('a')!.y! + 40);
    expect(at.get('b')!.x).toBe(at.get('a')!.x);
  });

  it('routes and layers a cluster\'s members as the same graph is routed and layered at the top level', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    // Under LONGEST_PATH, b sinks to the last rank; under the default layering it stays beside c.
    const edges = [['a', 'b'], ['a', 'c'], ['c', 'd'], ['d', 'e']].map(([from, to]) => ({ id: from! + to!, from: from!, to: to! }));
    const wide = { bounds: { x: 0, y: 0, width: 300, height: 40 } };
    const nodes = (cluster: boolean) => ids.map((id) => node(id, { ...(id === 'a' ? wide : {}), ...(cluster ? { cluster: 'G' } : {}) }));
    const options = elkRootOptions({ elkOptions: { 'elk.edgeRouting': 'POLYLINE', 'elk.layered.layering.strategy': 'LONGEST_PATH' } });
    const elk = new ELK();
    const top = await elk.layout(toElk(graphOf(nodes(false), edges), options).root);
    const inCluster = await elk.layout(toElk(graphOf(nodes(true), edges, [{ id: 'G', members: ids, inset: INSET }]), options).root);
    const ranks = (children: readonly { y?: number }[]) => children.map((n) => children.filter((m) => m.y! < n.y!).length);
    expect(ranks(inCluster.children![0]!.children!)).toEqual(ranks(top.children!));
    const sloped = (laid: typeof top) => laid.edges!.some((e) => e.sections!.some((s) => {
      const pts = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint];
      return pts.slice(1).some((p, i) => p.x !== pts[i]!.x && p.y !== pts[i]!.y);
    }));
    expect(sloped(top)).toBe(true);
    expect(sloped(inCluster)).toBe(true);
  });

  it('keeps a cluster\'s own padding and size over the root\'s, under any id', () => {
    const options = { ...elkRootOptions(), padding: '[top=99,left=99,bottom=99,right=99]', 'org.eclipse.elk.nodeSize.constraints': 'NODE_LABELS' };
    const cluster = toElk(pair(), options).root.children![0]!;
    expect(cluster.layoutOptions!['padding']).toBeUndefined();
    expect(cluster.layoutOptions!['org.eclipse.elk.nodeSize.constraints']).toBeUndefined();
    expect(cluster.layoutOptions!['elk.padding']).toBe('[top=30,left=12,bottom=12,right=12]');
  });
});

describe('toElk laying clusters out separately', () => {
  it('lays a cluster\'s members out in the diagram\'s direction', async () => {
    const graph = graphOf([node('a', { cluster: 'G' }), node('b', { cluster: 'G' })], [{ id: 'ab', from: 'a', to: 'b' }], [
      { id: 'G', members: ['a', 'b'], inset: INSET },
    ]);
    const options = elkRootOptions({ direction: 'down', elkOptions: { 'elk.hierarchyHandling': 'SEPARATE_CHILDREN' } });
    const laid = await new ELK().layout(toElk(graph, options).root);
    const [a, b] = laid.children![0]!.children!;
    expect(a!.x).toBe(b!.x);
    expect(b!.y).toBeGreaterThan(a!.y!);
  });
});

describe('toElk ordered clusters', () => {
  it('keeps a reordering cluster\'s members in the order it gives', async () => {
    const graph = graphOf([node('a', { cluster: 'G' }), node('b', { cluster: 'G' }), node('c'), node('d')], [
      { id: 'ca', from: 'c', to: 'a' },
      { id: 'db', from: 'd', to: 'b' },
    ], [{ id: 'G', members: ['a', 'b'], inset: INSET, ordered: ['b', 'a'] }]);
    const { root, index } = toElk(graph, elkRootOptions());
    const laid = await new ELK().layout(root);
    const x = new Map(laid.children![0]!.children!.map((n) => [index.nodes.get(n.id)!.id, n.x!]));
    expect(x.get('b')!).toBeLessThan(x.get('a')!);
  });

  it('keeps the order with every level laid out at once or each on its own, nested or not', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    for (const hierarchy of ['INCLUDE_CHILDREN', 'SEPARATE_CHILDREN']) for (const nested of [false, true]) {
      const options = elkRootOptions({ elkOptions: { 'elk.hierarchyHandling': hierarchy } });
      const label = `${hierarchy}, ${nested ? 'nested' : 'top level'}`;
      const inner = { id: 'G', members: ids, inset: INSET, ordered: ['b', 'a', 'c', 'd'], ...(nested ? { parent: 'H' } : {}) };
      const clusters = nested ? [{ id: 'H', members: ids, inset: INSET }, inner] : [inner];
      // Left to itself, ELK lays c out after d in this graph.
      const edges = [['c', 'a'], ['d', 'a'], ['e', 'b']].map(([from, to]) => ({ id: from! + to!, from: from!, to: to! }));
      const { root, index } = toElk(graphOf(ids.map((id) => node(id, { cluster: 'G' })), edges, clusters), options);
      let box = (await new ELK().layout(root)).children![0]!;
      if (nested) box = box.children![0]!;
      const x = new Map(box.children!.map((n) => [index.nodes.get(n.id)!.id, n.x!]));
      expect(x.get('b')!, label).toBeLessThan(x.get('a')!);
      expect(x.get('c')!, label).toBeLessThan(x.get('d')!);
    }
  });

  it('keeps the order under the default options where it makes two wires cross', async () => {
    const ids = ['a', 'b', 'c', 'd'];
    const edges = [{ id: 'ad', from: 'a', to: 'd' }, { id: 'bc', from: 'b', to: 'c' }];
    const { root, index } = toElk(graphOf(ids.map((id) => node(id, { cluster: 'G' })), edges, [{ id: 'G', members: ids, inset: INSET, ordered: ids }]), elkRootOptions());
    const laid = await new ELK().layout(root);
    const x = new Map(laid.children![0]!.children!.map((n) => [index.nodes.get(n.id)!.id, n.x!]));
    expect(x.get('a')!).toBeLessThan(x.get('b')!);
    expect(x.get('c')!).toBeLessThan(x.get('d')!);
  });
});

describe('toElk cluster minimums', () => {
  for (const algorithm of ['layered', 'org.eclipse.elk.layered', 'mrtree', 'rectpacking']) {
    it(`holds a cluster to its minWidth across x under ${algorithm}`, async () => {
      const { root } = toElk(wide(), elkRootOptions({ elkOptions: { 'elk.algorithm': algorithm } }));
      const laid = await new ELK().layout(root);
      expect(laid.children![0]!.width).toBeGreaterThanOrEqual(300);
    });
  }
});

describe('toElk cluster spacing', () => {
  it('spaces nodes inside a cluster by the gaps asked for', async () => {
    const graph = graphOf(
      [node('a', { cluster: 'G' }), node('b', { cluster: 'G' }), node('c', { cluster: 'G' })],
      [{ id: 'ab', from: 'a', to: 'b' }, { id: 'ac', from: 'a', to: 'c' }],
      [{ id: 'G', members: ['a', 'b', 'c'], inset: INSET }],
    );
    const laid = await new ELK().layout(toElk(graph, elkRootOptions({ nodeGap: 80, rankGap: 150 })).root);
    const [a, b, c] = laid.children![0]!.children!;
    expect(b!.y! - (a!.y! + 40)).toBeGreaterThanOrEqual(150);
    expect(Math.abs(c!.x! - b!.x!) - 80).toBeGreaterThanOrEqual(80);
  });
});

describe('toElk authored edges', () => {
  it('keeps no room for an authored edge\'s label', async () => {
    const chain = (label?: { width: number; height: number }) =>
      graphOf([node('a'), node('b'), node('c')], [
        { id: 'ab', from: 'a', to: 'b' },
        { id: 'bc', from: 'b', to: 'c' },
        { id: 'ac', from: 'a', to: 'c', authored: true, ...(label !== undefined ? { label } : {}) },
      ]);
    const labeled = toElk(chain({ width: 120, height: 40 }), elkRootOptions());
    expect(labeled.root.edges!.find((e) => labeled.index.edges.get(e.id)?.id === 'ac')!.labels).toBeUndefined();
    const elk = new ELK();
    const [withLabel, without] = await Promise.all([elk.layout(labeled.root), elk.layout(toElk(chain(), elkRootOptions()).root)]);
    expect(withLabel.children!.map((n) => [n.x, n.y])).toEqual(without.children!.map((n) => [n.x, n.y]));
  });
});
