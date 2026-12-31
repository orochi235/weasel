import { describe, expect, it } from 'vitest';
import { idsNamedBy } from './historyIds';
import { revertName } from '../ops/opTable';

describe('idsNamedBy', () => {
  it('reads the ids a removal names, skipping entries that are not objects', () => {
    const ids = [...idsNamedBy([
      { name: 'kit:remove', args: { nodes: [null, 3, { id: 'a' }] } },
      { name: revertName('kit:remove'), args: { nodes: ['b', { id: 'c' }] } },
    ])];
    expect(ids.sort()).toEqual(['a', 'c']);
  });

  it('reads no ids from a removal whose nodes is not an array', () => {
    expect([...idsNamedBy([{ name: 'kit:remove', args: { nodes: { id: 'a' } } }])]).toEqual([]);
    expect([...idsNamedBy([{ name: 'kit:remove', args: { nodes: 'ab' } }])]).toEqual([]);
  });
});
