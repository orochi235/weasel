import { describe, expect, it } from 'vitest';
import type { SerializedHistory } from '@weasel-js/history';
import { idsNamedBy } from './historyIds';
import { revertName } from './opTable';

const snapshot = (ops: { name: string; args: unknown }[]): SerializedHistory => ({
  version: 1,
  undoStack: [{ id: 1, label: 'edit', forwardOps: ops, baseOps: [] }],
  redoStack: [],
  nextEntryId: 2,
  droppedEntries: 0,
});

describe('idsNamedBy', () => {
  it('reads the ids a removal names, skipping entries that are not objects', () => {
    const ids = idsNamedBy(snapshot([
      { name: 'kit:remove', args: { nodes: [null, 3, { id: 'a' }] } },
      { name: revertName('kit:remove'), args: { nodes: ['b', { id: 'c' }] } },
    ]));
    expect([...ids].sort()).toEqual(['a', 'c']);
  });

  it('reads no ids from a removal whose nodes is not an array', () => {
    expect(idsNamedBy(snapshot([{ name: 'kit:remove', args: { nodes: { id: 'a' } } }])).size).toBe(0);
    expect(idsNamedBy(snapshot([{ name: 'kit:remove', args: { nodes: 'ab' } }])).size).toBe(0);
  });
});
