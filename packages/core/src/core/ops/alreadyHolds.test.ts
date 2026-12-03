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
