import { describe, it, expect, vi } from 'vitest';
import { stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { setFillAction } from './setFill';
import type { InvocationCtx } from '@weasel-js/routing';
import type { NodeId, Op } from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import { DEFAULT_FILL_COLOR, solid } from '@weasel-js/paint';
import { makeScene, makeSelection, makeCtx, ongoingInvoker } from './paintActionTestUtils';

const getInvoker = () => ongoingInvoker(setFillAction);

describe('setFillAction', () => {
  it('returns an empty handle when selection is empty', () => {
    const scene = makeScene({});
    const ctx = makeCtx({ selectionIds: [], scene });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    expect(h).toEqual({});
  });

  it('returns an empty handle when scene is missing', () => {
    const ctx: InvocationCtx = {
      world: { x: 0, y: 0 }, screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: stubDeps({ operands: makeSelection(['a']) }),
      params: { color: '#ff0000' },
    };
    const h = getInvoker().start(ctx, undefined);
    expect(h).toEqual({});
  });

  it('does not write to scene on start', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    getInvoker().start(ctx, { params: { color: '#ff0000' } });
    expect(scene.batch).not.toHaveBeenCalled();
    expect(scene.update).not.toHaveBeenCalled();
  });

  it('exposes the current color via previewData during the drag', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    const preview = h.previewData?.('a' as unknown as NodeId)?.value;
    expect(preview).toMatchObject({ fill: { paint: { color: '#ff0000' } } });
  });

  it('reads a binding\'s params given as a thunk', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene });
    const h = getInvoker().start(ctx, { params: () => ({ color: '#ff0000' }) });
    expect(h.previewData?.('a' as unknown as NodeId)?.value).toMatchObject({ fill: { paint: { color: '#ff0000' } } });
  });

  it('onMove updates the preview color without touching scene', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onMove?.({ ...ctx, params: { color: '#00ff00' } });
    expect(h.previewData?.('a' as unknown as NodeId)?.value).toMatchObject({ fill: { paint: { color: '#00ff00' } } });
    expect(scene.update).not.toHaveBeenCalled();
  });

  it('onEnd("commit") writes one scene.batch with the final color', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } }, b: { fill: { paint: solid('#000000ff') } } });
    const ctx = makeCtx({ selectionIds: ['a', 'b'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onMove?.({ ...ctx, params: { color: '#00ff00' } });
    h.onEnd?.(ctx, 'commit');
    expect(scene.batches).toEqual(['Set fill']);
    expect(scene.updates).toHaveLength(2);
    expect((scene.updates[0].data as { fill: Fill }).fill).toEqual({ paint: { color: '#00ff00' } });
    expect((scene.updates[1].data as { fill: Fill }).fill).toEqual({ paint: { color: '#00ff00' } });
  });

  it('seeds from the default fill color when started with no color or paint', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#11223344') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene });
    const h = getInvoker().start(ctx, undefined);
    expect(h.previewData?.('a' as unknown as NodeId)?.value)
      .toMatchObject({ fill: { paint: solid(DEFAULT_FILL_COLOR) } });
  });

  it('onEnd("cancel") does not write to scene', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onEnd?.(ctx, 'cancel');
    expect(scene.batch).not.toHaveBeenCalled();
    expect(scene.update).not.toHaveBeenCalled();
  });

  it("adopts the paint's existing opacity when a 6-char color is supplied", () => {
    const scene = makeScene({ a: { fill: { paint: solid('#11223380') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onEnd?.(ctx, 'commit');
    expect((scene.updates[0].data as { fill: Fill }).fill)
      .toEqual({ paint: { color: '#ff0000', opacity: solid('#11223380').opacity } });
  });

  it('uses supplied alpha when an 8-char color is provided', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#11223380') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff000040' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff000040' } });
    h.onEnd?.(ctx, 'commit');
    expect((scene.updates[0].data as { fill: Fill }).fill).toEqual({ paint: solid('#ff000040') });
  });

  // -------------------------------------------------------------------------
  // Ops-based commit routed through the consumer `applyOps` hook
  // -------------------------------------------------------------------------

  it('routes the commit through the consumer applyOps hook once with setData ops + "Set fill" label', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } }, b: { fill: { paint: solid('#000000ff') } } });
    const applyOps = vi.fn<(ops: Op[], label: string) => void>();
    const ctx = makeCtx({ selectionIds: ['a', 'b'], scene, params: { color: '#ff0000' }, applyOps });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onMove?.({ ...ctx, params: { color: '#00ff00' } });
    h.onEnd?.(ctx, 'commit');

    // Consumer hook owns the commit — scene.applyBatch / direct update are not used.
    expect(applyOps).toHaveBeenCalledOnce();
    expect(scene.updates).toHaveLength(0);
    expect(scene.batches).toHaveLength(0);

    const [ops, label] = applyOps.mock.calls[0];
    expect(label).toBe('Set fill');
    expect(ops).toHaveLength(2);
    for (const op of ops) expect(op.name).toBe('setData');
    const args0 = ops[0].args as { id: string; from: { fill?: Fill }; to: { fill?: Fill } };
    const args1 = ops[1].args as { id: string; from: { fill?: Fill }; to: { fill?: Fill } };
    expect(args0.id).toBe('a');
    expect(args1.id).toBe('b');
    // `from` is the pre-commit data; `to` carries the recolored final fill.
    expect(args0.from.fill).toEqual({ paint: { color: '#ffffff' } });
    expect((args0.to as { fill: Fill }).fill).toEqual({ paint: { color: '#00ff00' } });
    expect(args1.from.fill).toEqual({ paint: { color: '#000000' } });
    expect((args1.to as { fill: Fill }).fill).toEqual({ paint: { color: '#00ff00' } });
  });

  it('with no applyOps, falls back to one scene.applyBatch labeled "Set fill"', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx, { params: { color: '#ff0000' } });
    h.onEnd?.(ctx, 'commit');
    expect(scene.applyBatch).toHaveBeenCalledOnce();
    expect(scene.batches).toEqual(['Set fill']);
    // The default adapter's setData routed back through scene.update.
    expect((scene.updates[0].data as { fill: Fill }).fill).toEqual({ paint: { color: '#ff0000' } });
  });
});

describe('setFillAction — non-solid paints', () => {
  const GRADIENT = {
    kind: 'linear-gradient' as const,
    from: { x: 0, y: 0 },
    to: { x: 10, y: 0 },
    stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }],
    units: 'local' as const,
  };

  it('writes a paint verbatim rather than folding an opacity into it', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffff80') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { paint: GRADIENT } });
    const h = getInvoker().start(ctx);
    h.onEnd!(ctx, 'commit');
    expect(scene.updates[0].data).toMatchObject({ fill: { paint: GRADIENT } });
  });

  it('previews a paint during the gesture without writing to the scene', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { paint: GRADIENT } });
    const h = getInvoker().start(ctx);
    expect(h.previewData!('a')?.value).toMatchObject({ fill: { paint: GRADIENT } });
    expect(scene.update).not.toHaveBeenCalled();
  });

  it('follows a paint edited mid-gesture, so a stop drag previews live', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { paint: GRADIENT } });
    const h = getInvoker().start(ctx);
    const moved = { ...GRADIENT, to: { x: 99, y: 0 } };
    h.onMove!({ ...ctx, params: { paint: moved } });
    expect(h.previewData!('a')?.value).toMatchObject({ fill: { paint: moved } });
    h.onEnd!(ctx, 'commit');
    expect(scene.updates[0].data).toMatchObject({ fill: { paint: moved } });
  });

  it('commits one batch for a paint, as for a color', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } }, b: { fill: { paint: solid('#000000ff') } } });
    const ctx = makeCtx({ selectionIds: ['a', 'b'], scene, params: { paint: GRADIENT } });
    const h = getInvoker().start(ctx);
    h.onEnd!(ctx, 'commit');
    expect(scene.batches).toEqual(['Set fill']);
  });

  it('lets a later color supersede a paint, so the picker still works after a gradient', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ffffffff') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { paint: GRADIENT } });
    const h = getInvoker().start(ctx);
    h.onMove!({ ...ctx, params: { color: '#ff0000' } });
    h.onEnd!(ctx, 'commit');
    expect(scene.updates[0].data).toMatchObject({ fill: { paint: { color: '#ff0000' } } });
  });

  it('replaces a gradient outright when a color is picked over one', () => {
    const scene = makeScene({ a: { fill: { paint: GRADIENT } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { color: '#ff0000' } });
    const h = getInvoker().start(ctx);
    h.onEnd!(ctx, 'commit');
    // A gradient has no single color to recolor, so the solid supersedes it
    // whole; its own opacity (absent here) is what carries over.
    expect(scene.updates[0].data).toMatchObject({ fill: { paint: { color: '#ff0000' } } });
  });

  it('writes None as a fill record with no paint', () => {
    const scene = makeScene({ a: { fill: { paint: solid('#ff0000') } } });
    const ctx = makeCtx({ selectionIds: ['a'], scene, params: { paint: null } });
    const h = getInvoker().start(ctx);
    h.onEnd!(ctx, 'commit');
    expect(scene.updates[0].data).toEqual({ fill: {} });
  });
});
