import { renderHook } from '@testing-library/react';
import type { SurfaceContribution } from '@weasel-js/core';
import type { ActionsRegistry } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { useCameraPointerDemand } from './cameraPointerDemand';

/** A registry holding only `actions`, which never changes. */
const registryOf = (actions: { id: string; defaultBinding?: unknown }[]) =>
  ({ list: () => actions, subscribe: () => () => {} }) as unknown as ActionsRegistry;

const NO_ENTRIES = new Map<string, SurfaceContribution>();

describe('useCameraPointerDemand', () => {
  it('turns the pointer channel on for a camera whose only binding opens a context menu, so a long press can', () => {
    const registry = registryOf([{ id: 'contextMenu', defaultBinding: { kind: 'contextMenu' } }]);
    const { result } = renderHook(() => useCameraPointerDemand(registry, NO_ENTRIES));
    expect(result.current).toBe(true);
  });

  it('counts a contribution binding a context menu', () => {
    const entries = new Map([
      [
        'menus',
        {
          id: 'menus',
          bindings: [{ spec: { kind: 'contextMenu' }, actionId: 'm' }],
        } as unknown as SurfaceContribution,
      ],
    ]);
    const { result } = renderHook(() => useCameraPointerDemand(registryOf([]), entries));
    expect(result.current).toBe(true);
  });

  it('leaves the channel off for a camera that binds only the wheel', () => {
    const registry = registryOf([{ id: 'zoom', defaultBinding: { kind: 'wheel' } }]);
    const { result } = renderHook(() => useCameraPointerDemand(registry, NO_ENTRIES));
    expect(result.current).toBe(false);
  });
});
