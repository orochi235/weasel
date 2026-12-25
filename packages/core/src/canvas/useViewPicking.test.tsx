import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { KitSettingsProvider } from '@weasel-js/react';
import { useViewPicking } from './useViewPicking';

const built = vi.hoisted(() => [] as unknown[]);
vi.mock('./affordanceAt', async (load) => {
  const real = await load<typeof import('./affordanceAt')>();
  return { ...real, chromeAffordances: (opts: unknown) => { built.push(opts); return real.chromeAffordances(opts as never); } };
});

describe('useViewPicking', () => {
  it("sizes a view's chrome hit radii by the targets kit settings, as the surface's", () => {
    const wrapper = ({ children }: { children?: ReactNode }) => (
      <KitSettingsProvider value={{ targets: { handlePx: 20, anchorHitPx: 30, rotationDistancePx: 40 } }}>{children}</KitSettingsProvider>
    );
    renderHook(() => useViewPicking({
      id: 'v', registry: null, inputs: null,
      camera: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
      rectNow: () => ({ x: 0, y: 0, width: 100, height: 100 }) as never,
      drawnLayers: () => [], layerVisibility: () => undefined, layerGate: { layerIsPainted: () => true, layerRanks: () => null },
      selectionNow: () => ({ get: () => [] }) as never,
      helpersRef: { current: {} as never }, depRegistryRef: { current: null },
    }), { wrapper });
    expect(built.at(-1)).toMatchObject({ handleHitRadius: 20, anchorHitRadius: 30, rotateBandPx: 40 });
  });
});
