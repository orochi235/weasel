import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createHistory, type CreateHistoryOptions, type History, type Op } from '@weasel-js/history';
import { pref } from '@weasel-js/prefs-schema';
import type { Action } from './action';
import { ActionsProvider, actionsNodeOf, useActionsRegistry } from './ActionsProvider';
import { DepRegistryProvider, useDepRegistry, type DepName, type DepRegistry } from './depRegistry';
import type { ActionsRegistry } from './registry';
import { lastOperationOf } from './useLastOperation';
import { dynamicActionId } from './actionIds';
import { buildRuleCtx, type RuleCtx } from '../../eligibility';
import { InputScope } from './inputScope';

/** The document the test action edits: a width, the selection, and the selection each run started from. */
interface Doc { width: number; selected: string[]; ranOn: string[][] }

function setWidth(doc: Doc, to: number): Op {
  const from = doc.width;
  const op = (a: number, b: number): Op => ({ apply: () => { doc.width = b; }, invert: () => op(b, a) });
  return op(from, to);
}

const WIDEN_PARAMS = pref.group('Widen', { by: pref.number('By', 1, { min: 0, max: 10, step: 1 }) });

function widen(doc: Doc, history: History): Action {
  return {
    id: 'widen',
    label: 'Widen',
    params: WIDEN_PARAMS,
    invoker: {
      timing: 'immediate',
      run: (_deps, params) => {
        const by = typeof params?.by === 'number' ? params.by : 1;
        doc.ranOn.push(doc.selected);
        if (by === 0) return undefined;
        if (by === 7) throw new Error('refused');
        if (by === 9) return 'pass';
        history.applyOps([setWidth(doc, doc.width + by)], 'Widen');
        doc.selected = ['result'];
        return undefined;
      },
    },
  };
}

function setup(options?: CreateHistoryOptions) {
  const doc: Doc = { width: 10, selected: ['a', 'b'], ranOn: [] };
  const history = createHistory(doc, options);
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
    registry!.register(widen(doc, history));
  });
  const store = lastOperationOf(registry)!;
  return { doc, history, registry: registry!, store, deps: deps! };
}

describe('the last operation', () => {
  it('ends when the input scope it ran in unmounts', () => {
    const doc: Doc = { width: 10, selected: [], ranOn: [] };
    const history = createHistory(doc);
    let root: ActionsRegistry | null = null;
    let scoped: ActionsRegistry | null = null;
    let deps: DepRegistry | null = null;
    function Root() { root = useActionsRegistry(); return null; }
    function Scoped() { scoped = useActionsRegistry(); deps = useDepRegistry(); return null; }
    const tree = (open: boolean) => (
      <DepRegistryProvider><ActionsProvider><Root />{open ? <InputScope><Scoped /></InputScope> : null}</ActionsProvider></DepRegistryProvider>
    );
    const view = render(tree(true));
    act(() => {
      deps!.register('history' as DepName, () => history as never);
      root!.register(widen(doc, history));
    });
    act(() => { scoped!.trigger(dynamicActionId('widen'), { by: 3 }); });
    const store = lastOperationOf(root)!;
    expect(store.get()).toMatchObject({ id: 'widen' });
    view.rerender(tree(false));
    expect(store.get()).toBeNull();
  });

  it('ends when the ActionsProvider it ran under unmounts', () => {
    const doc: Doc = { width: 10, selected: [], ranOn: [] };
    const history = createHistory(doc);
    let registry: ActionsRegistry | null = null;
    let deps: DepRegistry | null = null;
    function Grab() { registry = useActionsRegistry(); deps = useDepRegistry(); return null; }
    const view = render(<DepRegistryProvider><ActionsProvider><Grab /></ActionsProvider></DepRegistryProvider>);
    act(() => {
      deps!.register('history' as DepName, () => history as never);
      registry!.register(widen(doc, history));
    });
    act(() => { registry!.trigger(dynamicActionId('widen'), { by: 3 }); });
    const store = lastOperationOf(registry)!;
    expect(store.get()).toMatchObject({ id: 'widen' });
    view.unmount();
    expect(store.get()).toBeNull();
  });

  it('holds a run of an action with params that committed one entry, at the values it used', () => {
    const { registry, store } = setup();
    expect(store.get()).toBeNull();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    expect(store.get()).toMatchObject({ id: 'widen', label: 'Widen', schema: WIDEN_PARAMS, values: { by: 3 } });
  });

  it.each([false, true])('holds a command committed from an observer, in a journal: %s', (inJournal) => {
    const { doc, history, registry, store } = setup();
    const stack = inJournal ? history.beginJournal({ label: 'Journal' }) : history;
    const action = widen(doc, history);
    act(() => {
      registry.register({ ...action, invoker: {
        timing: 'immediate',
        run(_deps, params) {
          stack.applyOps([setWidth(doc, Number(params?.by))], 'Observed command');
        },
      } });
      const off = stack.observe(() => {
        off();
        registry.trigger(dynamicActionId('widen'), { by: 5 });
      });
      stack.applyOps([setWidth(doc, 20)], 'Previous edit');
    });
    expect(store.get()?.values).toEqual({ by: 5 });
    expect(doc.width).toBe(5);
  });

  it('keeps a command\'s run when the active tool changes', () => {
    const { registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { actionsNodeOf(registry)!.lastOperation.toolLeft('tool', [{}]); });
    expect(store.get()).toMatchObject({ id: 'widen', values: { by: 3 } });
  });

  it('holds a run the dispatcher makes, through the listed action', () => {
    const { registry, store } = setup();
    const invoker = registry.list().find((a) => a.id === 'widen')!.invoker;
    if (invoker?.timing !== 'immediate') throw new Error('timing');
    act(() => { invoker.run({}, { by: 2, world: { x: 1, y: 1 } }); });
    expect(store.get()?.values).toEqual({ by: 2 });
  });

  it('fills a param the run was not given from its default', () => {
    const { registry, store } = setup();
    act(() => { registry.trigger('widen'); });
    expect(store.get()?.values).toEqual({ by: 1 });
  });

  it('holds nothing for a run that committed no entry', () => {
    const { registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 0 }); });
    expect(store.get()).toBeNull();
  });

  it('adjusts in place, leaving one undo entry, rerun on the selection it started from', () => {
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    expect(doc.width).toBe(13);
    expect(doc.selected).toEqual(['result']);
    act(() => { expect(store.adjust({ by: 5 })).toBe(true); });
    expect(doc.width).toBe(15);
    expect(history.undoDepth()).toBe(1);
    expect(history.redoDepth()).toBe(0);
    expect(store.get()?.values).toEqual({ by: 5 });
    act(() => { store.adjust({ by: 2 }); });
    expect(doc.width).toBe(12);
    expect(history.undoDepth()).toBe(1);
    expect(doc.ranOn).toEqual([['a', 'b'], ['a', 'b'], ['a', 'b']]);
    expect(store.get()).not.toBeNull();
    act(() => { history.undo(); });
    expect(doc.width).toBe(10);
    expect(history.undoDepth()).toBe(0);
  });

  it('keeps the operation through an adjustment that commits nothing, and the next one reruns it', () => {
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { store.adjust({ by: 0 }); });
    expect(doc.width).toBe(10);
    expect(history.undoDepth()).toBe(0);
    expect(history.canRedo()).toBe(false);
    expect(store.get()?.values).toEqual({ by: 0 });
    act(() => { store.adjust({ by: 4 }); });
    expect(doc.width).toBe(14);
    expect(history.undoDepth()).toBe(1);
  });

  it('leaves the operation as it was when its rerun throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { expect(store.adjust({ by: 7 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(doc.selected).toEqual(['result']);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toBeNull();
    expect(registry.paramsOf('widen')).toEqual({});
    error.mockRestore();
  });

  it.each(['passes', 'throws', 'nested'] as const)('cancels suspended journals when a replay %s', (mode) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { doc, history, registry, store } = setup();
    let rerun = false;
    let opened: ReturnType<NonNullable<History['beginJournal']>> | undefined;
    const action = widen(doc, history);
    const original = action.invoker;
    if (original?.timing !== 'immediate') throw new Error('timing');
    act(() => { registry.register({ ...action, invoker: {
      timing: 'immediate',
      run(deps, params) {
        if (!rerun) return original.run(deps, params);
        opened = history.beginJournal({ label: 'Tentative' });
        const target = mode === 'nested' ? opened.beginJournal({ label: 'Nested' }) : opened;
        target.applyOps([setWidth(doc, 42)], 'Tentative');
        target.suspend();
        if (target !== opened) opened.suspend();
        if (mode === 'throws') throw new Error('refused');
        return 'pass';
      },
    } }); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    rerun = true;
    act(() => { expect(store.adjust({ by: 4 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(() => history.resumeJournal(opened!)).toThrow();
    expect(history.undoDepth()).toBe(1);
    error.mockRestore();
  });

  it("leaves the operation as it was when its rerun passes", () => {
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { expect(store.adjust({ by: 9 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toBeNull();
  });

  it("leaves the operation as it was when the action's eligible rule refuses the rerun", () => {
    const { doc, history, registry, store } = setup();
    let allowed = true;
    const ctx = (): RuleCtx => buildRuleCtx({
      focused: true, selection: [], multiActive: false,
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      action: { kind: null, id: null }, hover: null, mode: 'free-transform',
      allowedCapabilities: new Set(allowed ? ['scene.edit'] : []),
    });
    act(() => {
      actionsNodeOf(registry)!.registry.register({ ...widen(doc, history), eligible: { capability: 'scene.edit' } });
    });
    const deps = (actionsNodeOf(registry) as unknown as { deps(): DepRegistry }).deps();
    act(() => { deps.register('ruleCtx', () => ctx); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    allowed = false;
    act(() => { expect(store.adjust({ by: 5 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(history.undoDepth()).toBe(1);
    expect(store.get()).toBeNull();
  });

  it('lets go of an adjustment that committed more than one entry, rather than stacking the next on it', () => {
    const { doc, history, registry, store } = setup();
    const twice: Action = {
      ...widen(doc, history),
      id: 'widenTwice',
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const by = typeof params?.by === 'number' ? params.by : 1;
          history.applyOps([setWidth(doc, doc.width + by)], 'Widen');
          if (by < 5) return;
          history.seal();
          history.applyOps([setWidth(doc, doc.width + by)], 'Widen');
        },
      },
    };
    act(() => { registry.register(twice); });
    act(() => { registry.trigger(dynamicActionId('widenTwice'), { by: 3 }); });
    act(() => { store.adjust({ by: 5 }); });
    expect(doc.width).toBe(20);
    expect(store.get()).toBeNull();
    act(() => { expect(store.adjust({ by: 2 })).toBe(false); });
    expect(doc.width).toBe(20);
  });

  it('makes the values used the action\'s params for its next run', () => {
    const { doc, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { store.adjust({ by: 4 }); });
    act(() => { store.dismiss(); });
    act(() => { registry.trigger('widen'); });
    expect(doc.width).toBe(18);
    expect(registry.paramsOf('widen')).toEqual({ by: 4 });
  });

  it('sets no session params for a run nothing adjusted, so an under tuning read later still reaches the next run', () => {
    const { doc, registry } = setup();
    const tool = { by: 2 };
    act(() => { registry.tune('widen', { under: true, params: () => ({ by: tool.by }) }); });
    act(() => { registry.trigger('widen'); });
    expect(doc.width).toBe(12);
    tool.by = 5;
    act(() => { registry.trigger('widen'); });
    expect(doc.width).toBe(17);
    expect(registry.paramsOf('widen')).toEqual({ by: 5 });
  });

  it('lets a tuning win over the session params', () => {
    const { registry } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { registry.tune('widen', { params: { by: 7 } }); });
    expect(registry.paramsOf('widen')).toEqual({ by: 7 });
  });

  it.each([
    ['another entry', (h: History, doc: Doc) => h.applyOps([setWidth(doc, 99)], 'Other')],
    ['an undo', (h: History) => h.undo()],
  ])('clears on %s', (_, step) => {
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { step(history, doc); });
    expect(store.get()).toBeNull();
    expect(store.adjust({ by: 1 })).toBe(false);
  });

  it('lets go of the operation, editing neither history, once its scope is handed another history', () => {
    const { doc, history, registry, store, deps } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 2 }); });
    const next = createHistory(doc);
    act(() => { deps.register('history' as DepName, () => next as never); });
    act(() => { expect(store.adjust({ by: 5 })).toBe(false); });
    expect(store.get()).toBeNull();
    expect(doc.width).toBe(12);
    expect(history.undoDepth()).toBe(1);
    expect(next.undoDepth()).toBe(0);
  });

  it('tells its listeners of an adjustment that landed though a tuning keeping its params throws', () => {
    const { doc, registry, store } = setup();
    act(() => { registry.tune('widen', { keep: () => { throw new Error('storage full'); } }); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 2 }); });
    const heard = vi.fn();
    store.subscribe(heard);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => { expect(store.adjust({ by: 4 })).toBe(true); });
    error.mockRestore();
    expect(doc.width).toBe(14);
    expect(store.get()?.values).toEqual({ by: 4 });
    expect(heard).toHaveBeenCalled();
  });

  it('replaces the entry in place in a branching history, keeping no superseded value as a branch', () => {
    const { doc, history, registry, store } = setup({ branching: true });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 2 }); });
    for (const by of [3, 4, 0, 5]) act(() => { store.adjust({ by }); });
    expect(doc.width).toBe(15);
    expect(history.undoDepth()).toBe(1);
    act(() => { history.undo(); });
    expect(history.branches().map((b) => b.current)).toEqual([true]);
  });

  it('clears on a redo', () => {
    const { history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { history.undo(); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 2 }); });
    act(() => { history.undo(); history.redo(); });
    expect(store.get()).toBeNull();
  });

  it('takes the form a function answers for the run, and holds nothing for a run it answers none for', () => {
    const { doc, history, registry, store } = setup();
    const byKind: Action = {
      ...widen(doc, history),
      id: 'widenBy',
      params: (p) => (p.kind === 'shown' ? WIDEN_PARAMS : null),
    };
    act(() => { registry.register(byKind); });
    act(() => { registry.trigger(dynamicActionId('widenBy'), { kind: 'hidden', by: 2 }); });
    expect(store.get()).toBeNull();
    act(() => { registry.trigger(dynamicActionId('widenBy'), { kind: 'shown', by: 2 }); });
    expect(store.get()).toMatchObject({ id: 'widenBy', schema: WIDEN_PARAMS, values: { by: 2 } });
    act(() => { store.adjust({ by: 4 }); });
    expect(doc.width).toBe(16);
  });

  it('continues keeping values after a tuning throws and declines a reentrant adjustment', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { registry, store, history, doc } = setup();
    const kept = vi.fn();
    const nested = vi.fn();
    let saving = false;
    act(() => {
      registry.tune('widen', { bindKeep: () => () => { throw new Error('bound writer'); } });
      registry.tune('widen', { keep: () => { throw new Error('writer'); } });
      registry.tune('widen', { keep(params) {
        kept(params);
        if (saving) return;
        saving = true;
        nested(store.adjust({ by: 6 }));
      } });
      registry.trigger(dynamicActionId('widen'), { by: 3 });
      expect(store.adjust({ by: 4 })).toBe(true);
    });
    expect(kept).toHaveBeenCalledExactlyOnceWith({ by: 4 });
    expect(nested).toHaveBeenCalledExactlyOnceWith(false);
    expect(history.undoDepth()).toBe(1);
    expect(doc.width).toBe(14);
    expect(store.get()?.values).toEqual({ by: 4 });
    error.mockRestore();
  });

  it('draws a tuning’s form beside the action’s own, and hands its values back to the tuning', () => {
    const { doc, registry, store } = setup();
    const kept: Readonly<Record<string, unknown>>[] = [];
    const tint = pref.group('Tool', { tint: pref.number('Tint', 0, { min: 0, max: 9 }), by: pref.number('By', 9) }, { as: 'bar' });
    let live = true;
    act(() => {
      registry.tune('widen', { under: true, params: () => ({ tint: 2 }), form: () => (live ? tint : null), keep: (p) => { kept.push(p); } });
    });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    const op = store.get()!;
    expect(op.label).toBe('Widen');
    expect(op.schema.as).toBeUndefined();
    expect(Object.keys(op.schema.children)).toEqual(['tint', 'by']);
    expect(op.schema.children.by).toBe(WIDEN_PARAMS.children.by);
    expect(op.values).toEqual({ tint: 2, by: 3 });
    act(() => { store.adjust({ tint: 5 }); });
    expect(kept.at(-1)).toEqual({ tint: 5 });
    expect(doc.width).toBe(13);
    live = false;
    act(() => { store.dismiss(); registry.trigger(dynamicActionId('widen'), { by: 1 }); });
    expect(Object.keys(store.get()!.schema.children)).toEqual(['by']);
  });

  it('hands a panel change to the keep bound as its run was held, whatever ran or was tuned since', () => {
    const { registry, store } = setup();
    const kept: Readonly<Record<string, unknown>>[] = [];
    let owner = 'a';
    const tuning = { bindKeep: () => { const bound = owner; return (p: Readonly<Record<string, unknown>>) => { kept.push({ owner: bound, ...p }); }; } };
    let release = () => {};
    act(() => { release = registry.tune('widen', tuning); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    // A later run under another owner that commits nothing, so the panel still holds the first.
    owner = 'b';
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 0 }); });
    act(() => { store.adjust({ by: 4 }); });
    expect(kept.at(-1)).toEqual({ owner: 'a', by: 4 });
    // The tuning made again, as a refreshed tool set makes it.
    act(() => { release(); registry.tune('widen', { ...tuning }); });
    act(() => { store.adjust({ by: 5 }); });
    expect(kept.at(-1)).toMatchObject({ owner: 'a', by: 5 });
  });

  it('reruns a command at the params its run resolved, not at what a tuning gives now', () => {
    const { doc, history, registry, store } = setup();
    const seen: unknown[] = [];
    const base = widen(doc, history);
    const run = base.invoker!.timing === 'immediate' ? base.invoker!.run : () => undefined;
    let style: { color: string; opacity?: number } = { color: 'red' };
    act(() => {
      registry.register({ ...base, id: 'widenAlong', invoker: { timing: 'immediate', run: (d, p) => { seen.push(p); return run(d, p); } } });
      registry.tune(dynamicActionId('widenAlong'), { params: () => ({ style }) });
    });
    act(() => { registry.trigger(dynamicActionId('widenAlong'), { by: 2 }); });
    style = { color: 'blue', opacity: 0.5 };
    act(() => { store.adjust({ by: 4 }); });
    expect(seen.at(-1)).toMatchObject({ by: 4 });
    expect(seen.at(-1)).toHaveProperty('style', { color: 'red' });
  });

  it('stores no session params for an action a tuning keeps them for, so none surface once it is gone', () => {
    const { registry, store } = setup();
    let release = () => {};
    act(() => { release = registry.tune('widen', { keep: () => {} }); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { store.adjust({ by: 5 }); });
    act(() => { release(); });
    expect(registry.paramsOf('widen')).toEqual({});
  });

  it('keeps a run of an action that declares no params once a tuning gives it a form', () => {
    const { doc, history, registry, store } = setup();
    const { params: _none, ...bare } = widen(doc, history);
    act(() => {
      registry.register({ ...bare, id: 'bare' });
      registry.tune('bare', { form: WIDEN_PARAMS });
    });
    act(() => { registry.trigger(dynamicActionId('bare'), { by: 2 }); });
    expect(store.get()).toMatchObject({ id: 'bare', label: 'Widen', values: { by: 2 } });
  });

  it('leaves the operation in place, and lets go of it, when its action can no longer run', () => {
    const { doc, history, registry, store } = setup();
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { registry.unregister('widen'); });
    act(() => { expect(store.adjust({ by: 5 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(doc.selected).toEqual(['result']);
    expect(history.undoDepth()).toBe(1);
    expect(history.redoDepth()).toBe(0);
    expect(store.get()).toBeNull();
  });

  it('leaves the operation in place when its action now refuses to run', () => {
    const { doc, history, registry, store } = setup();
    let open = true;
    act(() => { registry.register({ ...widen(doc, history), enabled: () => (open ? true : 'not now') }); });
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    open = false;
    act(() => { expect(store.adjust({ by: 5 })).toBe(false); });
    expect(doc.width).toBe(13);
    expect(history.undoDepth()).toBe(1);
    expect(history.redoDepth()).toBe(0);
    expect(store.get()).toBeNull();
  });

  it('clears on dismiss and tells its listeners', () => {
    const { registry, store } = setup();
    const heard = vi.fn();
    store.subscribe(heard);
    act(() => { registry.trigger(dynamicActionId('widen'), { by: 3 }); });
    act(() => { store.dismiss(); });
    expect(store.get()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
