import { describe, expect, it } from 'vitest';
import { checkPipeline } from './check';
import { nextClusterId } from './clusterEdit';
import {
  addStage, addWire, canWire, ensureWireIds, inputFed, moveStages, nextStageId, nextWireId,
  reconnectWire, removeStages, removeWires, setLaneOrder, setParam, setWireRoute,
} from './edit';
import { nodeGraph } from './nodeGraph';
import { stageFromType, type EffectStageType } from './stageTypes';
import { SKIP, w } from './skipFixture';
import type { EffectDoc, EffectPipeline } from './types';

const src: EffectStageType = { type: 'src', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] };
const blur: EffectStageType = {
  type: 'blur', title: 'Blur',
  inputs: [{ id: 'image', type: 'image' }, { id: 'amount', type: 'number' }],
  outputs: [{ id: 'out', type: 'image' }],
  params: [{ id: 'r', label: 'radius', value: '6.0 px', control: { kind: 'number', value: 6, unit: 'px' } }],
};
const empty: EffectDoc = { pipeline: { stages: [], wires: [] }, places: {} };
const ref = (stage: string, port: string) => ({ stage, port });

const built = (): EffectDoc => {
  let d = addStage(empty, stageFromType(src, 'a'), { x: 0, y: 0 });
  d = addStage(d, stageFromType(blur, 'b'), { x: 10, y: 5 });
  d = addStage(d, stageFromType(blur, 'c'), { x: 20, y: 5 });
  d = addWire(d, { from: ref('a', 'out'), to: ref('b', 'image') });
  return addWire(d, { from: ref('b', 'out'), to: ref('c', 'image') });
};

describe('edit', () => {
  it('setLaneOrder stores the lane order, and other edits keep it', () => {
    const d = setLaneOrder(built(), ['number', 'image']);
    expect(d.laneOrder).toEqual(['number', 'image']);
    expect(removeStages(d, ['b']).laneOrder).toEqual(['number', 'image']);
    expect(addWire(d, { from: ref('a', 'out'), to: ref('c', 'image') }).laneOrder).toEqual(['number', 'image']);
  });

  it('removeStages drops wires, places and cluster memberships without mutating', () => {
    const d = built();
    const g = { ...d, pipeline: { ...d.pipeline, clusters: [{ id: 'g', members: ['b', 'c'] }] } };
    const r = removeStages(g, ['b']);
    expect(r.pipeline.wires).toEqual([]);
    expect(r.places.b).toBeUndefined();
    expect(r.pipeline.clusters![0]!.members).toEqual(['c']);
    expect(g.pipeline.wires).toHaveLength(2);
    expect(g.places.b).toBeDefined();
  });

  it('removeStages prunes a cluster left empty, and a cluster holding only that one', () => {
    const d = built();
    const clusters = [{ id: 'inner', members: ['b'] }, { id: 'outer', members: ['inner'] }, { id: 'keep', members: ['b', 'c'] }];
    const r = removeStages({ ...d, pipeline: { ...d.pipeline, clusters } }, ['b']);
    expect(r.pipeline.clusters).toEqual([{ id: 'keep', members: ['c'] }]);
  });

  it('addWire mints w1 then w2', () => {
    expect(built().pipeline.wires.map((w) => w.id)).toEqual(['w1', 'w2']);
  });

  it('removeWires and reconnectWire', () => {
    const d = built();
    expect(removeWires(d, ['w1']).pipeline.wires.map((w) => w.id)).toEqual(['w2']);
    const r = reconnectWire(d, 'w2', 'to', ref('a', 'x'));
    expect(r.pipeline.wires[1]!.to).toEqual(ref('a', 'x'));
    expect(r.pipeline.wires[1]!.from).toEqual(ref('b', 'out'));
  });

  it('keeps the document and routes when reconnecting to the same port', () => {
    const d = setWireRoute(built(), 'w2', [{ x: 2, y: 3 }]);
    const wire = d.pipeline.wires.find((w) => w.id === 'w2')!;
    expect(reconnectWire(d, 'w2', 'to', wire.to)).toBe(d);
  });

  it('reconnectWire drops the reconnected wire\'s hand-set route and keeps the others\'', () => {
    let d = setWireRoute(built(), 'w2', [{ x: 5, y: 5 }]);
    d = setWireRoute(d, 'w1', [{ x: 1, y: 1 }]);
    expect(reconnectWire(d, 'w2', 'to', ref('a', 'x')).routes).toEqual({ w1: [{ x: 1, y: 1 }] });
  });

  it('nextStageId and nextWireId skip used ids', () => {
    const d = built();
    expect(nextStageId(d.pipeline, 'blur')).toBe('blur');
    expect(nextStageId(addStage(d, stageFromType(blur, 'blur')).pipeline, 'blur')).toBe('blur-2');
    expect(nextWireId(d.pipeline)).toBe('w3');
    expect(nextStageId(d.pipeline, 'fx/blur')).toBe('fx/blur');
    expect(nextStageId(d.pipeline, `${d.pipeline.stages[0]!.id}/blur`)).toBe(`${d.pipeline.stages[0]!.id}-blur`);
  });

  it('nextStageId leaves off a leading "~", which rack and lanes refuse', () => {
    const p: EffectPipeline = { stages: [stageFromType(blur, 'vendor/blur')], wires: [] };
    expect(nextStageId(p, '~vendor/blur')).toBe('vendor/blur-2');
    expect(nextStageId({ stages: [stageFromType(blur, 'vendor')], wires: [] }, '~vendor/blur')).toBe('vendor-blur');
    expect(nextStageId(p, '~')).toBe('stage');
  });

  it('mints stage and wire ids no stage, group, or wire has, since they share one scene', () => {
    const d = built();
    const p = { ...d.pipeline, clusters: [{ id: 'blur', members: ['b'] }], wires: [...d.pipeline.wires, { ...d.pipeline.wires[0]!, id: 'blur-2' }] };
    expect(nextStageId(p, 'blur')).toBe('blur-3');
    const named = { ...d.pipeline, stages: [...d.pipeline.stages, stageFromType(blur, 'w3')], clusters: [{ id: 'w4', members: ['b'] }] };
    expect(nextWireId(named)).toBe('w5');
    expect(nextClusterId({ ...d.pipeline, wires: [{ ...d.pipeline.wires[0]!, id: 'cluster' }] })).toBe('cluster-2');
  });

  it('ensureWireIds gives a wire named for a stage or group an id of its own', () => {
    const d = built();
    const [first, second] = d.pipeline.wires;
    const p = { ...d.pipeline, wires: [{ ...first!, id: 'a' }, { ...second!, id: 'g' }], clusters: [{ id: 'g', members: ['c'] }] };
    expect(ensureWireIds({ ...d, pipeline: p }).pipeline.wires.map((w) => w.id)).toEqual(['w1', 'w2']);
  });

  it('canWire', () => {
    const p = built().pipeline;
    expect(canWire(p, ref('a', 'out'), ref('c', 'image'))).toBe(true);
    expect(canWire(p, ref('a', 'out'), ref('c', 'amount'))).toBe(false);
    expect(canWire(p, ref('b', 'image'), ref('c', 'image'))).toBe(false);
    expect(canWire(p, ref('a', 'out'), ref('c', 'nope'))).toBe(false);
    expect(canWire(p, ref('b', 'out'), ref('b', 'image'))).toBe(false);
  });

  it('setParam updates control and value, by id or by label', () => {
    const d = setParam(built(), 'b', 'r', { kind: 'number', value: 6.5, unit: 'px' });
    expect(d.pipeline.stages[1]!.params![0]).toMatchObject({ value: '6.5 px', control: { value: 6.5 } });
    const byLabel = addStage(empty, { id: 'x', title: 'X', params: [{ label: 'gain', value: '1.0' }] });
    const e = setParam(byLabel, 'x', 'gain', { kind: 'number', value: 3 });
    expect(e.pipeline.stages[0]!.params![0]!.value).toBe('3.0');
    expect(setParam(d, 'b', 'radius', { kind: 'number', value: 1 }).pipeline.stages[1]!.params![0]!.value).toBe('6.5 px');
  });

  it('setParam by position changes that param alone, though another shares its label', () => {
    const twins = addStage(empty, { id: 'x', title: 'X', params: [{ label: 'gain', value: '1.0' }, { label: 'gain', value: '2.0' }] });
    const params = setParam(twins, 'x', 1, { kind: 'number', value: 3 }).pipeline.stages[0]!.params!;
    expect(params.map((p) => p.value)).toEqual(['1.0', '3.0']);
  });

  it('moveStages sets places', () => {
    expect(moveStages(built(), [{ id: 'b', x: 1, y: 2 }]).places.b).toEqual({ x: 1, y: 2 });
    const places = moveStages(built(), [{ id: '__proto__', x: 3, y: 4 }]).places;
    expect(Object.getPrototypeOf(places)).toBe(Object.prototype);
    expect(Object.hasOwn(places, '__proto__') && places['__proto__']).toEqual({ x: 3, y: 4 });
  });

  it('ensureWireIds returns the same doc when every wire has an id, else mints unused ones', () => {
    const d = built();
    expect(ensureWireIds(d)).toBe(d);
    const [first, second] = d.pipeline.wires;
    const bare = { ...d, pipeline: { ...d.pipeline, wires: [{ from: first!.from, to: first!.to }, { ...second!, id: 'w1' }] } };
    expect(ensureWireIds(bare).pipeline.wires.map((w) => w.id)).toEqual(['w2', 'w1']);
  });

  it('ensureWireIds gives a wire repeating an earlier wire\'s id one of its own', () => {
    const d = built();
    const [first, second] = d.pipeline.wires;
    const twice = { ...d, pipeline: { ...d.pipeline, wires: [first!, { ...second!, id: first!.id }] } };
    const fixed = ensureWireIds(twice);
    expect(fixed.pipeline.wires.map((w) => w.id)).toEqual([first!.id, 'w2']);
    expect(removeWires(fixed, [first!.id!]).pipeline.wires).toEqual([{ ...second!, id: 'w2' }]);
  });

  it('a doc built through edits has no problems and renders', () => {
    const d = built();
    expect(checkPipeline(d.pipeline)).toEqual([]);
    expect(nodeGraph(d.pipeline).data.nodes).toHaveLength(3);
  });

  it('nodeGraph shows a display-only param, and a control param by its formatted value', () => {
    const p: EffectPipeline = {
      stages: [{ id: 's', title: 'S', params: [
        { label: 'radius', value: '6 px' },
        { label: 'gain', value: 'stale', control: { kind: 'number', value: 2 } },
      ] }],
      wires: [],
    };
    const text = JSON.stringify(nodeGraph(p).data.nodes[0]);
    expect(text).toContain('6 px');
    expect(text).toContain('2.0');
    expect(text).not.toContain('stale');
  });
});

describe('wire routes', () => {
  const routed = (): EffectDoc => {
    const d = ensureWireIds(built());
    return setWireRoute(setWireRoute(d, 'w1', [{ x: 5, y: 40 }]), 'w2', [{ x: 15, y: 40 }]);
  };

  it('setWireRoute keeps a route by wire id beside the pipeline, and an empty one clears it', () => {
    const d = routed();
    expect(d.routes).toEqual({ w1: [{ x: 5, y: 40 }], w2: [{ x: 15, y: 40 }] });
    const before = ensureWireIds(built());
    expect(setWireRoute(before, 'w1', [{ x: 5, y: 40 }]).pipeline).toBe(before.pipeline);
    expect(setWireRoute(d, 'w1', []).routes).toEqual({ w2: [{ x: 15, y: 40 }] });
  });

  it('removeWires and removeStages drop the routes of the wires they take', () => {
    expect(removeWires(routed(), ['w1']).routes).toEqual({ w2: [{ x: 15, y: 40 }] });
    expect(removeStages(routed(), ['c']).routes).toEqual({ w1: [{ x: 5, y: 40 }] });
  });

  it('every other edit carries the routes along', () => {
    const d = routed();
    expect(moveStages(d, [{ id: 'a', x: 1, y: 1 }]).routes).toBe(d.routes);
    expect(addWire(d, { from: ref('a', 'out'), to: ref('c', 'amount') }).routes).toBe(d.routes);
  });
});

it('reserves prefixes of scene child ids when minting stage and wire ids', () => {
  const d = addStage(built(), { id: 'w1/title', title: 'Title' });
  const bare = { ...d, pipeline: { ...d.pipeline, wires: d.pipeline.wires.map(({ id: _id, ...wire }) => wire) } };
  expect(nextStageId(bare.pipeline, 'w1')).toBe('w1-2');
  expect(nextWireId(bare.pipeline)).toBe('w2');
  expect(ensureWireIds(bare).pipeline.wires[0]?.id).toBe('w2');
});

it('accepts an exclusive branch rejoin but refuses an unrelated second feed', () => {
  const skip = SKIP.wires[2]!;
  const kept = SKIP.wires.filter((wire) => wire !== skip);
  expect(inputFed(SKIP, kept, skip.from, skip.to)).toBe(false);
  expect(inputFed(SKIP, SKIP.wires, skip.from, skip.to)).toBe(true);
  const unrelated = w(['src', 'out'], ['mix', 'in']);
  expect(inputFed(SKIP, kept, unrelated.from, unrelated.to)).toBe(true);
});
