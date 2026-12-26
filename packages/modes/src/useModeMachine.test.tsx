import { render, renderHook } from '@testing-library/react';
import { Component, StrictMode, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { createHistory, type History, type Journal, type Op } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import type { ModeDefinition } from './modeDefinition';
import { DEFAULT_MODES, NORMAL } from './presets/default';
import { useModeMachine, type ModeMachineHost, type UseModeMachineOptions } from './useModeMachine';

function host(): ModeMachineHost & { accessor: (() => Journal | null) | null } {
  const h = {
    history: createHistory({}),
    accessor: null as (() => Journal | null) | null,
    setActiveJournalAccessor(fn: (() => Journal | null) | null) { h.accessor = fn; },
  };
  return h;
}

/** A host over one counter, and an edit that bumps it, sent where the host sends edits: the accessor's journal, else
 *  the history. */
function counterHost() {
  const state = { n: 0 };
  const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
  const history: History = createHistory(state);
  const h = {
    history,
    accessor: null as (() => Journal | null) | null,
    setActiveJournalAccessor(fn: (() => Journal | null) | null) { h.accessor = fn; },
  };
  const bump = (by = 1): void => (h.accessor?.() ?? history).applyOps([add(by)], 'bump');
  return { state, history, h, add, bump };
}

describe('useModeMachine', () => {
  it('opens in `initial` on its target, sends the host to the open journal, and keeps one machine', () => {
    const h = host();
    const { result, rerender } = renderHook(() =>
      useModeMachine(h, { modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'p' }));
    const first = result.current;
    expect(first.registry.current().id).toBe('path-edit');
    expect(first.getActiveTargetId()).toBe('p');
    expect(h.accessor?.()).toBe(first.getActiveJournal());
    expect(first.getActiveJournal()).not.toBeNull();
    rerender();
    expect(result.current).toBe(first);
  });

  it('reads `journalSoftModes` as of the last render', () => {
    const h = host();
    const { result, rerender } = renderHook(({ journal }: { journal: boolean }) =>
      useModeMachine(h, { modes: DEFAULT_MODES, journalSoftModes: () => journal }), { initialProps: { journal: true } });
    rerender({ journal: false });
    result.current.enterMode('path-edit', { targetId: 'p' });
    expect(result.current.getActiveJournal()).toBeNull();
  });

  it('takes no `detached`, since mounting is what attaches the machine', () => {
    // @ts-expect-error the hook owns attachment
    const opts: UseModeMachineOptions = { modes: DEFAULT_MODES, detached: true };
    expect(opts.modes).toBe(DEFAULT_MODES);
  });

  it('opens a machine made for a new history or set of modes where that render says to', () => {
    type Props = { h: ModeMachineHost; modes: readonly ModeDefinition[]; initial?: string; initialTargetId?: string };
    const first = host();
    const { result, rerender } = renderHook(({ h, ...opts }: Props) => useModeMachine(h, opts), {
      initialProps: { h: first, modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'p' } as Props,
    });
    const second = host();
    rerender({ h: second, modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'q' });
    expect(result.current.getActiveTargetId()).toBe('q');
    expect(first.history.activeJournal?.()).toBeNull();

    const machine = result.current;
    rerender({ h: second, modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'r' });
    expect(result.current).toBe(machine);
    expect(machine.getActiveTargetId()).toBe('q');

    rerender({ h: second, modes: [NORMAL] });
    expect(result.current.registry.current().id).toBe('normal');
    expect(result.current.getActiveTargetId()).toBeNull();
  });

  it('closes the open journal on unmount, keeping its edits and the mode, and lets go of the host', () => {
    const h = host();
    const { result, unmount } = renderHook(() =>
      useModeMachine(h, { modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'p' }));
    const machine = result.current;
    unmount();
    expect(machine.getActiveJournal()).toBeNull();
    expect(h.history.activeJournal?.()).toBeNull();
    expect(machine.registry.current().id).toBe('path-edit');
    expect(h.accessor).toBeNull();
  });

  it('opens in `initial` from the first render and stays there through StrictMode\'s second mount', () => {
    const h = host();
    const seen: string[] = [];
    const heard: string[] = [];
    const { result } = renderHook(() => {
      const machine = useModeMachine(h, { modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'p' });
      seen.push(machine.registry.current().id);
      useLayoutEffect(() => machine.registry.subscribe(() => heard.push(machine.registry.current().id)), [machine]);
      return machine;
    }, { wrapper: StrictMode });
    expect(seen.every((id) => id === 'path-edit')).toBe(true);
    expect(result.current.getActiveJournal()).not.toBeNull();
    expect(heard).toEqual([]);
  });

  it('records an edit a child makes on mount, in a layout or a passive effect, in the initial mode', () => {
    for (const effect of [useLayoutEffect, useEffect]) {
      const { state, history, h, bump } = counterHost();
      let machine: ReturnType<typeof useModeMachine> | null = null;
      function Child() {
        effect(() => bump(), []);
        return null;
      }
      function Owner() {
        machine = useModeMachine(h, { modes: DEFAULT_MODES, initial: 'crop' });
        return <Child />;
      }
      render(<Owner />);
      expect(state.n).toBe(1);
      machine!.cancelMode();
      expect(state.n).toBe(0);
      expect(history.canUndo()).toBe(false);
    }
  });

  it('installs no accessor when attaching fails, and keeps none after the error', () => {
    const { history, h } = counterHost();
    const other = history.beginJournal({ label: 'other' });
    let caught: unknown = null;
    class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
      override state = { failed: false };
      static getDerivedStateFromError() { return { failed: true }; }
      override componentDidCatch(error: unknown) { caught = error; }
      override render() { return this.state.failed ? null : this.props.children; }
    }
    function Owner() {
      useModeMachine(h, { modes: DEFAULT_MODES, initial: 'crop' });
      return null;
    }
    const quiet = console.error;
    console.error = () => {};
    try {
      render(<Boundary><Owner /></Boundary>);
    } finally {
      console.error = quiet;
    }
    expect(String(caught)).toMatch(/already active/);
    expect(h.accessor).toBeNull();
    other.cancel();
  });

  it('a new host over the same history moves the accessor and keeps the mode and its edits open', () => {
    const { state, history, add } = counterHost();
    const accessors: ((() => Journal | null) | null)[] = [];
    const makeHost = (): ModeMachineHost => ({ history, setActiveJournalAccessor(fn) { accessors.push(fn); } });
    const { result, rerender } = renderHook(({ h }: { h: ModeMachineHost }) => useModeMachine(h, { modes: DEFAULT_MODES }), {
      initialProps: { h: makeHost() },
    });
    const machine = result.current;
    machine.enterMode('crop', {});
    const journal = machine.getActiveJournal();
    (journal ?? history).applyOps([add(1)], 'bump');
    rerender({ h: makeHost() });
    expect(result.current).toBe(machine);
    expect(machine.getActiveJournal()).toBe(journal);
    expect(accessors.at(-1)?.()).toBe(journal);
    machine.cancelMode();
    expect(state.n).toBe(0);
    expect(history.canUndo()).toBe(false);
  });

  it('unmounting over a journal open inside the mode\'s lands both, keeping the edits, and lets go of the host', () => {
    for (const suspend of [false, true]) {
      const { state, history, h, add } = counterHost();
      const { result, unmount } = renderHook(() => useModeMachine(h, { modes: DEFAULT_MODES }));
      const machine = result.current;
      machine.enterMode('crop', {});
      const child = machine.getActiveJournal()!.beginJournal({ label: 'child' });
      child.applyOps([add(1)], 'bump');
      if (suspend) child.suspend();
      unmount();
      expect(child.isActive()).toBe(false);
      expect(machine.getActiveJournal()).toBeNull();
      expect(history.activeJournal?.()).toBeNull();
      expect(h.accessor).toBeNull();
      expect(state.n).toBe(1);
      expect(history.undoDepth()).toBe(1);
    }
  });
});
