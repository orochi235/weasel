import { describe, expect, it } from 'vitest';
import { assertNoReservedIds, checkPipeline } from './check';
import type { EffectPipeline } from './types';

const OK: EffectPipeline = {
  stages: [
    { id: 'src', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] },
    { id: 'blur', title: 'Blur', inputs: [{ id: 'image', type: 'image' }, { id: 'radius', type: 'number' }], outputs: [{ id: 'out', type: 'image' }] },
  ],
  wires: [{ from: { stage: 'src', port: 'out' }, to: { stage: 'blur', port: 'image' } }],
  clusters: [{ id: 'g', members: ['blur'] }],
};
const kinds = (p: EffectPipeline) => checkPipeline(p).map((x) => x.kind);
const wire = (from: [string, string], to: [string, string]) =>
  ({ from: { stage: from[0], port: from[1] }, to: { stage: to[0], port: to[1] } });

describe('checkPipeline', () => {
  it('finds nothing wrong with a sound pipeline', () => {
    expect(checkPipeline(OK)).toEqual([]);
  });

  it('names a wire whose stage or port is missing, by its index', () => {
    const p = { ...OK, wires: [...OK.wires, wire(['nope', 'out'], ['blur', 'image']), wire(['src', 'out'], ['blur', 'nope'])] };
    expect(checkPipeline(p).map((x) => [x.kind, x.wire])).toEqual([['missing-stage', 1], ['missing-port', 2]]);
  });

  it('names a wire that starts at an input or ends at an output', () => {
    expect(kinds({ ...OK, wires: [wire(['blur', 'image'], ['blur', 'radius'])] })).toEqual(['wrong-direction']);
    expect(kinds({ ...OK, wires: [wire(['src', 'out'], ['blur', 'out'])] })).toEqual(['wrong-direction']);
  });

  it('names a wire joining two types', () => {
    expect(kinds({ ...OK, wires: [wire(['src', 'out'], ['blur', 'radius'])] })).toEqual(['type-mismatch']);
  });

  it('names a repeated stage id and a repeated port id', () => {
    expect(kinds({ ...OK, stages: [...OK.stages, OK.stages[0]!] })).toEqual(['duplicate-stage']);
    const twice = { id: 'x', title: 'X', inputs: [{ id: 'a', type: 'image' }], outputs: [{ id: 'a', type: 'image' }] };
    expect(kinds({ stages: [twice], wires: [] })).toEqual(['duplicate-port']);
  });

  it('names a param whose id, or label without one, an earlier param of its stage answers to', () => {
    const withParams = (...params: { id?: string; label: string }[]): EffectPipeline =>
      ({ stages: [{ id: 's', title: 'S', params: params.map((p) => ({ ...p, value: '' })) }], wires: [] });
    expect(checkPipeline(withParams({ label: 'gain' }, { label: 'gain' }))).toMatchObject([{ kind: 'duplicate-param', stage: 's', param: 'gain' }]);
    expect(checkPipeline(withParams({ id: 'mix', label: 'Mix' }, { label: 'mix' }))).toMatchObject([{ kind: 'duplicate-param', stage: 's', param: 'mix' }]);
    expect(checkPipeline(withParams({ id: 'a', label: 'gain' }, { id: 'b', label: 'gain' }, { label: 'gain' }))).toEqual([]);
  });

  it('names a cluster member that does not exist', () => {
    expect(kinds({ ...OK, clusters: [{ id: 'g', members: ['blur', 'ghost'] }] })).toEqual(['missing-member']);
  });

  it('accepts a cluster that holds another cluster', () => {
    expect(kinds({ ...OK, clusters: [{ id: 'inner', members: ['blur'] }, { id: 'outer', members: ['inner'] }] })).toEqual([]);
  });

  it('names a split with a missing input, cuts out of order, or the wrong number of outputs', () => {
    const split = (over: object) => ({
      id: 'gate', title: 'Gate', kind: 'decision',
      inputs: [{ id: 'x', type: 'number' }],
      outputs: [{ id: 'lo', type: 'number' }, { id: 'hi', type: 'number' }],
      split: { input: 'x', at: [0.5] },
      ...over,
    });
    expect(kinds({ stages: [split({})], wires: [] })).toEqual([]);
    expect(kinds({ stages: [split({ split: { input: 'y', at: [0.5] } })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ split: { input: 'x', at: [0.8, 0.2] } })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ split: { input: 'x', at: [0.2, 0.8] } })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ split: { input: 'x', at: [] } })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ inputs: [{ id: 'x', type: 'number', many: true }] })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ kind: 'source' })], wires: [] })).toEqual(['bad-split']);
    expect(kinds({ stages: [split({ kind: undefined })], wires: [] })).toEqual(['bad-split']);
  });

  it('names a cluster whose id repeats an earlier cluster\'s, or is a stage\'s', () => {
    const again = checkPipeline({ ...OK, clusters: [{ id: 'g', members: ['blur'] }, { id: 'g', members: ['src'] }] });
    expect(again.map((x) => [x.kind, x.cluster])).toEqual([['duplicate-cluster', 'g']]);
    const stage = checkPipeline({ ...OK, clusters: [{ id: 'blur', members: ['src'] }] });
    expect(stage.map((x) => [x.kind, x.cluster])).toEqual([['duplicate-cluster', 'blur']]);
  });

  it('names a cluster that holds what an earlier cluster already holds', () => {
    const twice = checkPipeline({ ...OK, clusters: [{ id: 'g', members: ['blur'] }, { id: 'h', members: ['src', 'blur'] }] });
    expect(twice.map((x) => [x.kind, x.cluster, x.stage])).toEqual([['duplicate-member', 'h', 'blur']]);
    const nested = checkPipeline({ ...OK, clusters: [{ id: 'g', members: ['blur'] }, { id: 'h', members: ['g'] }, { id: 'k', members: ['g'] }] });
    expect(nested.map((x) => [x.kind, x.cluster, x.stage])).toEqual([['duplicate-member', 'k', undefined]]);
  });

  it('names a cluster that names one member twice', () => {
    const twice = checkPipeline({ ...OK, clusters: [{ id: 'g', members: ['blur', 'blur'] }] });
    expect(twice.map((x) => [x.kind, x.cluster, x.stage, x.message]))
      .toEqual([['duplicate-member', 'g', 'blur', 'Group "g" names "blur" twice.']]);
  });

  it('names a wire whose id a stage or group has', () => {
    const [w] = OK.wires;
    expect(checkPipeline({ ...OK, wires: [{ ...w!, id: 'blur' }] }).map((x) => [x.kind, x.wire, x.message]))
      .toEqual([['duplicate-wire', 0, 'Wire 0 has the id "blur" of a stage.']]);
    expect(checkPipeline({ ...OK, wires: [{ ...w!, id: 'g' }] }).map((x) => [x.kind, x.wire, x.message]))
      .toEqual([['duplicate-wire', 0, 'Wire 0 has the id "g" of a group.']]);
  });

  it('names a wire that repeats an earlier wire into the same input, but not two outputs feeding one', () => {
    const two: EffectPipeline = {
      ...OK,
      stages: [...OK.stages, { id: 'src2', title: 'Source', kind: 'source', outputs: [{ id: 'out', type: 'image' }] }],
      wires: [...OK.wires, wire(['src2', 'out'], ['blur', 'image'])],
    };
    expect(checkPipeline(two)).toEqual([]);
    expect(checkPipeline({ ...OK, wires: [...OK.wires, ...OK.wires] }).map((x) => [x.kind, x.wire, x.stage, x.port, x.message]))
      .toEqual([['crowded-input', 1, 'blur', 'image', 'Wire 1 joins "src.out" to "blur.image", as an earlier wire does.']]);
    const many = { ...OK, stages: OK.stages.map((s) => (s.id === 'blur' ? { ...s, inputs: [{ id: 'image', type: 'image', many: true }] } : s)) };
    expect(checkPipeline({ ...many, wires: [...OK.wires, ...OK.wires] }).map((x) => [x.kind, x.wire]))
      .toEqual([['crowded-input', 1]]);
  });

  it('tells apart two sources whose dotted names match', () => {
    const p: EffectPipeline = {
      stages: [
        { id: 'a.b', title: 'A', kind: 'source', outputs: [{ id: 'c', type: 'image' }] },
        { id: 'a', title: 'B', kind: 'source', outputs: [{ id: 'b.c', type: 'image' }] },
        { id: 'mix', title: 'Mix', inputs: [{ id: 'in', type: 'image', many: true }] },
      ],
      wires: [wire(['a.b', 'c'], ['mix', 'in']), wire(['a', 'b.c'], ['mix', 'in'])],
    };
    expect(checkPipeline(p)).toEqual([]);
  });

  it('names a wire whose id an earlier wire has', () => {
    const w = { ...OK.wires[0]!, id: 'w1' };
    expect(checkPipeline({ ...OK, wires: [w, { ...w }] }).map(({ message: _m, ...rest }) => rest))
      .toEqual([{ kind: 'duplicate-wire', wire: 1 }, { kind: 'crowded-input', wire: 1, stage: 'blur', port: 'image' }]);
  });

  it('names a cut that is not a finite number', () => {
    const gate = {
      id: 'gate', title: 'Gate', kind: 'decision',
      inputs: [{ id: 'x', type: 'number' }],
      outputs: [{ id: 'lo', type: 'number' }, { id: 'hi', type: 'number' }],
      split: { input: 'x', at: [Number.NaN] },
    };
    expect(checkPipeline({ stages: [gate], wires: [] }).map((x) => [x.kind, x.stage])).toEqual([['bad-split', 'gate']]);
    expect(kinds({ stages: [{ ...gate, split: { input: 'x', at: [Infinity] } }], wires: [] })).toEqual(['bad-split']);
  });

  it('says which stage, port, wire or cluster each problem is about', () => {
    const where = (p: EffectPipeline) => checkPipeline(p).map(({ message: _message, ...rest }) => rest);
    expect(where({ ...OK, wires: [wire(['nope', 'out'], ['blur', 'image'])] }))
      .toEqual([{ kind: 'missing-stage', wire: 0, stage: 'nope' }]);
    expect(where({ ...OK, wires: [wire(['src', 'out'], ['blur', 'nope'])] }))
      .toEqual([{ kind: 'missing-port', wire: 0, stage: 'blur', port: 'nope' }]);
    expect(where({ ...OK, wires: [wire(['src', 'out'], ['blur', 'out'])] }))
      .toEqual([{ kind: 'wrong-direction', wire: 0, stage: 'blur', port: 'out' }]);
    expect(where({ ...OK, wires: [wire(['src', 'out'], ['blur', 'radius'])] }))
      .toEqual([{ kind: 'type-mismatch', wire: 0 }]);
    expect(where({ ...OK, stages: [...OK.stages, OK.stages[0]!] }))
      .toEqual([{ kind: 'duplicate-stage', stage: 'src' }]);
    const twice = { id: 'x', title: 'X', inputs: [{ id: 'a', type: 'image' }], outputs: [{ id: 'a', type: 'image' }] };
    expect(where({ stages: [twice], wires: [] })).toEqual([{ kind: 'duplicate-port', stage: 'x', port: 'a' }]);
    expect(where({ ...OK, clusters: [{ id: 'g', members: ['blur', 'ghost'] }] }))
      .toEqual([{ kind: 'missing-member', cluster: 'g' }]);
    expect(where({ ...OK, clusters: [{ id: 'g', members: ['blur'] }, { id: 'g', members: ['src'] }] }))
      .toEqual([{ kind: 'duplicate-cluster', cluster: 'g' }]);
    const gate = { id: 'gate', title: 'Gate', kind: 'decision', inputs: [{ id: 'x', type: 'number' }], split: { input: 'y', at: [0.5] } };
    expect(where({ stages: [gate], wires: [] })).toEqual([{ kind: 'bad-split', stage: 'gate' }]);
  });

  it('names stages that feed each other in a loop, once per loop, over control wires too', () => {
    const io = (id: string) => ({ id, title: id, inputs: [{ id: 'in', type: 'image' }, { id: 'n', type: 'number' }], outputs: [{ id: 'out', type: 'image' }, { id: 'level', type: 'number' }] });
    const p: EffectPipeline = {
      stages: ['a', 'x', 'b', 'c', 'y', 'after'].map(io),
      wires: [
        wire(['a', 'out'], ['b', 'in']), wire(['b', 'out'], ['c', 'in']), wire(['c', 'level'], ['a', 'n']),
        wire(['y', 'out'], ['x', 'in']), wire(['x', 'out'], ['y', 'in']), wire(['c', 'out'], ['after', 'in']),
      ],
      types: { number: { control: true } },
    };
    expect(checkPipeline(p)).toEqual([
      { kind: 'wire-loop', stage: 'a', stages: ['a', 'b', 'c'], message: 'Stages "a", "b", and "c" feed each other in a loop, so they never run.' },
      { kind: 'wire-loop', stage: 'x', stages: ['x', 'y'], message: 'Stages "x" and "y" feed each other in a loop, so they never run.' },
    ]);
    expect(kinds({ stages: [io('a')], wires: [wire(['a', 'out'], ['a', 'in'])] })).toEqual(['self-wire']);
  });

  it('names clusters that hold each other in a loop, once per loop', () => {
    const two = checkPipeline({ ...OK, clusters: [{ id: 'A', members: ['B'] }, { id: 'B', members: ['A', 'blur'] }] });
    expect(two).toEqual([{ kind: 'cluster-loop', cluster: 'A', clusters: ['A', 'B'], message: 'Groups "A" and "B" hold each other in a loop.' }]);
    const three = [{ id: 'A', members: ['B'] }, { id: 'B', members: ['C'] }, { id: 'C', members: ['A'] }, { id: 'D', members: ['A'] }];
    expect(checkPipeline({ ...OK, clusters: three }).map((x) => [x.kind, x.clusters, x.message]))
      .toEqual([
        ['cluster-loop', ['A', 'B', 'C'], 'Groups "A", "B", and "C" hold each other in a loop.'],
      ]);
    expect(checkPipeline({ ...OK, clusters: [{ id: 'A', members: ['A'] }] }).map((x) => x.message)).toEqual(['Group "A" holds itself.']);
  });

  it('names the cluster a member is drawn in as its holder, not one whose claim closed a loop', () => {
    const clusters = [{ id: 'A', members: ['B'] }, { id: 'B', members: ['A', 'blur'] }, { id: 'C', members: ['A'] }, { id: 'D', members: ['A'] }];
    expect(checkPipeline({ ...OK, clusters }).map((x) => [x.kind, x.cluster, x.message])).toEqual([
      ['duplicate-member', 'D', 'Group "D" names "A", which group "C" already holds.'],
      ['cluster-loop', 'A', 'Groups "A" and "B" hold each other in a loop.'],
    ]);
  });

  it('finds no loop in nested clusters', () => {
    expect(checkPipeline({ ...OK, clusters: [{ id: 'A', members: ['B', 'src'] }, { id: 'B', members: ['blur'] }] })).toEqual([]);
  });

  it('does not throw on an empty pipeline', () => {
    expect(checkPipeline({ stages: [], wires: [] })).toEqual([]);
  });

  it('reports a stage or port id starting with "~", which the looks keep for their own', () => {
    const p = { stages: [{ id: '~lane:image', title: 'x', outputs: [{ id: 'out', type: 'image' }] }, { id: 'b', title: 'b', inputs: [{ id: '~tap:in', type: 'image' }] }], wires: [] };
    expect(checkPipeline(p).filter((q) => q.kind === 'reserved-id').map((q) => [q.stage, q.port])).toEqual([['~lane:image', undefined], ['b', '~tap:in']]);
  });

  it('reports a cluster id starting with "~", and a look refuses to draw it', () => {
    const p = { ...OK, clusters: [{ id: '~lane:image', members: ['blur'] }] };
    expect(checkPipeline(p).filter((q) => q.kind === 'reserved-id').map((q) => q.cluster)).toEqual(['~lane:image']);
    expect(() => assertNoReservedIds(p, 'lanes')).toThrow(/group "~lane:image"/);
  });

  it('refuses no pipeline for an id on a repeated stage, which no look draws', () => {
    const repeat = { ...OK.stages[1]!, inputs: [{ id: '~tap', type: 'image' }] };
    const p = { ...OK, stages: [...OK.stages, repeat], clusters: [{ id: 'g', members: ['blur'] }] };
    expect(checkPipeline(p).map((q) => q.kind)).toEqual(['duplicate-stage']);
    expect(() => assertNoReservedIds(p, 'lanes')).not.toThrow();
  });
});

it('reports a wire in the reserved namespace', () => {
  expect(checkPipeline({ stages: [], wires: [{ id: '~lane:image', from: { stage: 'a', port: 'out' }, to: { stage: 'b', port: 'in' } }] }))
    .toContainEqual(expect.objectContaining({ kind: 'reserved-id', wire: 0 }));
});

it('reports a self-wire with resolved ports', () => {
  const stages = [{ id: 'a', title: 'A', inputs: [{ id: 'in', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] }];
  expect(checkPipeline({ stages, wires: [{ from: { stage: 'a', port: 'out' }, to: { stage: 'a', port: 'in' } }] }))
    .toMatchObject([{ kind: 'self-wire', stage: 'a', wire: 0 }]);
});
