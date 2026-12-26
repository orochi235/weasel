import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { insertPreviewExtent, isInsertPreviewDrawn, type InsertDep, type InsertExtras } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { insertAction } from './action';

function scope() {
  const committed: InsertExtras[] = [];
  // Declines what the kit's own dep declines: a drag with nothing to draw.
  const insert: InsertDep = {
    commit: (bounds, extras) => {
      if (!isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
      committed.push(extras);
      return 'n' as NodeId;
    },
  };
  const ctx = (x: number, y: number): InvocationCtx => ({
    world: { x, y },
    screen: { x, y },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { insert },
  });
  return { committed, ctx };
}

function drag(params: Record<string, unknown>, to: { x: number; y: number }): InsertExtras[] {
  const s = scope();
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const h = insertAction.invoker.start(s.ctx(100, 100), { params });
  h.onMove?.(s.ctx(to.x, to.y));
  h.onEnd?.(s.ctx(to.x, to.y), 'commit');
  return s.committed;
}

describe('insert: what a drag must make to commit', () => {
  it.each(['polygon', 'star'])('commits a from-center %s drawn by a level drag', (kind) => {
    const committed = drag({ kind, originMode: 'center' }, { x: 160, y: 100 });
    expect(committed).toHaveLength(1);
    expect(committed[0]).toMatchObject({ kind, center: { x: 100, y: 100 } });
  });

  it('still commits nothing for a corner polygon drawn by a level drag', () => {
    expect(drag({ kind: 'polygon' }, { x: 160, y: 100 })).toHaveLength(0);
  });

  it('hands a level drag to the dep with its ends, for a host that sizes its own footprint from them', () => {
    const seen: Array<{ height: number; ends: unknown }> = [];
    const insert: InsertDep = { commit: (bounds, _e, ends) => { seen.push({ height: bounds.height, ends }); return 'n' as NodeId; } };
    const at = (x: number, y: number): InvocationCtx => ({ world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: { insert } });
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(at(100, 100), { params: { kind: 'rect' } });
    h.onMove?.(at(160, 100));
    h.onEnd?.(at(160, 100), 'commit');
    expect(seen).toEqual([{ height: 0, ends: expect.objectContaining({ start: { x: 100, y: 100 }, end: { x: 160, y: 100 } }) }]);
  });
});
