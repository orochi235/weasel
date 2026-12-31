import { expect, it, vi } from 'vitest';
import type { InsertDep, InsertPeek } from '@weasel-js/core';
import type { OngoingHandle } from '@weasel-js/routing';
import { dropStencilAction } from './stencilDrop';

/** A started drop of the Note stencil at (300, 200), over an `insert` dep whose `peek` answers what `refuses` says. */
function carryNote(refuses: () => boolean) {
  const peeked: InsertPeek = { kind: 'mark', parent: null, layer: 'boxes', pose: {}, data: {} };
  const insert: InsertDep = { peek: vi.fn(() => (refuses() ? null : peeked)), commit: vi.fn(() => null) };
  const invoker = dropStencilAction.invoker as { start(ctx: unknown): OngoingHandle };
  const handle = invoker.start({ deps: { insert, operands: undefined }, carry: { value: 'note' }, world: { x: 300, y: 200 } });
  return { insert, overlay: () => handle.overlay?.() ?? null };
}

it('draws no drop outline where the insert would refuse the box, from the start of the carry', () => {
  const { insert, overlay } = carryNote(() => true);
  expect(overlay()).toBeNull();
  // Asked with the box a release would commit: the stencil's bounds, centered on the pointer, and its kind.
  expect(insert.peek).toHaveBeenCalledWith(
    { x: 240, y: 160, width: 120, height: 80 }, expect.objectContaining({ kind: 'box', label: 'Note' }),
    expect.objectContaining({ site: { x: 300, y: 200 } }),
  );
});

it('takes the outline away when the layer locks partway through a carry, and brings it back when it unlocks', () => {
  let locked = false;
  const { overlay } = carryNote(() => locked);
  expect(overlay()).toMatchObject({ kind: 'insertPreview', bounds: { x: 240, y: 160, width: 120, height: 80 } });
  locked = true;
  expect(overlay()).toBeNull();
  locked = false;
  expect(overlay()).not.toBeNull();
});
