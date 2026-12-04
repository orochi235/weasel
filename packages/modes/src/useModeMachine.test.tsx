import { renderHook } from '@testing-library/react';
import { createHistory, type Journal } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MODES } from './presets/default';
import { useModeMachine, type ModeMachineHost } from './useModeMachine';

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

  it('leaves the open mode, keeping its work, and lets go of the host on unmount', () => {
    const h = host();
    const { result, unmount } = renderHook(() =>
      useModeMachine(h, { modes: DEFAULT_MODES, initial: 'path-edit', initialTargetId: 'p' }));
    const machine = result.current;
    unmount();
    expect(machine.registry.current().id).toBe('normal');
    expect(h.accessor).toBeNull();
  });
});
