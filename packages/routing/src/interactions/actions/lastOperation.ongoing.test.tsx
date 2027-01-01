import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { createHistory, type History, type Op } from '@weasel-js/history';
import { pref } from '@weasel-js/prefs-schema';
import type { Action } from './action';
import { ActionsProvider, actionsNodeOf, useActionsRegistry } from './ActionsProvider';
import { DepRegistryProvider, useDepRegistry, type DepName, type DepRegistry } from './depRegistry';
import { resolveParams, type InvocationCtx, type OngoingHandle } from './invoker';
import type { ActionsRegistry } from './registry';
import { withOrigin } from './pressScope';
import { lastOperationOf } from './useLastOperation';

interface Doc { width: number; selected: string[]; ranOn: string[][] }

function setWidth(doc: Doc, to: number): Op {
  const from = doc.width;
  const op = (a: number, b: number): Op => ({ coalesceKey: 'width', apply: () => { doc.width = b; }, invert: () => op(b, a) });
  return op(from, to);
}

const STRETCH_PARAMS = pref.group('Stretch', { factor: pref.number('Factor', 1, { min: 0, max: 10, step: 1 }) });

/** Apply `ops` where a scene would: the open journal, else the history. */
function push(history: History, ops: Op[]): void {
  const journal = history.activeJournal?.();
  if (journal) journal.applyOps(ops, 'Stretch');
  else history.applyOps(ops, 'Stretch');
}

/** A drag that sets the width to its travel times `factor`, live through coalescing pushes when `live`. */
interface StretchOptions { replays: boolean; live?: boolean; reports?: number; journals?: boolean; asClass?: boolean; declines?: number }

/** The same drag as a class instance, keeping its travel on `this`. */
class StretchHandle implements OngoingHandle {
  #travel = 0;
  constructor(private readonly doc: Doc, private readonly history: History, private readonly from: number, private readonly base: number) {}
  get kind(): string { return this.#travel > 0 ? 'stretching' : 'idle'; }
  onMove(m: InvocationCtx): void { this.#travel = m.world.x - this.from; }
  onEnd(_e: InvocationCtx, reason: 'commit' | 'cancel'): void { if (reason === 'commit') this.replay({ factor: 2 }); }
  replay(params: Record<string, unknown>): void {
    const factor = typeof params.factor === 'number' ? params.factor : 1;
    push(this.history, [setWidth(this.doc, this.base + this.#travel * factor)]);
  }
}

function stretch(doc: Doc, history: History, opts: StretchOptions): Action {
  return {
    id: 'stretch',
    label: 'Stretch',
    params: STRETCH_PARAMS,
    invoker: {
      timing: 'ongoing',
      ...(opts.replays ? { replays: true as const } : {}),
      start(ctx, bindingOpts) {
        const from = ctx.world.x;
        const base = doc.width;
        if (opts.asClass) return new StretchHandle(doc, history, from, base);
        let travel = 0;
        const factorOf = (p: Record<string, unknown> | undefined) => (typeof p?.factor === 'number' ? p.factor : 1);
        // A gesture that, like one converting text as it begins, journals its edits from the press.
        const own = () => (opts.journals ? history.beginJournal({ label: 'Stretch' }) : null);
        let journal = own();
        const commit = (factor: number) => {
          doc.ranOn.push(doc.selected);
          push(history, [setWidth(doc, base + travel * factor)]);
          journal?.commit('Stretch');
          doc.selected = ['stretched'];
        };
        const handle: OngoingHandle = {
          onMove(m: InvocationCtx) {
            travel = m.world.x - from;
            if (opts.live) push(history, [setWidth(doc, base + travel)]);
          },
          onEnd(_e, reason) {
            if (reason === 'commit' && !opts.live) commit(factorOf(resolveParams(bindingOpts?.params)));
          },
        };
        if (opts.replays) {
          handle.replay = (params) => {
            // A replay its dep declines commits nothing, and says so.
            if (factorOf(params) === opts.declines) return false;
            journal = own();
            commit(factorOf(params));
            return undefined;
          };
        }
        if (opts.reports !== undefined) handle.params = () => ({ factor: opts.reports });
        return handle;
      },
    },
  };
}

const ctxAt = (x: number): InvocationCtx => ({ world: { x, y: 0 }, modifiers: { shift: false, alt: false, ctrl: false, meta: false }, deps: {} });

function setup(opts: StretchOptions) {
  const doc: Doc = { width: 10, selected: ['a'], ranOn: [] };
  const history = createHistory(doc, { coalesceWindowMs: 1000 });
  let registry: ActionsRegistry | null = null;
  let deps: DepRegistry | null = null;
  function Grab() {
    registry = useActionsRegistry();
    deps = useDepRegistry();
    return null;
  }
  render(<DepRegistryProvider><ActionsProvider><Grab /></ActionsProvider></DepRegistryProvider>);
  act(() => {
    deps!.register('history' as DepName, () => history as never);
    deps!.register('selectionSnapshot', () => ({
      take: () => {
        const was = doc.selected;
        return () => { doc.selected = was; };
      },
    }));
    registry!.register(stretch(doc, history, opts));
  });
  const drag = (to: number, params?: Record<string, unknown>, dispatcher?: object) => {
    const invoker = registry!.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const ctx = dispatcher ? withOrigin(ctxAt(0), {
        at: undefined, carried: undefined, viewId: undefined, scope: undefined, ownerId: 'stretch-tool', dispatcher,
      }) : ctxAt(0);
      const handle = invoker.start(ctx, params ? { params } : undefined);
      handle.onMove?.(ctxAt(to / 2));
      handle.onMove?.(ctxAt(to));
      handle.onEnd?.(ctxAt(to), 'commit');
    });
  };
  return { doc, history, registry: registry!, store: lastOperationOf(registry)!, drag };
}

describe('a gesture as the last operation', () => {
  it('preserves coalescing for a form-backed invoker that does not replay', () => {
    const { history, drag, store } = setup({ replays: false });
    drag(4);
    drag(5);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toBeNull();
  });

  it('records tuned params read by a drag before its defaults change', () => {
    const { history, doc, registry, store } = setup({ replays: true });
    let factor = 2;
    act(() => {
      registry.register({
        id: 'stretch', label: 'Stretch', params: STRETCH_PARAMS,
        invoker: {
          timing: 'ongoing', replays: true,
          start(_ctx, opts) {
            const value = Number(resolveParams(opts?.params)?.factor);
            return {
              onEnd() { push(history, [setWidth(doc, value)]); },
              replay() {},
            };
          },
        },
      });
      registry.tune('stretch', { params: () => ({ factor }) });
    });
    const invoker = registry.list().find((action) => action.id === 'stretch')?.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      factor = 4;
      handle.onEnd?.(ctxAt(0), 'commit');
    });
    expect(doc.width).toBe(2);
    expect(store.get()?.values).toEqual({ factor: 2 });
  });

  it('holds a drag whose handle replays, at the params it ended with', () => {
    const { store, drag } = setup({ replays: true });
    drag(4, { factor: 2 });
    expect(store.get()).toMatchObject({ id: 'stretch', label: 'Stretch', values: { factor: 2 } });
  });

  it('adjusts by replaying the gesture on the selection it started from, leaving one undo entry', () => {
    const { doc, history, store, drag } = setup({ replays: true });
    drag(4, { factor: 2 });
    expect(doc.width).toBe(18);
    act(() => { expect(store.adjust({ factor: 3 })).toBe(true); });
    expect(doc.width).toBe(22);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()?.values).toEqual({ factor: 3 });
    expect(doc.ranOn).toEqual([['a'], ['a']]);
    act(() => { history.undo(); });
    expect(doc.width).toBe(10);
  });

  it('keeps the operation as it was when the replay answers that it committed nothing', () => {
    const { doc, history, store, drag } = setup({ replays: true, declines: 0 });
    drag(4, { factor: 2 });
    expect(doc.width).toBe(18);
    act(() => { expect(store.adjust({ factor: 0 })).toBe(false); });
    expect(doc.width).toBe(18);
    expect(history.undoDepth()).toBe(1);
    expect(doc.selected).toEqual(['stretched']);
  });

  it('makes the values used the params the next drag starts from', () => {
    const { doc, registry, store, drag } = setup({ replays: true });
    drag(4);
    act(() => { store.adjust({ factor: 5 }); });
    expect(registry.paramsOf('stretch')).toEqual({ factor: 5 });
    act(() => { store.dismiss(); });
    drag(1);
    expect(doc.width).toBe(35);
  });

  it("shows the params the handle reports it took from what it edited, over the binding's", () => {
    const { store, drag } = setup({ replays: true, reports: 4 });
    drag(4, { factor: 2 });
    expect(store.get()?.values).toEqual({ factor: 4 });
  });

  it('hands a panel change to each tuning that keeps the params, and only a change', () => {
    const { registry, store, drag } = setup({ replays: true });
    const kept: Record<string, unknown>[] = [];
    act(() => { registry.tune('stretch', { keep: (p) => { kept.push({ ...p }); } }); });
    drag(4, { factor: 2 });
    expect(kept).toEqual([]);
    act(() => { store.adjust({ factor: 3 }); });
    expect(kept).toEqual([{ factor: 3 }]);
  });

  it('leaves the params of an action a tuning keeps to that tuning, so a later change to its store reaches the next drag', () => {
    const { doc, registry, store, drag } = setup({ replays: true });
    const held = { factor: 2 };
    act(() => {
      registry.tune('stretch', { under: true, params: () => ({ ...held }), keep: (p) => { held.factor = p.factor as number; } });
    });
    drag(4);
    expect(store.get()?.values).toEqual({ factor: 2 });
    act(() => { store.adjust({ factor: 3 }); });
    expect(held.factor).toBe(3);
    held.factor = 5;
    drag(1);
    expect(doc.width).toBe(10 + 4 * 3 + 5);
  });

  it('holds the tuning captured at the start when it is replaced before release', () => {
    const { doc, registry, store } = setup({ replays: true });
    const release = registry.tune('stretch', { params: { factor: 2 } });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    const handle = invoker.start(ctxAt(0));
    handle.onMove?.(ctxAt(4));
    act(() => { release(); registry.tune('stretch', { params: { factor: 3 } }); });
    handle.onEnd?.(ctxAt(4), 'commit');
    expect(doc.width).toBe(18);
    expect(store.get()?.values).toEqual({ factor: 2 });
  });

  it.each([true, false])('keeps what the final UI update received when the tuning changes before commit, clearing params: %s', (cleared) => {
    const { doc, history, registry, store } = setup({ replays: true });
    let factor = 3;
    registry.register({
      id: 'preview-width', label: 'Preview width', params: STRETCH_PARAMS,
      invoker: {
        timing: 'ongoing', replays: true,
        start: (ctx) => {
          let preview = ctx.params?.factor as number;
          return {
            onMove: (move) => { preview = move.params?.factor as number; },
            onEnd: () => { push(history, [setWidth(doc, preview)]); },
            replay: () => {},
          };
        },
      },
    });
    registry.tune('preview-width', { params: () => ({ factor }) });
    const invoker = registry.list().find((a) => a.id === 'preview-width')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    const handle = invoker.start({ ...ctxAt(0), params: { factor: 8 } });
    handle.onMove?.(cleared ? ctxAt(4) : { ...ctxAt(4), params: {} });
    factor = 5;
    handle.onEnd?.(ctxAt(4), 'commit');
    expect(doc.width).toBe(3);
    expect(store.get()?.values).toEqual({ factor: 3 });
  });

  it("holds a UI-driven edit at the params its last update handed it", () => {
    const { registry, store } = setup({ replays: true });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start({ ...ctxAt(0), params: { factor: 2 } }, { params: { factor: 2 } });
      handle.onMove?.({ ...ctxAt(4), params: { factor: 6 } });
      handle.onEnd?.(ctxAt(4), 'commit');
    });
    expect(store.get()?.values).toEqual({ factor: 6 });
  });

  it("holds a UI-driven edit at what its last update resolved to, not the params it began with", () => {
    const { registry, store } = setup({ replays: true });
    act(() => { registry.tune('stretch', { under: true, params: { factor: 5 } }); });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start({ ...ctxAt(0), params: { factor: 2 } }, { params: { factor: 2 } });
      handle.onMove?.({ ...ctxAt(4), params: {} });
      handle.onEnd?.(ctxAt(4), 'commit');
    });
    expect(store.get()?.values).toEqual({ factor: 5 });
  });

  it('keeps a UI-driven edit when the active tool changes', () => {
    const { registry, store } = setup({ replays: true });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start({ ...ctxAt(0), params: { factor: 2 } }, { params: { factor: 2 } });
      handle.onMove?.({ ...ctxAt(4), params: { factor: 3 } });
      handle.onEnd?.(ctxAt(4), 'commit');
    });
    act(() => { actionsNodeOf(registry)!.lastOperation.toolLeft('stretch-tool', [{}]); });
    expect(store.get()?.values).toEqual({ factor: 3 });
  });

  it("lays a nested param the handle reports over the binding's group by its leaves", () => {
    const { doc, history, registry, store } = setup({ replays: true });
    const form = pref.group('Brush', { tip: pref.group('Tip', { size: pref.number('Size', 1), hardness: pref.number('Hardness', 1) }) });
    act(() => {
      registry.register({
        id: 'brush', label: 'Brush', params: form,
        invoker: {
          timing: 'ongoing', replays: true,
          start: () => ({
            onEnd: () => { push(history, [setWidth(doc, doc.width + 1)]); },
            replay: () => {},
            params: () => ({ tip: { hardness: 9 } }),
          }),
        },
      });
    });
    const invoker = registry.list().find((a) => a.id === 'brush')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0), { params: { tip: { size: 4, hardness: 2 } } });
      handle.onEnd?.(ctxAt(0), 'commit');
    });
    expect(store.get()?.values).toEqual({ 'tip.size': 4, 'tip.hardness': 9 });
  });

  it.each([
    ['unregistered', (r: ActionsRegistry) => { r.unregister('stretch'); }],
    ['muted', (r: ActionsRegistry) => { r.mute('stretch'); }],
    ['refusing', (r: ActionsRegistry) => {
      const a = r.list().find((x) => x.id === 'stretch')!;
      r.unregister('stretch');
      r.register({ ...a, enabled: () => 'refused' });
    }],
  ])('leaves a drag as it was when its action is %s by the time it is adjusted', (_, change) => {
    const { doc, history, registry, store, drag } = setup({ replays: true });
    drag(4, { factor: 2 });
    act(() => { change(registry); });
    act(() => { expect(store.adjust({ factor: 3 })).toBe(false); });
    expect(doc.width).toBe(18);
    expect(history.undoDepth()).toBe(1);
  });

  it('adjusts a drag its action admits only where it was pressed, asking at that point and view', () => {
    const { doc, registry, store } = setup({ replays: true });
    const a = registry.list().find((x) => x.id === 'stretch')!;
    act(() => {
      registry.unregister('stretch');
      registry.register({ ...a, enabled: (_d, at, _c, _p, viewId) => (at?.x === 1 && viewId === 'main' ? true : 'refused') });
    });
    const invoker = registry.list().find((x) => x.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start({ ...ctxAt(1), gatePoint: { x: 1, y: 0 }, viewId: 'main' }, { params: { factor: 2 } });
      handle.onMove?.(ctxAt(5));
      handle.onEnd?.(ctxAt(5), 'commit');
    });
    expect(doc.width).toBe(18);
    act(() => { expect(store.adjust({ factor: 3 })).toBe(true); });
    expect(doc.width).toBe(22);
  });

  it('ends when the active tool changes, leaving what the drag did', () => {
    const { doc, history, registry, store, drag } = setup({ replays: true });
    const dispatcher = {};
    drag(4, { factor: 2 }, dispatcher);
    const keeper = actionsNodeOf(registry)!.lastOperation;
    act(() => { keeper.toolLeft('stretch-tool', [{}]); });
    expect(store.get()?.id).toBe('stretch');
    act(() => { keeper.toolLeft('stretch-tool', [dispatcher]); });
    expect(store.get()).toBeNull();
    expect(doc.width).toBe(18);
    expect(history.undoDepth()).toBe(1);
  });

  it('calls every method of a class-instance handle on the instance, so its state and getters are one', () => {
    const { doc, registry, store } = setup({ replays: true, asClass: true });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      expect(handle.kind).toBe('idle');
      handle.onMove?.(ctxAt(4));
      expect(handle.kind).toBe('stretching');
      handle.onEnd?.(ctxAt(4), 'commit');
    });
    expect(doc.width).toBe(18);
    act(() => { expect(store.adjust({ factor: 3 })).toBe(true); });
    expect(doc.width).toBe(22);
  });

  it('holds nothing for a drag whose handle cannot replay', () => {
    const { store, drag } = setup({ replays: false });
    drag(4);
    expect(store.get()).toBeNull();
  });

  it('holds nothing for a drag that edits nothing itself while a command pushes an entry mid-drag', () => {
    const { doc, history, registry, store } = setup({ replays: true });
    act(() => {
      registry.register({
        id: 'idle', label: 'Idle', params: STRETCH_PARAMS,
        invoker: { timing: 'ongoing', replays: true, start: () => ({ onMove: () => {}, onEnd: () => {}, replay: () => {} }) },
      });
    });
    const invoker = registry.list().find((a) => a.id === 'idle')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      handle.onMove?.(ctxAt(2));
      history.applyOps([setWidth(doc, 99)], 'Resize');
      handle.onEnd?.(ctxAt(2), 'commit');
    });
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toBeNull();
  });

  it('holds nothing for a cancelled drag', () => {
    const { registry, store } = setup({ replays: true });
    const invoker = registry.list().find((a) => a.id === 'stretch')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      handle.onMove?.(ctxAt(3));
      handle.onEnd?.(ctxAt(3), 'cancel');
    });
    expect(store.get()).toBeNull();
  });

  it('counts a drag that committed live, coalescing into one entry, as one entry', () => {
    const { history, store, drag } = setup({ replays: true, live: true });
    drag(4);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).not.toBeNull();
  });
});

describe('the last operation inside a journal', () => {
  it.each([false, true])('holds a gesture committed from an observer, in a journal: %s', (inJournal) => {
    const { history, doc, drag, store } = setup({ replays: true });
    const stack = inJournal ? history.beginJournal({ label: 'Journal' }) : history;
    act(() => {
      const off = stack.observe(() => {
        off();
        drag(4, { factor: 2 });
      });
      stack.applyOps([setWidth(doc, 20)], 'Previous edit');
    });
    expect(store.get()?.values).toEqual({ factor: 2 });
    expect(doc.width).toBe(28);
  });

  it.each([false, true])('skips publication while a newer journal covers the run, in a journal: %s', (inJournal) => {
    const { registry, history, store } = setup({ replays: true, live: true });
    const parent = inJournal ? history.beginJournal({ label: 'Parent' }) : history;
    const invoker = registry.list().find((action) => action.id === 'stretch')?.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      handle.onMove?.(ctxAt(4));
      const covering = parent.beginJournal({ label: 'Covering journal' });
      handle.onEnd?.(ctxAt(4), 'commit');
      expect(store.get()).toBeNull();
      covering.cancel();
      expect(store.get()).toBeNull();
    });
  });

  it('holds a run made in the open journal, adjusts it there, and ends when the journal commits', () => {
    const { doc, history, store, drag } = setup({ replays: true });
    const journal = history.beginJournal({ label: 'Edit' });
    drag(4, { factor: 2 });
    expect(store.get()).not.toBeNull();
    act(() => { store.adjust({ factor: 3 }); });
    expect(doc.width).toBe(22);
    expect(journal.entries().undo).toHaveLength(1);
    expect(history.undoDepth()).toBe(0);
    act(() => { journal.commit('Edit'); });
    expect(store.get()).toBeNull();
    expect(history.undoDepth()).toBe(1);
  });

  it('holds a gesture that opens its own journal at the press, as the one entry that journal lands', () => {
    const { doc, history, store, drag } = setup({ replays: true, journals: true });
    drag(4, { factor: 2 });
    expect(store.get()).not.toBeNull();
    act(() => { store.adjust({ factor: 3 }); });
    expect(doc.width).toBe(22);
    expect(history.undoDepth()).toBe(1);
  });

  it('ends when the journal is suspended', () => {
    const { history, store, drag } = setup({ replays: true });
    const journal = history.beginJournal({ label: 'Edit' });
    drag(4);
    act(() => { journal.suspend(); });
    expect(store.get()).toBeNull();
    expect(store.adjust({ factor: 3 })).toBe(false);
  });
});

describe('a gesture that edits from its start', () => {
  it('coalesces its later edits into the entry its start pushed, and is held', () => {
    const { doc, history, registry, store } = setup({ replays: true });
    act(() => {
      registry.register({
        id: 'grow', label: 'Grow', params: STRETCH_PARAMS,
        invoker: {
          timing: 'ongoing', replays: true,
          start: () => {
            push(history, [setWidth(doc, doc.width + 1)]);
            return {
              onMove: (m) => { push(history, [setWidth(doc, 11 + m.world.x)]); },
              onEnd: () => {},
              replay: () => {},
            };
          },
        },
      });
    });
    const invoker = registry.list().find((a) => a.id === 'grow')!.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('timing');
    act(() => {
      const handle = invoker.start(ctxAt(0));
      handle.onMove?.(ctxAt(2));
      handle.onEnd?.(ctxAt(2), 'commit');
    });
    expect(doc.width).toBe(13);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toMatchObject({ id: 'grow' });
  });
});
