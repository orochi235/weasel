/** A root's own actions keep their last operation through the active scope's deps, as the root's other reads do. */
import { describe, expect, it, vi } from 'vitest';
import { createHistory, type Op } from '@weasel-js/history';
import { pref } from '@weasel-js/prefs-schema';
import type { Action } from './action';
import { ActionsNode } from './ActionsProvider';
import { createDepRegistry } from './depNode';
import type { DepName } from './depRegistry';
import type { ImmediateInvoker } from './invoker';

const noop: Op = { apply: () => {}, invert: () => noop };

describe('the last operation of an action a root runs from its own list', () => {
  it('reads history from the active scope', () => {
    const history = createHistory({});
    const deps = createDepRegistry();
    deps.register('history' as DepName, () => history as never);
    const root = new ActionsNode(null, true, () => null);
    const canvas = new ActionsNode(root, false, () => deps);
    canvas.mount();
    canvas.activate();
    const widen: Action = {
      id: 'widen',
      label: 'Widen',
      params: pref.group('Widen', { by: pref.number('By', 1, { min: 0, max: 10, step: 1 }) }),
      invoker: { timing: 'immediate', run: () => { history.applyOps([noop], 'Widen'); } },
    };
    root.registry.register(widen);
    const childRun = vi.fn();
    canvas.registry.register({ ...widen, invoker: { timing: 'immediate', run: childRun } });
    const own = root.ownActions().find((a) => a.id === 'widen')!;
    (own.invoker as ImmediateInvoker).run({}, { by: 2 });
    expect(root.lastOperation.get()?.id).toBe('widen');
    expect(root.lastOperation.adjust({ by: 3 })).toBe(true);
    expect(childRun).not.toHaveBeenCalled();
  });
});
