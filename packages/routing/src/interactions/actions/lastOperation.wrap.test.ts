/** `LastOperationKeeper.wrap` on its own, under a host with one history and no selection. */
import { describe, expect, it, vi } from 'vitest';
import { createHistory, type Op } from '@weasel-js/history';
import { pref } from '@weasel-js/prefs-schema';
import type { Action } from './action';
import type { ImmediateInvoker, InvocationCtx, OngoingInvoker } from './invoker';
import { LastOperationKeeper, type LastOperationHost } from './lastOperation';
import { tuneAction } from './tuning';

const noop: Op = { apply: () => {}, invert: () => noop };

function hostFor(run: (params: Record<string, unknown>) => void, history = createHistory({})): LastOperationHost {
  return {
    history: () => history,
    takeSelection: () => null,
    paramsOf: (_id, given) => ({ ...given }),
    rerun: (_id, params) => { run(params); history.applyOps([noop], 'run'); return true; },
    admits: () => true,
    registered: () => undefined,
    keep: () => false,
    bindKeep: () => null,
  };
}

describe('LastOperationKeeper.wrap', () => {
  it('releases the entry watcher if resolving control tunings throws', () => {
    const history = createHistory({});
    const off = vi.fn();
    vi.spyOn(history, 'observe').mockReturnValue(off);
    const action: Action = {
      id: 'a', label: 'A', params: pref.group('A', { n: pref.number('N', 1) }),
      invoker: { timing: 'ongoing', replays: true, start: () => ({}) },
    };
    const tuned = tuneAction(action, [{ params: () => { throw new Error('settings'); } }]);
    const wrapped = new LastOperationKeeper(() => {}).wrap(tuned, hostFor(() => {}, history)).invoker as OngoingInvoker;
    const ctx: InvocationCtx = {
      deps: {}, world: { x: 0, y: 0 }, params: {},
      modifiers: { shift: false, ctrl: false, alt: false, meta: false },
    };
    expect(() => wrapped.start(ctx)).toThrow('settings');
    expect(off).toHaveBeenCalledOnce();
  });

  it('runs the action when a tuning cannot bind its writer', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const history = createHistory({});
    const keeper = new LastOperationKeeper(() => {});
    const host = hostFor(() => {}, history);
    host.bindKeep = () => { throw new Error('writer'); };
    const action: Action = {
      id: 'a', label: 'A', params: pref.group('A', { n: pref.number('N', 1) }),
      invoker: { timing: 'immediate', run() { history.applyOps([noop], 'Edit'); } },
    };
    const wrapped = keeper.wrap(action, host).invoker as ImmediateInvoker;
    wrapped.run({});
    expect(history.canUndo()).toBe(true);
    expect(keeper.get()).toBeNull();
    error.mockRestore();
  });

  it('redoes the original entry when restoring selection for the replay throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const history = createHistory({});
    const keeper = new LastOperationKeeper(() => {});
    const rerun = vi.fn();
    const host = hostFor(rerun, history);
    host.takeSelection = vi.fn().mockReturnValueOnce(() => { throw new Error('selection'); }).mockReturnValue(null);
    const action: Action = {
      id: 'a', label: 'A', params: pref.group('A', { n: pref.number('N', 1) }),
      invoker: { timing: 'immediate', run() { history.applyOps([noop], 'Edit'); } },
    };
    const wrapped = keeper.wrap(action, host).invoker as ImmediateInvoker;
    wrapped.run({});
    const entry = history.entries().undo.at(-1);
    expect(keeper.adjust({ n: 2 })).toBe(false);
    expect(rerun).not.toHaveBeenCalled();
    expect(history.entries().undo.at(-1)).toEqual(entry);
    expect(keeper.get()).toBeNull();
    error.mockRestore();
  });

  it('keeps an unrelated branch at the branch limit during repeated adjustments', () => {
    const history = createHistory({}, { branching: true, historyLimit: 1 });
    history.applyOps([noop], 'Alternate');
    const alternate = history.entries().undo.at(-1)?.id;
    history.undo();
    const keeper = new LastOperationKeeper(() => {});
    const action: Action = {
      id: 'edit', label: 'Edit', params: pref.group('Edit', { n: pref.number('N', 1) }),
      invoker: { timing: 'immediate', run: () => { history.applyOps([noop], 'Edit'); } },
    };
    const host = hostFor(() => {}, history);
    const rerun = host.rerun;
    host.rerun = (id, params) => params.n !== 4 && rerun(id, params);
    const wrapped = keeper.wrap(action, host).invoker as ImmediateInvoker;
    wrapped.run({});
    expect(keeper.adjust({ n: 2 })).toBe(true);
    expect(keeper.adjust({ n: 3 })).toBe(true);
    expect(keeper.adjust({ n: 4 })).toBe(false);
    expect(history.entries().undo).toHaveLength(1);
    history.undo();
    expect(history.branches().some(({ id }) => id === alternate)).toBe(true);
  });

  it.each([true, false])('dismisses when a journal opens over the operation, nested: %s', (nested) => {
    const history = createHistory({});
    const parent = nested ? history.beginJournal({ label: 'Parent' }) : history;
    const keeper = new LastOperationKeeper(() => {});
    const action: Action = {
      id: 'edit', label: 'Edit', params: pref.group('Edit', { n: pref.number('N', 1) }),
      invoker: { timing: 'immediate', run: () => { parent.applyOps([noop], 'Edit'); } },
    };
    const wrapped = keeper.wrap(action, hostFor(() => {}, history)).invoker as ImmediateInvoker;
    wrapped.run({});
    expect(keeper.get()?.id).toBe('edit');
    const child = parent.beginJournal({ label: 'Child' });
    expect(keeper.get()).toBeNull();
    child.cancel();
    expect(keeper.get()).toBeNull();
  });

  it("hands on a drag whose handle's onMove passes", () => {
    const host = hostFor(() => {});
    const invoker: OngoingInvoker = {
      timing: 'ongoing', replays: true,
      start: () => ({ onMove: () => 'pass', onEnd: () => {}, replay: () => {} }),
    };
    const action: Action = { id: 'a', label: 'A', params: pref.group('A', { n: pref.number('N', 1) }), invoker };
    const wrapped = new LastOperationKeeper(() => {}).wrap(action, host).invoker as OngoingInvoker;
    const ctx = { deps: {}, world: { x: 0, y: 0 } } as unknown as InvocationCtx;
    expect(wrapped.start(ctx).onMove?.(ctx)).toBe('pass');
  });

  it('keeps the previous control params when a preview update throws', () => {
    const history = createHistory({});
    const keeper = new LastOperationKeeper(() => {});
    const invoker: OngoingInvoker = {
      timing: 'ongoing', replays: true,
      start: () => ({
        onMove(ctx) { if (ctx.params?.n === 3) throw new Error('rejected'); },
        onEnd() { history.applyOps([noop], 'Edit'); },
        replay() {},
      }),
    };
    const action: Action = { id: 'a', label: 'A', params: pref.group('A', { n: pref.number('N', 1) }), invoker };
    const wrapped = keeper.wrap(action, hostFor(() => {}, history)).invoker as OngoingInvoker;
    const ctx: InvocationCtx = {
      deps: {}, world: { x: 0, y: 0 }, params: { n: 1 },
      modifiers: { shift: false, ctrl: false, alt: false, meta: false },
    };
    const handle = wrapped.start(ctx);
    handle.onMove?.({ ...ctx, params: { n: 2 } });
    expect(() => handle.onMove?.({ ...ctx, params: { n: 3 } })).toThrow('rejected');
    handle.onEnd?.(ctx, 'commit');
    expect(keeper.get()?.values).toEqual({ n: 2 });
  });

  it.each(['form', 'tuning', 'both'] as const)('forwards prototype invoker members through %s', (layer) => {
    class Watched implements OngoingInvoker {
      readonly timing = 'ongoing';
      readonly replays = true;
      #threshold = 3;
      get dragThresholdPx() { return this.#threshold; }
      start() { this.#threshold++; return {}; }
      watch() { this.#threshold++; return undefined; }
    }
    const invoker = new Watched();
    const form = pref.group('A', { n: pref.number('N', 1) });
    const action: Action = { id: 'a', label: 'A', ...(layer !== 'tuning' && { params: form }), invoker };
    const tuned = layer !== 'form' ? tuneAction(action, [{ params: { n: 2 } }]) : action;
    const wrapped = new LastOperationKeeper(() => {}).wrap(tuned, hostFor(() => {})).invoker as OngoingInvoker;
    const ctx = { deps: {}, world: { x: 0, y: 0 } } as InvocationCtx;
    wrapped.watch?.(ctx);
    wrapped.start(ctx);
    expect(wrapped.dragThresholdPx).toBe(5);
  });

  it('preserves an explicitly clear field across a hold, replay, and keep', () => {
    const history = createHistory({});
    const reruns: Record<string, unknown>[] = [];
    const kept: Readonly<Record<string, unknown>>[] = [];
    const keeper = new LastOperationKeeper(() => {});
    const host = hostFor((params) => reruns.push(params), history);
    host.keep = (_id, params) => { kept.push(params); return true; };
    const action: Action = {
      id: 'a', label: 'A',
      params: pref.group('A', { width: pref.number('Width', 1), size: { kind: 'number', name: 'Size', description: '', default: 4, clearable: true } }),
      invoker: { timing: 'immediate', run() { history.applyOps([noop], 'Edit'); } },
    };
    const wrapped = keeper.wrap(action, host).invoker as ImmediateInvoker;
    wrapped.run({}, { width: 2, size: undefined });
    expect(keeper.get()?.values).toEqual({ width: 2, size: undefined });
    expect(keeper.adjust({ width: 3 })).toBe(true);
    expect(keeper.adjust({ size: undefined })).toBe(true);
    expect(reruns).toEqual([{ width: 3, size: undefined }, { width: 3, size: undefined }]);
    expect(kept).toEqual([{ width: 3 }, { size: undefined }]);
  });

  it('reads and writes a grouped leaf at its path in nested params', () => {
    const history = createHistory({});
    const reruns: Record<string, unknown>[] = [];
    const host = hostFor((p) => reruns.push(p), history);
    const run: ImmediateInvoker['run'] = () => { history.applyOps([noop], 'run'); };
    const form = pref.group('Stroke', { stroke: pref.group('Stroke', { width: pref.number('Width', 1) }) });
    const keeper = new LastOperationKeeper(() => {});
    const wrapped = keeper.wrap({ id: 'a', label: 'A', params: form, invoker: { timing: 'immediate', run } }, host).invoker as ImmediateInvoker;
    wrapped.run({}, { stroke: { width: 4, cap: 'round' }, other: 1 });
    expect(keeper.get()?.values).toEqual({ 'stroke.width': 4 });
    expect(keeper.adjust({ 'stroke.width': 7 })).toBe(true);
    expect(reruns).toEqual([{ stroke: { width: 7, cap: 'round' }, other: 1 }]);
    expect(keeper.sessionTuning('a')?.params).toEqual({ stroke: { width: 7 } });
  });
});
