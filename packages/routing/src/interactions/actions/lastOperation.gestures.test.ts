/** Gestures kept as the last operation, driven through a dispatcher and adjusted, over a real history. */
import { describe, expect, it, vi } from 'vitest';
import { createHistory, type CreateHistoryOptions, type Op } from '@weasel-js/history';
import { pref } from '@weasel-js/prefs-schema';
import { createDispatcher } from '../dispatcher/dispatcher';
import type { InputEvent } from '../dispatcher/routes/matcher';
import { makeCtx } from '../dispatcher/testing/dispatcherStubs';
import type { Action } from './action';
import { ActionsNode } from './ActionsProvider';
import { createDepRegistry } from './depNode';
import type { DepName } from './depRegistry';
import type { OngoingHandle } from './invoker';

const NO_MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const PARAMS = pref.group('Grow', { by: pref.number('By', 1, { min: 0, max: 10, step: 1 }) });
const byOf = (p: Record<string, unknown> | undefined): number => (typeof p?.by === 'number' ? p.by : 1);

function setup(options: CreateHistoryOptions = {}) {
  const doc = { width: 0 };
  const history = createHistory(doc, options);
  const deps = createDepRegistry();
  deps.register('history' as DepName, () => history as never);
  const node = new ActionsNode(null, true, () => deps);
  const dispatcher = createDispatcher();
  const grow = (by: number): void => {
    const op = (d: number): Op => ({ apply: () => { doc.width += d; }, invert: () => op(-d) });
    (history.activeJournal?.() ?? history).applyOps([op(by)], 'Grow');
  };
  const send = (event: object, routedDeps = deps): void => {
    dispatcher.handleInput({ ...NO_MODS, ...event } as InputEvent, makeCtx({ actions: node.registry, depRegistry: routedDeps, viewId: 'view' }));
  };
  return { doc, history, node, registry: node.registry, grow, send };
}

/** An action held on K, whose release grows the document by its `by`. */
const heldGrow = (grow: (by: number) => void, over: Partial<Action> = {}, handle: OngoingHandle = {}): Action => ({
  id: 'grow', label: 'Grow', params: PARAMS,
  defaultBinding: { kind: 'keyHeld', key: 'k' },
  invoker: {
    timing: 'ongoing', replays: true,
    start: () => ({ onEnd: (_c, reason) => { if (reason === 'commit') grow(1); }, replay: (p) => { grow(byOf(p)); }, ...handle }),
  },
  ...over,
});

const hold = (send: (event: object) => void): void => {
  send({ kind: 'keyHeld', phase: 'down', key: 'k' });
  send({ kind: 'keyHeld', phase: 'up', key: 'k' });
};

describe('keeping an operation under a history limit', () => {
  it.each([[0, false], [1, true]])('with a limit of %i, holds a command and a gesture only when the entry is still there', (historyLimit, held) => {
    const { node, registry, grow, send } = setup({ historyLimit });
    registry.register(heldGrow(grow));
    hold(send);
    expect(node.lastOperation.get() !== null).toBe(held);
    registry.register({ id: 'grow.now', label: 'Grow now', params: PARAMS, invoker: { timing: 'immediate', run: () => { grow(1); } } });
    registry.trigger('grow.now');
    expect(node.lastOperation.get()?.id === 'grow.now').toBe(held);
  });
});

describe('adjusting a gesture', () => {
  it.each(['drop', 'paste'] as const)('keeps the %s items for ongoing and immediate replay gates', (kind) => {
    const { doc, node, registry, grow, send } = setup();
    const enabled: Action['enabled'] = (_deps, _at, carried) => carried?.items.some((item) => item.mime === 'image/png') ? true : 'not-applicable';
    const event = { kind, x: 4, y: 5, items: [{ kind: 'file', mime: 'image/png', file: new File(['x'], 'x.png') }] };
    const binding = { kind };
    const release = registry.register(heldGrow(grow, { defaultBinding: binding, enabled }));
    send(event);
    expect(node.lastOperation.adjust({ by: 4 })).toBe(true);
    expect(doc.width).toBe(4);
    release();
    registry.register({
      id: 'grow', label: 'Grow', params: PARAMS, defaultBinding: binding, enabled,
      invoker: { timing: 'immediate', run: (_deps, params) => { grow(byOf(params)); } },
    });
    send(event);
    expect(node.lastOperation.adjust({ by: 3 })).toBe(true);
    expect(doc.width).toBe(7);
  });

  it('gates an adjusted double-click at the press position', () => {
    const { doc, node, registry, grow, send } = setup();
    registry.register({
      id: 'grow', label: 'Grow', params: PARAMS, defaultBinding: { kind: 'doubleClick' },
      enabled: (_deps, point) => point?.x === 3 ? true : 'not-applicable',
      invoker: { timing: 'immediate', run: (_deps, params) => { grow(byOf(params)); } },
    });
    send({ kind: 'doubleclick', x: 5, y: 5, pressX: 3, pressY: 5 });
    expect(node.lastOperation.adjust({ by: 4 })).toBe(true);
    expect(doc.width).toBe(4);
  });

  it('reads the view’s history and rechecks its live dependency during adjustment', () => {
    const { node, registry, history, send } = setup();
    const viewHistory = createHistory({});
    const viewDeps = createDepRegistry();
    const historyName = 'history' as DepName;
    let allowed = true;
    viewDeps.register(historyName, () => viewHistory as never);
    const noop: Op = { apply: () => {}, invert: () => noop };
    registry.register(heldGrow(() => { viewHistory.applyOps([noop], 'Grow'); }, {
      requires: [historyName],
      enabled: (deps) => allowed && deps?.history === viewHistory ? true : 'not-applicable',
    }));
    hold((event) => { send(event, viewDeps); });
    expect(history.undoDepth()).toBe(0);
    expect(node.lastOperation.get()?.id).toBe('grow');
    expect(node.lastOperation.adjust({ by: 4 })).toBe(true);
    allowed = false;
    expect(node.lastOperation.adjust({ by: 5 })).toBe(false);
    expect(viewHistory.undoDepth()).toBe(1);
  });

  it('asks a held key again with no point, as its press was', () => {
    const { doc, node, registry, grow, send } = setup();
    registry.register(heldGrow(grow, { enabled: (_d, at) => (at ? 'not under a pointer' : true) }));
    hold(send);
    expect(node.lastOperation.adjust({ by: 5 })).toBe(true);
    expect(doc.width).toBe(5);
  });

  it.each([
    ['the history', 1], ['an open journal', 1], ['the history, two deep', 2], ['an open journal, two deep', 2],
  ])('puts the edit back when its rerun throws inside a journal it opened over %s', (over, deep) => {
    const { doc, history, node, registry, grow, send } = setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const outer = over.startsWith('an open journal') ? history.beginJournal({ label: 'Session' }) : null;
    registry.register(heldGrow(grow, {}, {
      replay: () => {
        for (let i = 0; i < deep; i++) {
          const open = history.activeJournal?.();
          (open ?? history).beginJournal({ label: 'Grow' });
          grow(7);
        }
        throw new Error('no');
      },
    }));
    hold(send);
    expect(node.lastOperation.adjust({ by: 5 })).toBe(false);
    expect(doc.width).toBe(1);
    expect(history.activeJournal?.() ?? null).toBe(outer);
    expect((outer ?? history).entries().undo).toHaveLength(1);
    error.mockRestore();
  });

  it("shows and replays the params its commit ran with, though the commit moved the binding's on to the next run", () => {
    const { node, registry, grow, send } = setup();
    let next = 3;
    const replayed: unknown[] = [];
    registry.register(heldGrow(grow, { defaultBinding: [{ spec: { kind: 'keyHeld', key: 'k' }, opts: { params: () => ({ by: next, seed: next }) } }] }, {
      onEnd: () => { grow(next++); },
      replay: (p) => { replayed.push(p); grow(byOf(p)); },
    }));
    hold(send);
    expect(node.lastOperation.get()?.values).toEqual({ by: 3 });
    node.lastOperation.adjust({ by: 5 });
    expect(replayed).toEqual([{ by: 5, seed: 3 }]);
  });

  it('holds one whose entry its own wheel hook pushed, which still claims the wheel', () => {
    const { node, registry, grow, send } = setup();
    const zoom = vi.fn();
    registry.register({ id: 'zoom', label: 'Zoom', defaultBinding: { kind: 'wheel' }, invoker: { timing: 'immediate', run: zoom } });
    registry.register(heldGrow(grow, {}, { onWheel: () => { grow(2); return true; }, onEnd: () => {} }));
    send({ kind: 'keyHeld', phase: 'down', key: 'k' });
    send({ kind: 'wheel', deltaX: 0, deltaY: 1 });
    send({ kind: 'keyHeld', phase: 'up', key: 'k' });
    expect(node.lastOperation.get()?.id).toBe('grow');
    expect(zoom).not.toHaveBeenCalled();
  });

  it('leaves an edit whose action was replaced under its id since, but not one only retuned', () => {
    const { doc, history, node, registry, grow, send } = setup();
    registry.register(heldGrow(grow));
    hold(send);
    registry.tune('grow', { params: { by: 2 } });
    expect(node.lastOperation.adjust({ by: 5 })).toBe(true);
    registry.register({ id: 'grow', label: 'Another', invoker: { timing: 'immediate', run: () => {} } });
    expect(node.lastOperation.adjust({ by: 6 })).toBe(false);
    expect(doc.width).toBe(5);
    expect(history.undoDepth()).toBe(1);
    expect(node.lastOperation.get()).toBeNull();
  });
});
