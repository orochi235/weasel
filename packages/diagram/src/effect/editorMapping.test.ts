import { describe, expect, it } from 'vitest';
import { RIGID_POSE_COMPOSITION, worldPosesOf } from '@weasel-js/core';
import { diagramScene, edgeIdOf } from '../fromData';
import { ensureWireIds } from './edit';
import { editorScene, type EditorLookOptions } from './editorMapping';
import { SKIP } from './skipFixture';
import type { RackOptions } from './rack';
import type { EffectDoc } from './types';

const doc: EffectDoc = {
  pipeline: {
    stages: [
      { id: 'src', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] },
      { id: 'blur', title: 'Blur', inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] },
      {
        id: 'pick', title: 'Pick', kind: 'decision',
        inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }],
      },
    ],
    wires: [
      { id: 'w7', from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } },
      { from: { stage: 'blur', port: 'out' }, to: { stage: 'pick', port: 'in' } },
    ],
    clusters: [{ id: 'g', members: ['blur'] }],
  },
  places: { blur: { x: 40, y: 60 } },
};

describe('editorScene', () => {
  it('pins a placed stage at its place and leaves an unplaced one to layout', () => {
    const { data } = editorScene(doc);
    const node = (id: string) => data.nodes.find((n) => n.id === id)!;
    expect(node('blur').pinned).toBe(true);
    expect(node('blur').at).toEqual({ x: 40, y: 60 });
    expect(node('src').pinned).toBeUndefined();
    expect(node('src').at).toBeUndefined();
  });

  it('leaves a pinned stage where it was placed after layout', () => {
    const { data, scene } = editorScene(doc);
    const blur = worldPosesOf(diagramScene(data, scene), RIGID_POSE_COMPOSITION).get('blur')!;
    expect([blur.x, blur.y]).toEqual([40, 60]);
  });

  it('draws a wire named for a stage under an edge id of its own, mapped to the id ensureWireIds mints', () => {
    const named: EffectDoc = { ...doc, pipeline: { ...doc.pipeline, wires: [{ ...doc.pipeline.wires[0]!, id: 'pick' }] } };
    const built = editorScene(named);
    expect(() => diagramScene(built.data)).not.toThrow();
    const edge = built.data.edges.map(edgeIdOf).find((id) => id !== 'pick')!;
    expect(built.wireOf(edge)).toBe(ensureWireIds(named).pipeline.wires[0]!.id);
  });

  it('maps every drawn edge back to its wire, minting ids as ensureWireIds does', () => {
    const { data, wireOf } = editorScene(doc);
    const ids = ensureWireIds(doc).pipeline.wires.map((w) => w.id);
    expect(data.edges.map((e) => wireOf(edgeIdOf(e)))).toEqual(ids);
    expect(wireOf('w7')).toBe('w7');
    expect(wireOf('nope')).toBeUndefined();
  });

  it('draws a wire through its route, found by the id ensureWireIds gives it', () => {
    const ids = ensureWireIds(doc).pipeline.wires.map((w) => w.id!);
    const { data } = editorScene({ ...doc, routes: { [ids[1]!]: [{ x: 300, y: 10 }] } });
    expect(data.edges[0]!.waypoints).toBeUndefined();
    expect(data.edges[1]!.waypoints).toEqual([{ x: 300, y: 10 }]);
  });

  it('maps two wires with the same ends to their own edges', () => {
    const same = { from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } };
    const twice: EffectDoc = { ...doc, pipeline: { ...doc.pipeline, wires: [{ id: 'w1', ...same }, { id: 'w2', ...same }] } };
    for (const look of ['nodeGraph', 'rack'] as const) {
      const { data, wireOf } = editorScene(twice, look);
      expect(data.edges.map((e) => wireOf(edgeIdOf(e)))).toEqual(['w1', 'w2']);
    }
  });

  it('maps a stage node to its stage and nothing else', () => {
    const { stageOf } = editorScene(doc);
    expect(stageOf('blur')).toBe('blur');
    expect(stageOf('g')).toBeUndefined();
  });

  it('draws rack with no stage pinned, a place being node-graph’s own', () => {
    const drawn = editorScene(doc, 'rack');
    expect(drawn.scene.layout).toBe('chain');
    expect(drawn.data.nodes.every((n) => n.pinned === undefined)).toBe(true);
    expect(drawn.order?.items.map((i) => i.id)).toEqual(['src', 'blur', 'pick']);
  });

  it('maps each wire rack draws back to its wire by its ends', () => {
    const { data, wireOf } = editorScene(doc, 'rack');
    expect(data.edges.map((e) => wireOf(edgeIdOf(e)))).toEqual(ensureWireIds(doc).pipeline.wires.map((w) => w.id));
  });

  it('maps a wire rack starts at a tap back to its wire', () => {
    const tapped: EffectDoc = {
      pipeline: {
        stages: [
          { id: 'src', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] },
          { id: 'blur', title: 'Blur', inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] },
          { id: 'mix', title: 'Mix', inputs: [{ id: 'a', type: 'image' }, { id: 'b', type: 'image' }], outputs: [] },
        ],
        wires: [
          { id: 'line', from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } },
          { id: 'main', from: { stage: 'blur', port: 'out' }, to: { stage: 'mix', port: 'a' } },
          { id: 'side', from: { stage: 'src', port: 'out' }, to: { stage: 'mix', port: 'b' } },
        ],
      },
      places: {},
    };
    const { data, wireOf } = editorScene(tapped, 'rack');
    const side = data.edges.find((e) => e.toPort === 'b')!;
    expect(side.fromPort).toBe('~tap:out');
    expect(wireOf(edgeIdOf(side))).toBe('side');
  });

  it('hands lanes the doc’s lane order over the options’ own', () => {
    const typed: EffectDoc = {
      ...doc,
      pipeline: { ...doc.pipeline, stages: [...doc.pipeline.stages, { id: 'n', title: 'N', outputs: [{ id: 'v', type: 'number' }] }] },
    };
    const lanesOf = (d: EffectDoc, lanes?: readonly string[]) =>
      editorScene(d, 'lanes', lanes === undefined ? undefined : { lanes }).laneOrder?.items.map((i) => i.id);
    expect(lanesOf(typed)).toEqual(['~lane:image', '~lane:number']);
    expect(lanesOf(typed, ['number'])).toEqual(['~lane:number', '~lane:image']);
    expect(lanesOf({ ...typed, laneOrder: ['image', 'number'] }, ['number'])).toEqual(['~lane:image', '~lane:number']);
  });

  it('gives a decision the ports of its stage, by the same ids', () => {
    const { data } = editorScene(doc);
    const pick = data.nodes.find((n) => n.id === 'pick')!;
    expect(pick.ports!.map((p) => p.id).sort()).toEqual(['in', 'no', 'yes']);
  });

  it('draws each cluster as a container under nodeGraph, boxed where the doc gives a box and fitted elsewhere', () => {
    const nested: EffectDoc = {
      ...doc,
      pipeline: { ...doc.pipeline, clusters: [{ id: 'g', label: 'G', members: ['blur', 'h'] }, { id: 'h', members: ['pick'] }] },
      clusterBoxes: { g: { x: 0, y: 0, width: 400, height: 300 } },
    };
    const { data, clusterOf } = editorScene(nested);
    expect(data.clusters ?? []).toEqual([]);
    expect(data.containers).toEqual([
      { id: 'g', role: 'container', label: 'G', members: ['blur', 'h'], box: { x: 0, y: 0, width: 400, height: 300 }, pinned: true },
      { id: 'h', role: 'container', label: '', members: ['pick'] },
    ]);
    expect(clusterOf('g')).toBe('g');
    expect(clusterOf('blur')).toBeUndefined();
  });

  it('draws clusters as clusters under rack and lanes, and still maps them back', () => {
    for (const look of ['rack', 'lanes'] as const) {
      const { data, clusterOf } = editorScene(doc, look);
      expect(data.containers ?? []).toEqual([]);
      expect(data.clusters?.map((g) => g.id)).toEqual(['g']);
      expect(clusterOf('g')).toBe('g');
    }
  });

  it('carries the doc’s pages under nodeGraph only', () => {
    const pages = [{ id: 'p1', width: 400, height: 300 }];
    const paged = { ...doc, pages };
    expect(editorScene(paged).data.pages).toEqual(pages);
    expect(editorScene(paged, 'rack').data.pages).toBeUndefined();
    expect(editorScene(paged, 'lanes').data.pages).toBeUndefined();
  });
});

it.each(['~lane:image', 'edge:blur.out->pick.in'])('draws wire %s with a generated id that maps back to it', (id) => {
  const named = { ...doc, pipeline: { ...doc.pipeline, wires: [{ ...doc.pipeline.wires[0]!, id }, doc.pipeline.wires[1]!] } };
  const built = editorScene(named);
  expect(() => diagramScene(built.data, built.scene)).not.toThrow();
  const edge = built.data.edges.find((e) => e.from === 'src')!;
  expect(edge.id).toBe('~wire:0');
  expect(built.wireOf(edgeIdOf(edge))).toBe(id);
});

it('maps a direct wire under rack to itself, and the through edge of a collapsed decision with the same ends to no wire', () => {
  const st = (id: string, extra: object = {}) => ({ id, title: id, inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'out', type: 'image' }], ...extra });
  const wire = (a: [string, string], b: [string, string]) => ({ from: { stage: a[0], port: a[1] }, to: { stage: b[0], port: b[1] } });
  const rackDoc: EffectDoc = {
    pipeline: {
      stages: [
        st('src', { inputs: [] }),
        { id: 'q', title: 'q', kind: 'decision', inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }] },
        st('mix', { inputs: [{ id: 'in', type: 'image', many: true }] }), st('blur'), st('out', { outputs: [] }),
      ],
      wires: [
        wire(['src', 'out'], ['q', 'in']), wire(['q', 'yes'], ['mix', 'in']), wire(['q', 'no'], ['out', 'in']),
        wire(['mix', 'out'], ['blur', 'in']), wire(['blur', 'out'], ['out', 'in']), wire(['src', 'out'], ['mix', 'in']),
      ],
    },
    places: {},
  };
  const built = editorScene(rackDoc, 'rack');
  const joining = built.data.edges.filter((e) => e.from === 'src' && e.to === 'mix');
  expect(joining).toHaveLength(2);
  expect(joining.map((e) => built.wireOf(edgeIdOf(e)))).toEqual([ensureWireIds(rackDoc).pipeline.wires[5]!.id, undefined]);
});

it('takes no rack options that may name a chain, which could disagree with the wiring', () => {
  const chained: RackOptions = { direction: 'down', chain: ['src'] };
  // @ts-expect-error a RackOptions may hold a chain.
  const refused: EditorLookOptions['rack'] = chained;
  const { chain, ...rest } = chained;
  const taken: EditorLookOptions['rack'] = rest;
  expect([refused.direction, taken.direction, chain]).toEqual(['down', 'down', ['src']]);
});

it('maps only the original parts a rack draws when a decision collapses', () => {
  const grouped: EffectDoc = {
    places: {},
    pipeline: { ...SKIP, clusters: [{ id: 'hidden', members: ['q'] }, { id: 'shown', members: ['blur'] }] },
  };
  const collapsed = editorScene(grouped, 'rack');
  const open = editorScene(grouped, 'rack', { collapseSkips: false });
  expect(collapsed.stageOf('q')).toBeUndefined();
  expect(collapsed.clusterOf('hidden')).toBeUndefined();
  expect(collapsed.clusterOf('shown')).toBe('shown');
  expect(collapsed.wireOf('~wire:0')).toBeUndefined();
  expect(open.stageOf('q')).toBe('q');
  expect(open.clusterOf('hidden')).toBe('hidden');
  expect(open.wireOf('~wire:0')).toBeDefined();
});
