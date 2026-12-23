import { renderHook } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { createHistory, type Journal } from '@weasel-js/history';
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
});
