import { renderHook } from '@testing-library/react';
import type { SurfaceContribution, ViewApi } from '@weasel-js/core';
import type { ActionsRegistry } from '@weasel-js/routing';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraContributionsContext, useCameraContributions } from './cameraContributions';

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

  it("refuses a contribution whose id the host's contributions already use", () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const registry = { register: () => () => {} } as unknown as ActionsRegistry;
    const inherited = [contribution('rulers')];
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CameraContributionsContext.Provider value={inherited}>
        {children}
      </CameraContributionsContext.Provider>
    );
    expect(() =>
      renderHook(() => useCameraContributions([contribution('rulers')], registry, camera, host), {
        wrapper,
      }),
    ).toThrow(/duplicate contribution id "rulers"/);
  });

  it('mounts contributions whose views and markers, which a camera ignores, share ids', () => {
    const registered: string[] = [];
    const registry = {
      register: (action: { id: string }) => {
        registered.push(action.id);
        return () => {};
      },
    } as unknown as ActionsRegistry;
    const withMarker = (id: string, action: string) =>
      ({
        id,
        actions: [{ id: action }],
        markers: [{ id: 'pin' }],
        views: [{ id: 'side' }],
      }) as unknown as SurfaceContribution;
    renderHook(() =>
      useCameraContributions(
        [withMarker('a', 'one'), withMarker('b', 'two')],
        registry,
        camera,
        host,
      ),
    );
    expect(registered).toEqual(['one', 'two']);
  });
});
