import { describe, expect, it } from 'vitest';
import { createInsertOp } from './create';

interface Obj { id: string; value: number }

function makeAdapter() {
  const inserts: Obj[] = [];
  const removes: string[] = [];
  return {
    getNode: (id: string): Obj | undefined => inserts.find((o) => o.id === id),
    getChildren: (): string[] => [],
    insertNode: (o: Obj) => inserts.push(o),
    removeNode: (id: string) => removes.push(id),
    inserts,
    removes,
  };
}

describe('createInsertOp', () => {
  it('applies as insert', () => {
    const obj: Obj = { id: 'a', value: 1 };
    const adapter = makeAdapter();
    createInsertOp<Obj>({ node: obj }).apply(adapter as any);
    expect(adapter.inserts).toEqual([obj]);
  });

  it('inverts to a remove', () => {
    const obj: Obj = { id: 'a', value: 1 };
    const adapter = makeAdapter();
    const op = createInsertOp<Obj>({ node: obj });
    op.apply(adapter as any);
    op.invert().apply(adapter as any);
    expect(adapter.removes).toEqual(['a']);
  });
});
