/** The drop preview asks its action again when anything the drop would run with changes, params included. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import type { ResolveOnlyResult } from '../contract/dispatcherApi';
import type { InputEvent } from '../routes/matcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';
import { dropPreview } from './dropPreview';

const event: Extract<InputEvent, { kind: 'drop' }> = {
  kind: 'drop', items: [{ pending: 'file', mime: 'image/png' }], x: 1, y: 2, clientX: 1, clientY: 2,
  altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
};

function setup() {
  const preview = vi.fn((): (() => void) => () => {});
  const action: Action = { id: 'drop', label: 'drop', invoker: { timing: 'immediate', run: () => {} }, preview };
  const winner = (params?: Record<string, unknown>): ResolveOnlyResult => ({
    actionId: 'drop', action, binding: { spec: { kind: 'drop' }, actionId: 'drop' }, scope: 'ambient', ownerId: null,
    ...(params ? { params } : {}),
  });
  return { preview, action, winner, ctx: makeCtx({ actions: makeRegistry([action]) }), shown: dropPreview() };
}

describe('dropPreview', () => {
  it.each([true, false])('honors a newer request made during preview cleanup: %s', (replace) => {
    const { preview, winner, ctx, shown } = setup();
    const stopNewest = vi.fn();
    preview.mockImplementationOnce(() => () => {
      if (replace) shown.show(event, winner({ fill: 'green' }), ctx);
      else shown.end();
    }).mockImplementationOnce(() => stopNewest);
    shown.show(event, winner({ fill: 'red' }), ctx);
    shown.show(event, winner({ fill: 'blue' }), ctx);
    expect(preview).toHaveBeenCalledTimes(replace ? 2 : 1);
    shown.end();
    expect(stopNewest).toHaveBeenCalledTimes(replace ? 1 : 0);
  });

  it('asks again when the resolved params change under a stationary drag', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show(event, winner({ fill: 'red' }), ctx);
    shown.show(event, winner({ fill: 'blue' }), ctx);
    expect(preview).toHaveBeenCalledTimes(2);
    expect((preview.mock.calls[1] as unknown[])[1]).toMatchObject({ fill: 'blue' });
  });

  it('asks once for params resolved afresh to equal values', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show(event, winner({ size: { w: 1 } }), ctx);
    shown.show(event, winner({ size: { w: 1 } }), ctx);
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it('asks again in the view a drag moves into, though it resolves the same action and params at the same point', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show(event, winner({ size: 1 }), { ...ctx, viewId: 'a' });
    shown.show(event, winner({ size: 1 }), { ...ctx, viewId: 'b' });
    expect(preview).toHaveBeenCalledTimes(2);
  });

  it('asks again when the drag moves on screen while its world point stays put, as when the view pans with it', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show(event, winner(), ctx);
    shown.show({ ...event, clientX: 40, clientY: 50 }, winner(), ctx);
    expect(preview).toHaveBeenCalledTimes(2);
    expect((preview.mock.calls[1] as unknown[])[1]).toMatchObject({ clientX: 40, clientY: 50 });
  });

  it('asks again when a binding that gives the action\'s role another key wins at a stationary point', () => {
    const preview = vi.fn(() => () => {});
    const action: Action = {
      id: 'drop', label: 'drop', invoker: { timing: 'immediate', run: () => {} }, preview,
      modifierRoles: { copy: { label: 'Copy', keys: ['alt'] } },
    };
    const winner = (roles?: { copy: readonly ['shift'] }): ResolveOnlyResult => ({
      actionId: 'drop', action, scope: 'ambient', ownerId: null,
      binding: { spec: { kind: 'drop' }, actionId: 'drop', ...(roles ? { opts: { roles } } : {}) },
    });
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    const shown = dropPreview();
    const shifted = { ...event, shiftKey: true };
    shown.show(shifted, winner(), ctx);
    shown.show(shifted, winner({ copy: ['shift'] }), ctx);
    expect(preview).toHaveBeenCalledTimes(2);
    expect((preview.mock.calls[1] as unknown[])[1]).toMatchObject({ roles: { copy: true } });
  });

  it('replaces the preview when the item kind changes at the same MIME', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show({ ...event, items: [{ pending: 'file', mime: 'text/plain' }] }, winner(), ctx);
    shown.show({ ...event, items: [{ pending: 'string', mime: 'text/plain' }] }, winner(), ctx);
    expect(preview).toHaveBeenCalledTimes(2);
  });

  it('asks once for a stationary drag whose dragovers report fresh items of the same types', () => {
    const { preview, winner, ctx, shown } = setup();
    shown.show(event, winner(), ctx);
    shown.show({ ...event, items: [{ pending: 'file', mime: 'image/png' }] }, winner(), ctx);
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it('asks again when a param puts another file, or other text, in place of what was dragged', () => {
    const { preview, winner, ctx, shown } = setup();
    const png = () => ({ kind: 'file', mime: 'image/png', file: new File(['x'], 'a.png', { type: 'image/png' }) });
    const first = png();
    for (const item of [first, first, png()]) shown.show(event, winner({ items: [item] }), ctx);
    expect(preview).toHaveBeenCalledTimes(2);
    for (const text of ['a', 'a', 'b']) shown.show(event, winner({ items: [{ kind: 'string', mime: 'text/plain', text }] }), ctx);
    expect(preview).toHaveBeenCalledTimes(4);
  });

  it('asks again when a dep the action requires is replaced, and not when a list of the same ones is made afresh', () => {
    const layer = {};
    let deps: Record<string, unknown> = { previewPaths: layer, transformFollowers: [layer] };
    const { preview, action, winner, ctx, shown } = setup();
    action.requires = ['previewPaths', 'transformFollowers'] as never;
    const live = { ...ctx, depRegistry: { ...ctx.depRegistry, get: ((name: string) => deps[name]) as never } };
    shown.show(event, winner(), live);
    deps = { ...deps, transformFollowers: [layer] };
    shown.show(event, winner(), live);
    expect(preview).toHaveBeenCalledTimes(1);
    deps = { ...deps, previewPaths: {} };
    shown.show(event, winner(), live);
    expect(preview).toHaveBeenCalledTimes(2);
  });

  it('takes down at once a preview that ended the drag while it was being shown', () => {
    const { preview, winner, ctx, shown } = setup();
    const hide = vi.fn();
    preview.mockImplementation(() => { shown.end(); return hide; });
    shown.show(event, winner(), ctx);
    expect(hide).toHaveBeenCalledOnce();
  });

  it('keeps the cleanup of a preview shown from inside another, and takes the outer one down', () => {
    const { preview, winner, ctx, shown } = setup();
    const outer = vi.fn();
    const inner = vi.fn();
    preview.mockImplementationOnce(() => { shown.show(event, winner({ inner: true }), ctx); return outer; });
    preview.mockImplementationOnce(() => inner);
    shown.show(event, winner(), ctx);
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([1, 0]);
    shown.end();
    expect(inner).toHaveBeenCalledOnce();
  });
});
