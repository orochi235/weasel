import { expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

it('derives touched ids from the retained coalesced halves before and after restore', () => {
  const make = (id: string): Op => ({
    name: 'touch', args: { id }, coalesceKey: 'edit', apply() {}, invert: () => make(id),
  });
  const open = () => createHistory(null, {
    coalesceWindowMs: 1000, now: () => 0,
    rebuildOp: (_name, args) => make((args as { id: string }).id),
  });
  const live = open();
  for (const id of ['a', 'b', 'c']) live.applyOps([make(id)], 'edit');
  const restored = open();
  restored.restore(JSON.parse(JSON.stringify(live.serialize())));
  expect(live.entries().undo[0]!.touchedIds).toEqual(new Set(['a', 'c']));
  expect(restored.entries().undo[0]!.touchedIds).toEqual(live.entries().undo[0]!.touchedIds);
});
