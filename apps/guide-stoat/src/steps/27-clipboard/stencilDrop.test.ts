import { expect, it } from 'vitest';
import { createScene, type InsertDep, type InvocationCtx } from '@weasel-js/core';
import { STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { dropStencilAction } from './stencilDrop';
import { STENCILS } from './stencils';

/** A carry of the first stencil over a canvas whose insert would land on the boxes layer. */
function carry(lockedFirst = false) {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  if (lockedFirst) scene.setLayerLocked('boxes', true);
  const insert: InsertDep = { layer: () => 'boxes', commit: () => null };
  const at = { x: 80, y: 160 };
  const ctx = { deps: { insert, operands: undefined, scene }, world: at, carry: { value: STENCILS[0]!.id } } as unknown as InvocationCtx;
  const { invoker } = dropStencilAction;
  if (invoker?.timing !== 'ongoing') throw new Error('A stencil drop is a carry');
  const handle = invoker.start(ctx);
  return { scene, handle };
}

it('shows where the box would land while its layer is open', () => {
  const { handle } = carry();
  expect(handle.overlay?.()).toMatchObject({ kind: 'insertPreview', shape: 'box' });
});

it('shows no landing on a layer locked before the carry', () => {
  expect(carry(true).handle.overlay?.()).toBeNull();
});

it('hides the landing when the layer is locked during the carry, and shows it again once unlocked', () => {
  const { scene, handle } = carry();
  scene.setLayerLocked('boxes', true);
  expect(handle.overlay?.()).toBeNull();
  scene.setLayerLocked('boxes', false);
  expect(handle.overlay?.()).toMatchObject({ kind: 'insertPreview' });
});
