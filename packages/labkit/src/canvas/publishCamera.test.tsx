import { act, render } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import type { ActionsRegistry } from '@weasel-js/routing';
import { InputScope, useActionsRegistry } from '@weasel-js/routing/react';
import { describe, expect, it } from 'vitest';
import type { CameraView } from './CameraInput';
import { CameraPublishContext, createCameraRegistry, usePublishCamera } from './cameraRegistry';

const camera = (): CameraView => ({
  get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
  set: () => {},
  zoomRange: () => ({ min: 0.1, max: 32 }),
  zoomOf: () => 1,
});

function Camera({ view, grab }: { view: CameraView; grab?: (a: ActionsRegistry | null) => void }) {
  usePublishCamera(view);
  const actions = useActionsRegistry();
  grab?.(actions);
  return null;
}

describe('usePublishCamera', () => {
  it('leaves the camera in use live when a camera nobody has used mounts beside it', () => {
    const cameras = createCameraRegistry();
    const publish = (view: CameraView, options?: { idle?: boolean }) =>
      cameras.register('trial', view, options);
    const used = camera();
    const unused = camera();
    let actions: ActionsRegistry | null = null;
    const tree = (second: boolean) => (
      <WeaselProvider isolate>
        <CameraPublishContext.Provider value={publish}>
          <InputScope>
            <Camera
              view={used}
              grab={(a) => {
                actions = a;
              }}
            />
          </InputScope>
          {second && (
            <InputScope>
              <Camera view={unused} />
            </InputScope>
          )}
        </CameraPublishContext.Provider>
      </WeaselProvider>
    );
    const { rerender } = render(tree(false));
    act(() => (actions as ActionsRegistry | null)?.activate());
    expect(cameras.get('trial')).toBe(used);
    rerender(tree(true));
    expect(cameras.get('trial')).toBe(used);
  });
});
