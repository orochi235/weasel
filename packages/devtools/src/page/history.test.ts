import { describe, it, expect } from 'vitest';
import { createTraceRing } from '@weasel-js/routing';
import { createScene, type NodeId } from '@weasel-js/core';
import { HISTORY_RECORD_LIMITS, recordHistory } from './history';
import type { DevtoolsHistoryRecord } from './protocol';

function setup(dev = true) {
  const scene = createScene<{ label: string }, string>({ systemLayers: [{ id: 'main' }] });
  const ring = createTraceRing<DevtoolsHistoryRecord>(200, dev);
  const stop = recordHistory(scene.history, ring);
  const add = (label: string) => scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { label } });
  return { scene, ring, stop, add };
}

describe('recordHistory', () => {
  it('records each edit as a push naming its ops, their targets and where the history stands', () => {
    const t = setup();
    const id = t.add('a');
    t.scene.setPose(id as NodeId, { x: 5, y: 0, width: 1, height: 1 });
    const { entries } = t.ring.since(0);
    expect(entries.map((r) => [r.step, r.position])).toEqual([
      ['push', { index: 1, total: 1 }],
      ['push', { index: 2, total: 2 }],
    ]);
    const op = entries[1]!.entries[0]!.ops[0]!;
    expect(op).toMatchObject({ targets: [id] });
    expect(op.kind).toMatch(/^kit:/);
    expect(entries[1]!.entries[0]!.opCount).toBe(1);
  });

  it('records undo and redo with the entry each stepped across', () => {
    const t = setup();
    t.add('a');
    t.scene.undo();
    t.scene.redo();
    expect(t.ring.since(0).entries.map((r) => [r.step, r.entries.map((e) => e.id), r.position.index])).toEqual([
      ['push', ['1'], 1], ['undo', ['1'], 0], ['redo', ['1'], 1],
    ]);
  });

  it('records what a step applied for no entry', () => {
    const t = setup();
    const session = t.scene.history.beginSession();
    t.add('a');
    session.discard();
    const discard = t.ring.since(0).entries.at(-1)!;
    expect(discard).toMatchObject({ step: 'discard', opCount: 1, applied: { opCount: 1 } });
    expect(discard.applied!.ops.map((o) => o.kind)).toEqual(['revert:kit:add']);
  });

  it('caps the entries and ops one record carries, counting what it cut', () => {
    const t = setup();
    const id = t.add('a');
    const many = HISTORY_RECORD_LIMITS.ops + 5;
    t.scene.batch('wiggle', () => {
      for (let i = 0; i < many; i++) t.scene.setPose(id as NodeId, { x: i + 1, y: 0, width: 1, height: 1 });
    });
    const last = t.ring.since(0).entries.at(-1)!;
    expect(last.entries[0]!.ops).toHaveLength(HISTORY_RECORD_LIMITS.ops);
    expect(last.entries[0]!.opCount).toBe(many);
    expect(last.opCount).toBe(many);
  });

  it('counts every entry and op a step touched, past the ones its record keeps', () => {
    const t = setup();
    const extra = 5;
    for (let i = 0; i < HISTORY_RECORD_LIMITS.entries + extra; i++) t.add(`n${i}`);
    t.scene.history.goto(0);
    const jump = t.ring.since(0).entries.at(-1)!;
    expect(jump.step).toBe('goto');
    expect(jump.entries).toHaveLength(HISTORY_RECORD_LIMITS.entries);
    expect(jump).toMatchObject({ entryCount: HISTORY_RECORD_LIMITS.entries + extra, opCount: HISTORY_RECORD_LIMITS.entries + extra });
  });

  it('lists what an undo and a coalesce applied, not the entry\'s forward ops', () => {
    const t = setup();
    const id = t.add('a');
    t.scene.setPose(id as NodeId, { x: 5, y: 0, width: 1, height: 1 });
    t.scene.undo();
    const undo = t.ring.since(0).entries.at(-1)!;
    expect(undo.step).toBe('undo');
    expect(undo.entries[0]!.ops.map((o) => o.kind)).toEqual(['revert:kit:setPose']);
    const op = (target: string) => ({ name: 'tag', args: { id: target } }) as never;
    t.scene.history.recordEntry([op('p')], 'tag', { coalesceKey: 'k' });
    t.scene.history.recordEntry([op('q')], 'tag', { coalesceKey: 'k' });
    const merged = t.ring.since(0).entries.at(-1)!;
    expect(merged.step).toBe('coalesce');
    expect(merged.entries[0]!.ops.map((o) => o.targets)).toEqual([['q']]);
    expect(merged.opCount).toBe(1);
  });

  it('keeps up to the target limit of one op, counting every node it addresses', () => {
    const t = setup();
    const many = HISTORY_RECORD_LIMITS.targets + 5;
    const nodes = Array.from({ length: many }, (_, i) => ({ id: `n${i}` }));
    t.scene.history.recordEntry([{ name: 'wipe', args: { nodes } } as never], 'wipe');
    const op = t.ring.since(0).entries.at(-1)!.entries[0]!.ops[0]!;
    expect(op.targets).toHaveLength(HISTORY_RECORD_LIMITS.targets);
    expect(op.targetCount).toBe(many);
  });

  it('keeps nothing in a production build until something watches the ring, and stops when released', () => {
    const t = setup(false);
    t.add('a');
    expect(t.ring.since(0).entries).toEqual([]);
    const release = t.ring.watch();
    t.add('b');
    expect(t.ring.since(0).entries).toHaveLength(1);
    release();
    t.stop();
    const unwatched = t.ring.watch();
    t.add('c');
    unwatched();
    expect(t.ring.since(0).entries).toHaveLength(1);
  });
});
