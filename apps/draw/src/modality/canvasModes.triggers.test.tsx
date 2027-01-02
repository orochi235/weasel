/** Whether a mode's double-click trigger claims the double-click, so a refusal falls through to the next binding. */
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { asNodeId, createScene, type PathEditHost } from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import type { SelectionApi } from '@weasel-js/routing';
import { DEFAULT_MODES } from '@weasel-js/modes';
import type { DrawScene } from '../drawDocument';
import { createModeMachine } from '@weasel-js/modes';
import { useCanvasModes } from './useCanvasModes';

function setup() {
  const scene = createScene({
    systemLayers: [{ id: 'default' }],
    initial: [
      { id: asNodeId('p'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: { ...pathFromD('M0 0 L10 0 L10 10 Z'), kind: 'spiro' } } },
    ],
  } as never) as unknown as DrawScene;
  const history = {
    beginJournal: vi.fn(() => ({ applyBatch: vi.fn(), commit: vi.fn(), cancel: vi.fn(), suspend: vi.fn() })),
    entries: () => ({ undo: [], redo: [] }),
  };
  const machine = createModeMachine({ modes: DEFAULT_MODES, history: history as never });
  const selection = { get: () => [] } as unknown as SelectionApi;
  const { result } = renderHook(() => useCanvasModes(machine, scene, selection, {} as PathEditHost));
  const trigger = result.current.ambient.flatMap((c) => c.actions ?? []).find((a) => a.id === 'mode.path-edit.trigger')!;
  const claims = (id: string) => trigger.enabled!({ hitAt: () => ({ id, bodyKind: 'path' }) } as never, { x: 5, y: 5 }) === true;
  return { machine, claims };
}

describe('the path-edit trigger', () => {
  it('claims a double-click on a path with no anchors from normal', () => {
    expect(setup().claims('p')).toBe(true);
  });

  it('leaves the double-click alone while a strict mode is open, since it would enter nothing', () => {
    const t = setup();
    act(() => t.machine.enterMode('crop', {}));
    expect(t.claims('p')).toBe(false);
  });

  it('leaves the double-click alone on the path path-edit is already on', () => {
    const t = setup();
    act(() => t.machine.enterMode('path-edit', { targetId: 'p' }));
    expect(t.claims('p')).toBe(false);
  });
});
