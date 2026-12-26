import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CameraView } from '../canvas/CameraInput';
import { CameraRegistryContext, createCameraRegistry } from '../canvas/cameraRegistry';
import type { Instrument } from '../instrument/types';
import type { LabCommands } from '../lab/LabContext';
import { createLabStore } from '../state/store';
import { useTrialChromeContext } from './useTrialChromeContext';

const plain: Instrument = { name: 'Plain', initialState: () => ({}), render: () => null };

function chromeOver(cameraKind: 'canvas' | null, camera?: CameraView) {
  const store = createLabStore({ instruments: [plain] });
  store
    .getState()
    .addTrial({ id: 't', instrumentName: 'Plain', config: {}, state: {}, view: null });
  const record = store.getState().trials[0];
  if (!record) throw new Error('no trial');
  const props = {
    trialId: 't',
    record,
    cameraKind,
    drawn: record.view,
    lab: { savedSnapshots: [] } as unknown as LabCommands,
    store,
    title: 'Plain',
    isLastTrial: true,
    undoBindings: undefined,
    loupe: undefined,
    toolSlot: { activeToolId: null },
    actions: undefined,
    configSchema: undefined,
    auto: {},
    reported: undefined,
    setConfig: () => undefined,
    draftConfig: () => undefined,
  } as unknown as Parameters<typeof useTrialChromeContext>[0];
  const cameras = createCameraRegistry();
  if (camera) cameras.register('t', camera);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CameraRegistryContext.Provider value={cameras}>{children}</CameraRegistryContext.Provider>
  );
  const { result } = renderHook(() => useTrialChromeContext(props), { wrapper });
  return {
    ctx: result.current,
    current: () => result.current,
    view: () => store.getState().trials[0]?.view,
  };
}

describe("a trial chrome's zoom over an unplaced view", () => {
  it('reads as the default zoom on a 2D camera', () => {
    expect(chromeOver('canvas').ctx.zoom).toBe(1);
  });

  it('is absent, and writes no view, when the instrument declares no camera', () => {
    const { ctx, view } = chromeOver(null);
    expect(ctx.zoom).toBeNull();
    act(() => ctx.setZoom(2));
    expect(view()).toBeNull();
  });
});

describe("a trial chrome's zoom on a camera that keeps its own view", () => {
  it('follows the camera zooming with no change to the trial', () => {
    let zoom = 1;
    const listeners = new Set<() => void>();
    const camera = {
      get: () => ({ x: 0, y: 0, scale: { x: zoom, y: zoom } }),
      set: () => undefined,
      zoomRange: () => ({ min: 0.1, max: 10 }),
      zoomOf: () => zoom,
      subscribe: (fn: () => void) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    } as unknown as CameraView;
    const { current } = chromeOver('canvas', camera);
    expect(current().zoom).toBe(1);
    act(() => {
      zoom = 2;
      for (const fn of listeners) fn();
    });
    expect(current().zoom).toBe(2);
  });
});
