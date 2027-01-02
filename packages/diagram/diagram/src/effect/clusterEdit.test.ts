import { describe, expect, it } from 'vitest';
import { removeStages } from './edit';
import { clusterContents, clusterParents, clusterStages, moveCluster, moveToCluster, nextClusterId, removeClusters, renameCluster, setClusterBox, dissolveCluster } from './clusterEdit';
import type { EffectDoc, EffectStage } from './types';

const stage = (id: string): EffectStage => ({ id, title: id, inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] });
const wire = (id: string, from: string, to: string) => ({ id, from: { stage: from, port: 'out' }, to: { stage: to, port: 'in' } });

const DOC: EffectDoc = {
  pipeline: {
    stages: ['a', 'b', 'c', 'd'].map(stage),
    wires: [wire('w1', 'a', 'b'), wire('w2', 'b', 'c'), wire('w3', 'c', 'd')],
    clusters: [{ id: 'outer', label: 'Outer', members: ['a', 'inner'] }, { id: 'inner', members: ['b', 'c'] }],
  },
  places: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, c: { x: 200, y: 0 }, d: { x: 300, y: 0 } },
};

const clusters = (d: EffectDoc) => d.pipeline.clusters ?? [];
const cluster = (d: EffectDoc, id: string) => clusters(d).find((g) => g.id === id);

describe('clusterStages', () => {
  it('clusters a cluster named beside its own member, the member staying inside it', () => {
    const doc: EffectDoc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [{ id: 'G', members: ['a'] }] } };
    const next = clusterStages(doc, ['G', 'a']);
    const id = nextClusterId(doc.pipeline);
    expect(cluster(next, 'G')!.members).toEqual(['a']);
    expect(cluster(next, id)!.members).toEqual(['G']);
  });

  it('nests a new cluster inside the cluster all its stages share, where the first one was', () => {
    const next = clusterStages(DOC, ['b', 'c'], 'Pair');
    const id = nextClusterId(DOC.pipeline);
    expect(cluster(next, id)).toEqual({ id, label: 'Pair', members: ['b', 'c'] });
    expect(cluster(next, 'inner')!.members).toEqual([id]);
  });

  it('puts a cluster of stages from different clusters at the top level, taking them out of their clusters', () => {
    const next = clusterStages(DOC, ['a', 'd']);
    const id = nextClusterId(DOC.pipeline);
    expect(cluster(next, id)).toEqual({ id, members: ['a', 'd'] });
    expect(cluster(next, 'outer')!.members).toEqual(['inner']);
  });

  it('keeps a boxed cluster it empties, as a move out of it does', () => {
    const doc: EffectDoc = {
      ...DOC,
      pipeline: { ...DOC.pipeline, clusters: [{ id: 'P', members: ['a'] }] },
      clusterBoxes: { P: { x: 0, y: 0, width: 50, height: 50 } },
    };
    const next = clusterStages(doc, ['a', 'b']);
    expect(cluster(next, 'P')!.members).toEqual([]);
    expect(next.clusterBoxes?.P).toEqual(doc.clusterBoxes!.P);
  });

  it('mints an id no stage or cluster has', () => {
    const taken: EffectDoc = { ...DOC, pipeline: { ...DOC.pipeline, stages: [...DOC.pipeline.stages, stage('cluster')] } };
    expect(nextClusterId(taken.pipeline)).toBe('cluster-2');
  });

  it('makes nothing of no stages', () => {
    expect(clusterStages(DOC, [])).toBe(DOC);
  });

  it('leaves out ids that name no stage or cluster, and makes nothing of only those', () => {
    expect(clusterStages(DOC, ['nope'])).toBe(DOC);
    expect(clusterStages(DOC, ['nope', 'c']).pipeline.clusters!.at(-1)!.members).toEqual(['c']);
  });
});

describe('dissolveCluster', () => {
  it('hands the members to its parent cluster, in its place, and drops its box', () => {
    const boxed = setClusterBox(DOC, 'inner', { x: 90, y: -10, width: 220, height: 80 });
    const next = dissolveCluster(boxed, 'inner');
    expect(cluster(next, 'inner')).toBeUndefined();
    expect(cluster(next, 'outer')!.members).toEqual(['a', 'b', 'c']);
    expect(next.clusterBoxes).toBeUndefined();
  });

  it('leaves the members of a top-level cluster at the top level', () => {
    const next = dissolveCluster(DOC, 'outer');
    expect(clusters(next).map((g) => g.id)).toEqual(['inner']);
  });
});

describe('renameCluster', () => {
  it('sets the label, and an empty one removes it', () => {
    expect(cluster(renameCluster(DOC, 'inner', 'Middle'), 'inner')!.label).toBe('Middle');
    expect(cluster(renameCluster(DOC, 'outer', ''), 'outer')).toEqual({ id: 'outer', members: ['a', 'inner'] });
  });
});

describe('moveToCluster', () => {
  it('moves a cluster named beside its own member, still holding it', () => {
    const doc: EffectDoc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [{ id: 'G', members: ['a'] }, { id: 'H', members: ['b'] }] } };
    for (const to of ['H', null]) {
      const next = moveToCluster(doc, ['G', 'a'], to);
      expect(cluster(next, 'G')!.members).toEqual(['a']);
      if (to !== null) expect(cluster(next, 'H')!.members).toEqual(['b', 'G']);
    }
  });

  it('moves stages into a cluster, out of the one they were in', () => {
    const next = moveToCluster(DOC, ['d'], 'inner');
    expect(cluster(next, 'inner')!.members).toEqual(['b', 'c', 'd']);
    const out = moveToCluster(next, ['b'], null);
    expect(cluster(out, 'inner')!.members).toEqual(['c', 'd']);
  });

  it('prunes a cluster left empty unless it has a box of its own', () => {
    const emptied = moveToCluster(DOC, ['b', 'c'], null);
    expect(cluster(emptied, 'inner')).toBeUndefined();
    expect(cluster(emptied, 'outer')!.members).toEqual(['a']);
    const boxed = setClusterBox(DOC, 'inner', { x: 0, y: 0, width: 10, height: 10 });
    expect(cluster(moveToCluster(boxed, ['b', 'c'], null), 'inner')!.members).toEqual([]);
  });

  it('refuses to put a cluster inside itself or an unknown cluster', () => {
    expect(moveToCluster(DOC, ['outer'], 'inner')).toBe(DOC);
    expect(moveToCluster(DOC, ['d'], 'nope')).toBe(DOC);
  });
});

describe('moveCluster', () => {
  it('moves member places, nested boxes, and the routes of wires inside, by one offset', () => {
    const doc: EffectDoc = {
      ...setClusterBox(DOC, 'inner', { x: 90, y: -10, width: 220, height: 80 }),
      routes: { w2: [{ x: 150, y: 40 }], w3: [{ x: 250, y: 40 }] },
    };
    const next = moveCluster(doc, 'outer', { x: 10, y: 20 });
    expect(next.places).toEqual({ a: { x: 10, y: 20 }, b: { x: 110, y: 20 }, c: { x: 210, y: 20 }, d: { x: 300, y: 0 } });
    expect(next.clusterBoxes).toEqual({ inner: { x: 100, y: 10, width: 220, height: 80 } });
    expect(next.routes).toEqual({ w2: [{ x: 160, y: 60 }], w3: [{ x: 250, y: 40 }] });
  });

  it('moves the near point of a label on a wire inside, and no other label', () => {
    const doc: EffectDoc = {
      ...DOC,
      labels: { w2: { at: { near: { x: 150, y: 40 } }, offset: 4 }, w3: { at: { near: { x: 250, y: 40 } } }, w1: { at: 'mid' } },
    };
    expect(moveCluster(doc, 'outer', { x: 10, y: 20 }).labels).toEqual({
      w2: { at: { near: { x: 160, y: 60 } }, offset: 4 }, w3: { at: { near: { x: 250, y: 40 } } }, w1: { at: 'mid' },
    });
  });

  it('moves the point a dragged label on a wire inside resets to', () => {
    const label = { at: 0.25, offset: 4, dodge: false as const, draggedFrom: { at: { near: { x: 150, y: 40 } } } };
    const next = moveCluster({ ...DOC, labels: { w2: label, w3: label } }, 'outer', { x: 10, y: 20 });
    expect(next.labels).toEqual({ w2: { ...label, draggedFrom: { at: { near: { x: 160, y: 60 } } } }, w3: label });
  });
});

describe('removeStages', () => {
  it('drops the box of a cluster it leaves empty', () => {
    const boxed = setClusterBox(DOC, 'inner', { x: 0, y: 0, width: 10, height: 10 });
    const next = removeStages(boxed, ['b', 'c']);
    expect(cluster(next, 'inner')).toBeUndefined();
    expect(next.clusterBoxes).toBeUndefined();
  });
});

describe('cluster membership', () => {
  it('counts a stage named by two clusters only in the first, where it is drawn', () => {
    const doc: EffectDoc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [{ id: 'A', members: ['a', 'b'] }, { id: 'B', members: ['b', 'c'] }] } };
    expect([...clusterContents(doc, 'B').stages]).toEqual(['c']);
  });

  it('gives a cluster no parent where its claim would close a loop', () => {
    const parents = clusterParents({ ...DOC.pipeline, clusters: [{ id: 'A', members: ['B', 'a'] }, { id: 'B', members: ['A', 'b'] }] });
    expect(parents.get('B')).toBe('A');
    expect(parents.has('A')).toBe(false);
  });
});

it('leaves room for a new cluster title', () => {
  expect(nextClusterId({ ...DOC.pipeline, stages: [stage('cluster/title')] })).toBe('cluster-2');
});

it('groups drawn siblings without reviving an ignored claim', () => {
  const doc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [
    { id: 'G', members: ['a', 'b'] }, { id: 'H', members: ['a'] },
  ] } };
  expect([...clusterContents(clusterStages(doc, ['a', 'b']), 'cluster').stages]).toEqual(['a', 'b']);
});

it('dissolves a root without reviving an ignored back-reference', () => {
  const doc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [
    { id: 'A', members: ['B', 'a'] }, { id: 'B', members: ['A', 'b'] },
  ] } };
  expect(clusters(dissolveCluster(doc, 'A'))).toEqual([{ id: 'B', members: ['b'] }]);
});

it('moves only members still present in the pipeline', () => {
  expect(cluster(moveToCluster(DOC, ['d', 'missing'], 'inner'), 'inner')?.members).toEqual(['b', 'c', 'd']);
});

it('keeps sibling order when a member is moved to its current parent', () => {
  expect(moveToCluster(DOC, ['b'], 'inner')).toBe(DOC);
});

it('counts only drawn stages as descendants', () => {
  const doc = { ...DOC, pipeline: { ...DOC.pipeline, clusters: [{ id: 'G', members: ['a', 'missing'] }] } };
  expect([...clusterContents(doc, 'G').stages]).toEqual(['a']);
});

describe('deleting where two clusters name one member', () => {
  const claimed = (...given: { id: string; members: string[] }[]): EffectDoc => ({ ...DOC, pipeline: { ...DOC.pipeline, clusters: given } });

  it('leaves a removed cluster\'s stage where it was drawn, not in the cluster whose claim was ignored', () => {
    const doc = claimed({ id: 'A', members: ['a'] }, { id: 'B', members: ['a', 'b'] });
    expect(clusters(removeClusters(doc, ['A']))).toEqual([{ id: 'B', members: ['b'] }]);
  });

  it('keeps a cluster that was drawn empty, whichever helper runs', () => {
    const doc = {
      ...claimed({ id: 'first', members: ['inner', 'a'] }, { id: 'second', members: ['inner'] }, { id: 'inner', members: ['b'] }),
      clusterBoxes: { second: { x: 0, y: 0, width: 50, height: 50 } },
    };
    const left = [{ id: 'first', members: ['a'] }, { id: 'second', members: [] }];
    for (const next of [removeClusters(doc, ['inner']), removeStages(doc, ['b'])]) {
      expect(clusters(next)).toEqual(left);
      expect(next.clusterBoxes).toEqual(doc.clusterBoxes);
    }
  });
});
