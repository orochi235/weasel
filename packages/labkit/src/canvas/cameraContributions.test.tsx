import { renderHook } from '@testing-library/react';
import type { ActionsRegistry, SurfaceContribution, ViewApi } from '@weasel-js/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCameraContributions } from './cameraContributions';

const camera = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) } as unknown as ViewApi;
const host = { current: null };

function contribution(id: string, actions: string[] = []): SurfaceContribution {
  return { id, actions: actions.map((a) => ({ id: a })) } as unknown as SurfaceContribution;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCameraContributions', () => {
  it('takes back the actions it registered when a later one fails to register', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const off = vi.fn();
    const registry = {
      register: (action: { id: string }) => {
        if (action.id === 'bad') throw new Error('invalid action id');
        return off;
      },
    } as unknown as ActionsRegistry;
    expect(() =>
      renderHook(() =>
        useCameraContributions([contribution('c', ['good', 'bad'])], registry, camera, host),
      ),
    ).toThrow('invalid action id');
    expect(off).toHaveBeenCalledTimes(1);
  });
});
