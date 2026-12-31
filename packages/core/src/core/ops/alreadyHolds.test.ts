import { describe, expect, it } from 'vitest';
import { makeScene, POSE } from 'core/scene/testing/makeScene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import type { Op } from '@weasel-js/history';
import { createSetHiddenOp, createSetLockedOp } from './nodeFlags';
import { createSetLayerOp } from './setLayer';
import { createSetDataOp } from './setData';
import { createSetPoseOp } from './setPose';
import { createSetDependsOnOp } from './setDependsOn';
import { createSetLayoutOp } from './setLayout';
import { createSetTextOp } from './setText';
import { createSetPathOp } from './setPath';

function oneNode() {
  const s = makeScene();
  const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
  return { s, id, adapter: sceneMutators(s) };
}

describe('an op writing what the node already holds', () => {
  const cases: Record<string, (id: string) => Op> = {
    setHidden: (id) => createSetHiddenOp({ id, from: true, to: false }),
    setLocked: (id) => createSetLockedOp({ id, from: true, to: false }),
    setLayer: (id) => createSetLayerOp({ id, from: 'plantings', to: 'structures' }),
    setData: (id) => createSetDataOp({ id, from: { label: 'x' }, to: { label: 'a' } }),
    transform: (id) => createSetPoseOp({ id, from: { ...POSE, x: 3 }, to: { ...POSE } }),
    setDependsOn: (id) => createSetDependsOnOp({ id, from: ['q'], to: undefined }),
    setLayout: (id) => createSetLayoutOp({ id, from: 'grid', to: null }),
  };
  for (const [name, make] of Object.entries(cases)) {
    it(`records no entry: ${name}`, () => {
      const { s, id, adapter } = oneNode();
      const before = s.historyEntries().length;
      s.applyBatch([make(id)], name, adapter);
      expect(s.historyEntries()).toHaveLength(before);
    });
  }

  it('still records one that changes the node, and undoes it', () => {
    const { s, id, adapter } = oneNode();
    const before = s.historyEntries().length;
    s.applyBatch([createSetHiddenOp({ id, from: false, to: true })], 'Hide', adapter);
    expect(s.historyEntries()).toHaveLength(before + 1);
    s.undo();
    expect(s.get(id)?.hidden).toBeFalsy();
  });

  it('records a transform whose stated from and to agree but the node is elsewhere', () => {
    const { s, id, adapter } = oneNode();
    const before = s.historyEntries().length;
    const to = { ...POSE, x: 40 };
    s.applyBatch([createSetPoseOp({ id, from: to, to })], 'Move', adapter);
    expect(s.get(id)?.pose).toEqual(to);
    expect(s.historyEntries()).toHaveLength(before + 1);
    s.undo();
    expect(s.get(id)?.pose).toEqual(POSE);
  });
});

describe('an op through an adapter with no getNode', () => {
  const write = () => {};
  const adapter = {
    setHidden: write, setLocked: write, setLayer: write, setData: write,
    setPose: write, setDependsOn: write, setLayout: write,
  };
  const cases: Record<string, Op> = {
    setHidden: createSetHiddenOp({ id: 'n', from: true, to: true }),
    setLocked: createSetLockedOp({ id: 'n', from: false, to: false }),
    setLayer: createSetLayerOp({ id: 'n', from: 'a', to: 'a' }),
    setData: createSetDataOp({ id: 'n', from: { tags: ['x'] }, to: { tags: ['x'] } }),
    setDependsOn: createSetDependsOnOp({ id: 'n', from: ['q'], to: ['q'] }),
    setLayout: createSetLayoutOp({ id: 'n', from: 'grid', to: 'grid' }),
  };
  for (const [name, op] of Object.entries(cases)) {
    it(`reports a no-op when from equals to: ${name}`, () => {
      expect(op.apply(adapter)).toBe(false);
    });
  }

  it('still reports a write when from and to differ', () => {
    expect(createSetLayerOp({ id: 'n', from: 'a', to: 'b' }).apply(adapter)).toBeUndefined();
  });
});

describe('an op whose stated from another write overtook', () => {
  const rect = (width: number) => ({ path: { kind: 'rect', x: 0, y: 0, width, height: 1 }, closed: true, params: undefined });
  // [op, the node as it is when the op applies, the write its inverse makes]
  const cases: Record<string, [Op, Record<string, unknown>, unknown]> = {
    setHidden: [createSetHiddenOp({ id: 'n', from: false, to: false }), { hidden: true }, true],
    setLocked: [createSetLockedOp({ id: 'n', from: true, to: true }), {}, false],
    setLayer: [createSetLayerOp({ id: 'n', from: 'a', to: 'c' }), { layer: 'b' }, 'b'],
    setData: [createSetDataOp({ id: 'n', from: { v: 0 }, to: { v: 2 } }), { data: { v: 1 } }, { v: 1 }],
    transform: [createSetPoseOp({ id: 'n', from: { x: 0 }, to: { x: 2 } }), { pose: { x: 1 } }, { x: 1 }],
    setDependsOn: [createSetDependsOnOp({ id: 'n', from: ['a'], to: ['c'] }), { dependsOn: ['b'] }, ['b']],
    setText: [createSetTextOp({ id: 'n', from: 'a', to: 'c' }), { text: 'b' }, 'b'],
    setPath: [createSetPathOp({ id: 'n', from: rect(0), to: rect(2) }), rect(1), rect(1)],
  };
  const writing = (node: Record<string, unknown>, writes: unknown[]) => {
    const record = (_id: string, value: unknown) => { writes.push(value); };
    return {
      getNode: () => ({ id: 'n', ...node }),
      setHidden: record, setLocked: record, setLayer: record, setData: record,
      setPose: record, setDependsOn: record, setText: record, setPath: record,
    };
  };
  for (const [name, [op, node, restored]] of Object.entries(cases)) {
    it(`undoes to what the node held: ${name}`, () => {
      const writes: unknown[] = [];
      op.apply(writing(node, writes));
      writes.length = 0;
      op.invert().apply({ ...writing(node, writes), getNode: () => undefined });
      expect(writes).toEqual([restored]);
    });
  }

  it('keeps its args serializable, the value it replaced in place of from', () => {
    const op = createSetPoseOp({ id: 'n', from: { x: 0 }, to: { x: 2 } });
    op.apply(writing({ pose: { x: 1 } }, []));
    expect(JSON.parse(JSON.stringify(op.args))).toMatchObject({ from: { x: 1 }, to: { x: 2 } });
  });

  it('undoes to the stated from where the node already holds to, as after a gesture\'s own writes', () => {
    const writes: unknown[] = [];
    const op = createSetPoseOp({ id: 'n', from: { x: 0 }, to: { x: 2 } });
    op.apply(writing({ pose: { x: 2 } }, writes));
    writes.length = 0;
    op.invert().apply({ ...writing({}, writes), getNode: () => undefined });
    expect(writes).toEqual([{ x: 0 }]);
  });
});
