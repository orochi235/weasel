import { describe, expect, it } from 'vitest';
import { makeScene, POSE } from 'core/scene/testing/makeScene';
import { sceneMutators } from 'core/scene/sceneMutators';
import type { Op } from './types';
import { createSetHiddenOp, createSetLockedOp } from './nodeFlags';
import { createSetLayerOp } from './setLayer';
import { createSetDataOp } from './setData';
import { createSetPoseOp } from './setPose';
import { createSetDependsOnOp } from './setDependsOn';
import { createSetLayoutOp } from './setLayout';
import { createSetTextOp } from './setText';
import { createSetPathOp } from './setPath';
import { createSetSelectionOp } from './select';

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

describe('an op whose stated from is stale', () => {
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
  for (const [name, [op, node, restored]] of Object.entries(cases)) {
    it(`undoes to what the node held: ${name}`, () => {
      const writes: unknown[] = [];
      const record = (_id: string, value: unknown) => { writes.push(value); };
      const adapter = {
        getNode: () => ({ id: 'n', ...node }),
        setHidden: record, setLocked: record, setLayer: record, setData: record,
        setPose: record, setDependsOn: record, setText: record, setPath: record,
      };
      op.apply(adapter);
      writes.length = 0;
      op.invert().apply({ ...adapter, getNode: () => undefined });
      expect(writes).toEqual([restored]);
    });
  }

  it('undoes to what the node held: setSelection', () => {
    const op = createSetSelectionOp({ from: ['a'], to: ['c'] });
    op.apply({ setSelection: () => {}, getSelection: () => ['b'] });
    const writes: string[][] = [];
    op.invert().apply({ setSelection: (ids: string[]) => writes.push(ids) });
    expect(writes).toEqual([['b']]);
  });

  it('undoes to a key the node holds the strategy of: setLayout', () => {
    const grid = { name: 'grid' };
    const op = createSetLayoutOp({ id: 'n', from: 'grid', to: null });
    const writes: unknown[] = [];
    const adapter = {
      getNode: () => ({ id: 'n', layout: grid }),
      resolveLayout: (key: string) => (key === 'grid' ? grid : undefined),
      setLayout: (_id: string, layout: unknown) => writes.push(layout),
    };
    op.apply(adapter);
    op.invert().apply({ setLayout: adapter.setLayout });
    expect(writes).toEqual([null, 'grid']);
  });

  it('undoes to the strategy the node held: setLayout', () => {
    const grid = { name: 'grid' };
    const op = createSetLayoutOp({ id: 'n', from: null, to: null });
    const writes: unknown[] = [];
    op.apply({ getNode: () => ({ id: 'n', layout: grid }), setLayout: () => {} });
    op.invert().apply({ setLayout: (_id: string, layout: unknown) => writes.push(layout) });
    expect(writes).toEqual([grid]);
  });
});
