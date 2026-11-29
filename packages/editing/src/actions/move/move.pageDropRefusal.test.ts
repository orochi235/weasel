/** A page that refuses a drop with a reason draws the refusal while the drag is over it, and a release there moves nothing. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingOverlay } from '@weasel-js/routing';
import type { DropVerdict } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, ON_PAGEForTests as ON_PAGE, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

function drag(canDropInto: (parent: string) => DropVerdict) {
  const { scene } = pagedScene({ pasteboard: false });
  const from = { x: 95, y: 15 };
  const deps = { operands: { get: () => [ON_PAGE] }, scene, nodeAtPoint: () => null, canDropInto };
  const base = { world: from, modifiers: MODS, deps };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, { params: {} } as BindingOptions);
  const to = { x: 135, y: 15 };
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: 40, y: 0 } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  const raw = handle.overlay?.() ?? [];
  const overlays = (Array.isArray(raw) ? raw : [raw]) as OngoingOverlay[];
  handle.onEnd!(at, 'commit');
  return { scene, overlays };
}

describe('moveAction — a page refusing the drop with a reason', () => {
  it('draws the page refused, with the reason at the pointer, once', () => {
    const { overlays } = drag((parent) => (parent === PAGE_B ? { refuse: 'Page b is full' } : true));
    expect(overlays.filter((o) => o.kind === 'reason')).toEqual([{ kind: 'reason', at: { x: 135, y: 15 }, text: 'Page b is full' }]);
    const outline = overlays.find((o) => o.kind === 'polyline') as { points: readonly { x: number }[]; role: string };
    expect(outline.role).toBe('refused');
    const xs = outline.points.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([110, 210]);
  });

  it('moves nothing on the release', () => {
    const { scene } = drag((parent) => (parent === PAGE_B ? { refuse: 'Page b is full' } : true));
    expect(scene.get(ON_PAGE)!.parent).toBe(PAGE_A);
  });
});
