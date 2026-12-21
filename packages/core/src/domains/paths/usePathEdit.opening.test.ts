import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePathEditState } from './usePathEdit';

describe('usePathEditState opening', () => {
  it('starts with the opening path in edit and its anchors selected, and reads it only once', () => {
    let opening = { id: 'p', anchors: [1, 2] };
    const extensions: never[] = [];
    const { result, rerender } = renderHook(() => usePathEditState({
      host: undefined, isAllowed: undefined, isSelectedNode: () => true, extensions, opening,
    }));
    expect(result.current.getEditingId()).toBe('p');
    expect([...result.current.getSelectedAnchors()]).toEqual([1, 2]);
    opening = { id: 'q', anchors: [] };
    rerender();
    expect(result.current.getEditingId()).toBe('p');
  });

  it("opens a host's path once the mount commits, never from inside a render", () => {
    let id: string | null = null;
    let rendering = false;
    const writes: { id: string | null; duringRender: boolean }[] = [];
    const host = {
      editingId: () => id,
      setEditingId: (next: string | null) => { writes.push({ id: next, duringRender: rendering }); id = next; },
    };
    const extensions: never[] = [];
    const { result } = renderHook(() => {
      rendering = true;
      try {
        return usePathEditState({ host, isAllowed: undefined, isSelectedNode: () => true, extensions, opening: { id: 'p' } });
      } finally {
        rendering = false;
      }
    });
    expect(writes).toEqual([{ id: 'p', duringRender: false }]);
    expect(result.current.getEditingId()).toBe('p');
  });
});
