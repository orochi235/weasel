import { describe, expect, it, vi } from 'vitest';
import { useEffect, type ReactNode } from 'react';
import { act, render } from '@testing-library/react';
import { ActionsProvider, DepRegistryProvider, InputScope, useActionsRegistry, useDepRegistry, useDepSource, type DepRegistry } from '@weasel-js/routing/react';
import type { Action, ActionsRegistry, DepSchema, SelectionApi, NodeId } from '@weasel-js/routing';
import { createScene } from 'core/scene/scene';
import type { Scene } from 'core/scene/types';
import type { Op } from '@weasel-js/history';
import { useActionSet, useStandardDeps } from './useActionSet';
import { createOperandList, type OperandsDep } from '../depTypes/operands';

type S = Scene<object, 'main'>;
const POSE = { x: 0, y: 0, width: 1, height: 1 };

function addOp(scene: S, id: NodeId): Op {
  return {
    label: 'add',
    apply: () => { scene.add({ id, kind: 'mark', layer: 'main', pose: POSE, data: {} }); },
    invert: () => ({ label: 'remove', apply: () => { scene.remove(id); }, invert: () => addOp(scene, id) }),
  };
}

function selectionOf(current: readonly string[]): SelectionApi {
  return { current } as unknown as SelectionApi;
}

function setup() {
  const scene: S = createScene<object, 'main'>({ systemLayers: [{ id: 'main' }] });
  let registry!: DepRegistry;
  function Probe({ selected }: { selected: readonly string[] }) {
    registry = useDepRegistry();
    useStandardDeps({ scene: scene as never, history: scene.history, selection: selectionOf(selected) });
    return null;
  }
  const view = (selected: readonly string[]) => <DepRegistryProvider><Probe selected={selected} /></DepRegistryProvider>;
  const none: readonly string[] = [];
  const utils = render(view(none));
  const heard: boolean[] = [];
  registry.subscribe!(() => { heard.push(scene.history.canRedo()); });
  return { scene, heard, none, rerender: (s: readonly string[]) => utils.rerender(view(s)), unmount: utils.unmount };
}

describe('useStandardDeps change notices', () => {
  it('says so when the scene changes, and stops when it unmounts', () => {
    const { scene, heard, unmount } = setup();
    act(() => { scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} }); });
    expect(heard.length).toBeGreaterThan(0);
    unmount();
    heard.length = 0;
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} });
    expect(heard).toEqual([]);
  });

  it('says so once the history has moved, so a reader sees the new undo and redo state', () => {
    const { scene, heard } = setup();
    act(() => { scene.history.apply(addOp(scene, 'n1' as NodeId)); });
    heard.length = 0;
    act(() => { scene.undo(); });
    expect(heard.at(-1)).toBe(true);
  });

  it('says so when the selection changes, and not for a render that keeps it', () => {
    const { heard, none, rerender } = setup();
    rerender(none);
    expect(heard).toEqual([]);
    rerender(['a']);
    expect(heard).toHaveLength(1);
  });

  it('says so when the scene, the history, or the ids the operands answer are replaced, and not for a fresh provider of the same ids', () => {
    const first: S = createScene<object, 'main'>({ systemLayers: [{ id: 'main' }] });
    const second: S = createScene<object, 'main'>({ systemLayers: [{ id: 'main' }] });
    const selection = selectionOf([]);
    let registry!: DepRegistry;
    type Given = { scene: S; history: S['history']; operands?: readonly string[] };
    function Probe({ scene, history, operands }: Given) {
      registry = useDepRegistry();
      useStandardDeps({
        scene: scene as never,
        history,
        selection,
        // A provider built inline, a fresh object each render.
        ...(operands ? { operands: { get: () => operands as readonly NodeId[], set: () => {} } } : {}),
      });
      return null;
    }
    const view = (g: Given) => <DepRegistryProvider><Probe {...g} /></DepRegistryProvider>;
    const utils = render(view({ scene: first, history: first.history }));
    let heard = 0;
    registry.subscribe!(() => { heard++; });
    const step = (g: Given): number => {
      heard = 0;
      utils.rerender(view(g));
      return heard;
    };
    expect(step({ scene: first, history: first.history, operands: ['a'] })).toBe(1);
    expect(step({ scene: first, history: first.history, operands: ['a'] })).toBe(0);
    expect(step({ scene: first, history: first.history, operands: ['b'] })).toBe(1);
    expect(step({ scene: second, history: first.history, operands: ['b'] })).toBe(1);
    expect(step({ scene: second, history: second.history, operands: ['b'] })).toBe(1);
    expect(step({ scene: second, history: second.history })).toBe(1);
    expect(step({ scene: second, history: second.history })).toBe(0);
  });
});

describe('useStandardDeps and an operand list that says when it changes', () => {
  it('tells the registry when the list is set with no render, and stops hearing a replaced list', () => {
    const first = createOperandList();
    const second = createOperandList();
    let registry!: DepRegistry;
    function Probe({ operands }: { operands: OperandsDep }) {
      registry = useDepRegistry();
      useStandardDeps({ operands });
      return null;
    }
    const view = (operands: OperandsDep) => <DepRegistryProvider><Probe operands={operands} /></DepRegistryProvider>;
    const utils = render(view(first));
    let heard = 0;
    registry.subscribe!(() => { heard++; });
    act(() => { first.set(['n1' as NodeId]); });
    expect(heard).toBe(1);
    act(() => { first.set(['n1' as NodeId]); });
    expect(heard).toBe(1);
    utils.rerender(view(second));
    heard = 0;
    act(() => { first.set(['n2' as NodeId]); });
    expect(heard).toBe(0);
    act(() => { second.set(['n3' as NodeId]); });
    expect(heard).toBe(1);
  });
});

describe('useStandardDeps sources', () => {
  it('read the source beneath for a key the caller left out', () => {
    const view = { x: 3 };
    const operands = ['n9'];
    let registry!: DepRegistry;
    function Earlier() {
      const reg = useDepRegistry();
      useEffect(() => {
        const offView = reg.register('view' as never, (() => view) as never);
        const offOperands = reg.register('operands' as never, (() => operands) as never);
        return () => { offView(); offOperands(); };
      }, [reg]);
      return null;
    }
    function Probe() {
      registry = useDepRegistry();
      useStandardDeps({ selection: selectionOf(['a']) });
      return <Earlier />;
    }
    render(<DepRegistryProvider><Probe /></DepRegistryProvider>);
    expect(registry.get('view' as never)).toBe(view);
    expect(registry.get('operands' as never)).toBe(operands);
  });
});

describe('useActionSet', () => {
  it('leaves out exactly the ids it is told to, whatever characters they hold', () => {
    const actions = ['a', 'b', 'a\u0000b'].map((id) => ({ id, label: id, kind: 'instant', run: () => {} }) as unknown as Action);
    let reg!: ActionsRegistry;
    function Probe() {
      reg = useActionsRegistry()!;
      useActionSet(actions, ['a\u0000b']);
      return null;
    }
    render(<DepRegistryProvider><ActionsProvider><Probe /></ActionsProvider></DepRegistryProvider>);
    expect(reg.list().map((a) => a.id).sort()).toEqual(['a', 'b']);
  });

  it('releases the actions it registered when a later one is rejected', () => {
    const make = (id: string) => ({ id, label: id, kind: 'instant', run: () => {} }) as unknown as Action;
    const actions = [make('a'), make('')];
    let reg!: ActionsRegistry;
    function Outer({ children }: { children: ReactNode }) {
      reg = useActionsRegistry()!;
      return <>{children}</>;
    }
    function Probe() {
      useActionSet(actions);
      return null;
    }
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => render(
        <DepRegistryProvider><ActionsProvider><Outer><Probe /></Outer></ActionsProvider></DepRegistryProvider>,
      )).toThrow(/may not be empty/);
    } finally {
      quiet.mockRestore();
    }
    expect(reg.list().map((a) => a.id)).toEqual([]);
  });

  it('registers a rebuilt action under the same id in place of the one it replaces', () => {
    const make = () => ({ id: 'a', label: 'a', kind: 'instant', run: () => {} }) as unknown as Action;
    const first = make();
    const second = make();
    let reg!: ActionsRegistry;
    function Probe({ actions }: { actions: readonly Action[] }) {
      reg = useActionsRegistry()!;
      useActionSet(actions);
      return null;
    }
    const view = (actions: readonly Action[]) => <DepRegistryProvider><ActionsProvider><Probe actions={actions} /></ActionsProvider></DepRegistryProvider>;
    const utils = render(view([first]));
    utils.rerender(view([second]));
    expect(reg.list()[0]).toBe(second);
  });

  it('leaves clipboard.pasteEvent out while another call has ingest registered, and back in once it goes', () => {
    const make = (id: string) => ({ id, label: id, kind: 'instant', run: () => {} }) as unknown as Action;
    const ingest = [make('ingest')];
    const custom = make('clipboard.pasteEvent');
    const paste = [make('clipboard.pasteEvent'), custom, make('other')];
    let reg!: ActionsRegistry;
    function Probe({ withIngest, ingestFirst }: { withIngest: boolean; ingestFirst: boolean }) {
      reg = useActionsRegistry()!;
      return (
        <>
          {ingestFirst && withIngest && <ActionSet actions={ingest} />}
          <ActionSet actions={paste} />
          {!ingestFirst && withIngest && <ActionSet actions={ingest} />}
        </>
      );
    }
    function ActionSet({ actions }: { actions: readonly Action[] }) {
      useActionSet(actions);
      return null;
    }
    const ids = () => reg.list().map((a) => a.id).sort();
    for (const ingestFirst of [true, false]) {
      const view = (withIngest: boolean) => (
        <DepRegistryProvider><ActionsProvider><Probe withIngest={withIngest} ingestFirst={ingestFirst} /></ActionsProvider></DepRegistryProvider>
      );
      const utils = render(view(true));
      expect(ids()).toEqual(['ingest', 'other']);
      utils.rerender(view(false));
      expect(ids()).toEqual(['clipboard.pasteEvent', 'other']);
      expect(reg.list().find((action) => action.id === custom.id)).toBe(custom);
      utils.rerender(view(true));
      expect(ids()).toEqual(['ingest', 'other']);
      utils.unmount();
    }
  });
});

describe('useActionSet yielding by scope', () => {
  const make = (id: string) => ({ id, label: id, kind: 'instant', run: () => {} }) as unknown as Action;
  const paste = [make('clipboard.pasteEvent')];
  const ingest = [make('ingest')];
  function ActionSet({ actions }: { actions: readonly Action[] }) {
    useActionSet(actions);
    return null;
  }
  function scopes() {
    const regs: Record<string, ActionsRegistry> = {};
    function Grab({ name }: { name: string }) {
      regs[name] = useActionsRegistry()!;
      return null;
    }
    return { regs, Grab };
  }

  it('keeps a scope\'s paste while an ingest is registered only in a scope below it, whichever is active', () => {
    const { regs, Grab } = scopes();
    render(
      <DepRegistryProvider><ActionsProvider>
        <Grab name="root" />
        <ActionSet actions={paste} />
        <InputScope><Grab name="a" /><ActionSet actions={ingest} /></InputScope>
        <InputScope><Grab name="b" /></InputScope>
      </ActionsProvider></DepRegistryProvider>,
    );
    for (const active of ['a', 'b', 'a']) {
      act(() => { regs[active]!.activate(); });
      expect(regs.root!.reflection!.has('clipboard.pasteEvent')).toBe(true);
    }
    expect(regs.b!.list().map((a) => a.id)).toContain('clipboard.pasteEvent');
  });

  it('leaves a scope\'s paste out while an enclosing scope has ingest registered', () => {
    const { regs, Grab } = scopes();
    render(
      <DepRegistryProvider><ActionsProvider>
        <ActionSet actions={ingest} />
        <InputScope><Grab name="a" /><ActionSet actions={paste} /></InputScope>
      </ActionsProvider></DepRegistryProvider>,
    );
    expect(regs.a!.reflection!.has('clipboard.pasteEvent')).toBe(false);
    expect(regs.a!.list().map((a) => a.id)).toEqual(['ingest']);
  });
});


it('tracks the list published by a child until that source is released', () => {
  const fallback = createOperandList();
  const first = createOperandList();
  const second = createOperandList();
  let registry!: DepRegistry;
  function Published({ list }: { list: OperandsDep }) {
    useDepSource('operands', () => list);
    return null;
  }
  function Parent({ list }: { list?: OperandsDep }) {
    registry = useDepRegistry();
    useStandardDeps({ selection: fallback as unknown as DepSchema['selection'] });
    return list && <Published list={list} />;
  }
  const view = (list?: OperandsDep) => <DepRegistryProvider><Parent {...(list ? { list } : {})} /></DepRegistryProvider>;
  const screen = render(view());
  screen.rerender(view(first));
  const changed = vi.fn();
  const stop = registry.subscribe!(changed);
  act(() => { first.set(['first' as NodeId]); });
  expect(changed).toHaveBeenCalledOnce();
  screen.rerender(view(second));
  changed.mockClear();
  act(() => { first.set(['old' as NodeId]); });
  expect(changed).not.toHaveBeenCalled();
  act(() => { second.set(['second' as NodeId]); });
  expect(changed).toHaveBeenCalledOnce();
  screen.rerender(view());
  changed.mockClear();
  act(() => { second.set(['old' as NodeId]); });
  expect(changed).not.toHaveBeenCalled();
  act(() => { fallback.set(['fallback' as NodeId]); });
  expect(changed).toHaveBeenCalledOnce();
  stop();
});
