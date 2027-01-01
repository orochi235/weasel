import { describe, expect, it, vi } from 'vitest';
import { ActionsNode } from './ActionsProvider';
import { dynamicActionId } from './actionIds';
import { ActionDisabledReason, type Action } from './action';
import { resolveParams } from './bindingOpts';
import { createDepRegistry } from './depNode';
import type { DepName } from '../../index';
import { createDispatcher } from '../dispatcher/dispatcher';

describe('ActionsRegistry.begin', () => {
  it('starts the action it resolved, not the one the dispatcher’s scope holds at that id', () => {
    const root = new ActionsNode(null, true, () => null);
    root.registry.setDispatcher(createDispatcher({ getAction: (id) => root.registry.list().find((a) => a.id === id) }));
    const outer = vi.fn(() => ({ onEnd: () => {} }));
    root.registry.register({ id: 'test.scrub', label: 'Scrub', invoker: { timing: 'ongoing', start: outer } });
    const child = new ActionsNode(root, false, () => null);
    child.mount();
    const sibling = new ActionsNode(root, false, () => null);
    sibling.mount();
    sibling.activate();
    const inner = vi.fn(() => ({ onEnd: () => {} }));
    child.registry.register({ id: 'test.scrub', label: 'Scrub here', invoker: { timing: 'ongoing', start: inner } });
    expect(child.registry.begin(dynamicActionId('test.scrub'))).not.toBeNull();
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});

describe('ActionsRegistry.begin under a tuning', () => {
  it('hands the tuning’s params to a start and an update that carry none', () => {
    const node = new ActionsNode(null, true, () => null);
    node.registry.setDispatcher(createDispatcher({ getAction: (id) => node.registry.list().find((a) => a.id === id) }));
    const seen: unknown[] = [];
    node.registry.register({
      id: 'test.opacity', label: 'Opacity',
      invoker: { timing: 'ongoing', start: (ctx) => { seen.push(ctx.params); return { onMove: (m) => { seen.push(m.params); }, onEnd: () => {} }; } },
    });
    node.registry.tune(dynamicActionId('test.opacity'), { params: { step: 0.1 } });
    const control = node.registry.begin(dynamicActionId('test.opacity'))!;
    control.update();
    control.update({ value: 2 });
    expect(seen).toEqual([{ step: 0.1 }, { step: 0.1 }, { step: 0.1, value: 2 }]);
  });
});

describe('ActionsRegistry.begin over a handle in flight', () => {
  it('refuses a second start the first handle’s commit leaves unavailable', () => {
    const node = new ActionsNode(null, true, () => null);
    node.registry.setDispatcher(createDispatcher({ getAction: (id) => node.registry.list().find((a) => a.id === id) }));
    let selected = 1;
    const start = vi.fn(() => ({ onEnd: (_ctx: unknown, reason: string) => { if (reason === 'commit') selected = 0; } }));
    node.registry.register({
      id: 'test.consume', label: 'Consume', enabled: () => (selected > 0 ? true : ActionDisabledReason.SelectionRequired), invoker: { timing: 'ongoing', start },
    });
    expect(node.registry.begin(dynamicActionId('test.consume'))).not.toBeNull();
    expect(node.registry.begin(dynamicActionId('test.consume'))).toBeNull();
    expect(selected).toBe(0);
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe('ActionsRegistry.begin after the first handle’s commit changes what it would start', () => {
  const id = dynamicActionId('test.edit');
  const setup = () => {
    const deps = createDepRegistry();
    const node = new ActionsNode(null, true, () => deps);
    node.registry.setDispatcher(createDispatcher());
    let committed = (): void => {};
    const started: unknown[] = [];
    const ended: unknown[] = [];
    const editing = (label: string, dep: DepName): Action => ({
      id, label, requires: [dep],
      invoker: {
        timing: 'ongoing',
        start: (ctx) => {
          started.push([label, ctx.deps[dep]]);
          return {
            onMove: () => { started.push([`${label} moved`, ctx.deps[dep]]); },
            onEnd: (end, reason) => {
              if (reason === 'commit') {
                ended.push(end.deps[dep]);
                committed();
              }
            },
          };
        },
      },
    });
    const one = 'one' as DepName;
    deps.register(one, () => 1 as never);
    node.registry.register(editing('First', one));
    const onCommit = (fn: () => void) => { committed = () => { committed = () => {}; fn(); }; };
    return { deps, registry: node.registry, started, ended, editing, one, onCommit };
  };

  it('starts nothing once the commit mutes the action', () => {
    const r = setup();
    r.registry.begin(id);
    r.onCommit(() => { r.registry.mute(id); });
    expect(r.registry.begin(id)).toBeNull();
    expect(r.started).toHaveLength(1);
  });

  it('starts the replacement the commit registered, with the deps it requires', () => {
    const r = setup();
    const two = 'two' as DepName;
    r.deps.register(two, () => 2 as never);
    r.registry.begin(id);
    r.onCommit(() => { r.registry.register(r.editing('Second', two)); });
    r.registry.begin(id)!.update();
    expect(r.started).toEqual([['First', 1], ['Second', 2], ['Second moved', 2]]);
  });

  it('starts with the dep value the commit left', () => {
    const r = setup();
    r.registry.begin(id);
    r.onCommit(() => { r.deps.register(r.one, () => 10 as never); });
    r.registry.begin(id);
    expect(r.started).toEqual([['First', 1], ['First', 10]]);
    r.registry.begin(id);
    expect(r.ended).toEqual([1, 10]);
  });

  it('starts on the scope the commit made active, through its dispatcher', () => {
    const root = new ActionsNode(null, true, () => null);
    const scope = (name: string, onCommit: () => void) => {
      const node = new ActionsNode(root, false, () => null);
      node.mount();
      const dispatcher = createDispatcher();
      node.registry.setDispatcher(dispatcher);
      node.registry.register({ id, label: name, invoker: { timing: 'ongoing', start: () => ({ kind: name, onEnd: onCommit }) } });
      return { node, dispatcher };
    };
    const b = scope('b', () => {});
    const a = scope('a', () => { b.node.activate(); });
    a.node.activate();
    root.registry.begin(id);
    expect(root.registry.begin(id)?.active).toBe(true);
    expect(a.dispatcher.inFlight().size).toBe(0);
    expect(b.dispatcher.getActiveAction().kind).toBe('b');
  });
});

it('shares one tuning read between admission and an imperative invocation', () => {
  const node = new ActionsNode(null, true, () => createDepRegistry());
  node.registry.setDispatcher(createDispatcher());
  const id = dynamicActionId('test.snapshot');
  let value = 0;
  const tune = () => ({ value: ++value });
  const seen: unknown[] = [];
  const enabled: Action['enabled'] = (_deps, _point, _carried, params) => {
    seen.push(params?.value);
    return true;
  };
  node.registry.register({
    id, label: 'Snapshot', enabled,
    preview: (_deps, params) => { seen.push(params?.value); },
    invoker: { timing: 'immediate', run: (_deps, params) => { seen.push(params?.value); } },
  });
  node.registry.tune(id, { params: tune });
  expect(node.registry.trigger(id)).toBe(true);
  node.registry.preview(id)();
  node.registry.register({
    id, label: 'Snapshot', enabled,
    invoker: { timing: 'ongoing', start: (ctx, opts) => {
      seen.push(ctx.params?.value, resolveParams(opts?.params)?.value);
      return { onMove() { seen.push(resolveParams(opts?.params)?.value); } };
    } },
  });
  const control = node.registry.begin(id);
  expect(control).not.toBeNull();
  expect(seen).toEqual([1, 1, 2, 2, 3, 3, 3]);
  control?.update();
  expect(seen.at(-1)).toBeGreaterThan(3);
});

it('diagnoses undeclared deps for standalone trigger, preview, and begin', () => {
  const node = new ActionsNode(null, true, () => null);
  node.registry.setDispatcher(createDispatcher());
  const id = dynamicActionId('test.deps');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const read: NonNullable<Action['preview']> = (deps) => { void deps.activeTool; };
  try {
    const off = node.registry.register({
      id, label: 'Deps', preview: read,
      invoker: { timing: 'immediate', run: (deps) => { read(deps); } },
    });
    expect(node.registry.trigger(id)).toBe(false);
    node.registry.preview(id)();
    off();
    node.registry.register({
      id, label: 'Deps',
      invoker: { timing: 'ongoing', start: (ctx) => { read(ctx.deps); return {}; } },
    });
    expect(node.registry.begin(id)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('did not declare it'));
  } finally {
    warn.mockRestore();
    error.mockRestore();
  }
});
