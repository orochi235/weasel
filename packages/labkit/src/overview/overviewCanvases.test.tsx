import { act, render } from '@testing-library/react';
import type { ViewApi } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { memo, useContext, useInsertionEffect, useMemo, useRef } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CameraContext, type CameraContextValue } from '../canvas/CameraInput';
import { CanvasStack } from '../canvas/CanvasStack';
import { Stage } from '../canvas/Stage';
import { ChromeCanvas } from './overviewCanvases';

/** Every `strokeRect` the chrome made: the visible rect's outline. */
const strokes: number[][] = [];

beforeAll(() => {
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'strokeRect' ? (...args: number[]) => strokes.push(args) : () => {},
    },
  );
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ctx,
  ) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  strokes.length = 0;
  vi.unstubAllGlobals();
});

const FIT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const SIZE = { width: 200, height: 150 };

/** A camera publishing its view in its commit, as `useCameraView` does, over a host `host.size` px. */
function Camera({ x, host }: { x: number; host: { size: { width: number; height: number } } }) {
  const live = useRef<View>({ x, y: 0, scale: { x: 1, y: 1 } });
  useInsertionEffect(() => {
    live.current = { x, y: 0, scale: { x: 1, y: 1 } };
  });
  const el = useMemo(() => document.createElement('div'), []);
  const camera = useMemo<CameraContextValue>(
    () => ({
      view: { get: () => live.current, set: () => {}, hostSize: () => host.size } as ViewApi,
      frame: { originPx: { x: 0, y: 0 }, yDir: 1 },
      element: () => el,
    }),
    [el, host],
  );
  return <ChromeCanvas fit={FIT} size={SIZE} camera={camera} viewId="overview:test" />;
}

describe('ChromeCanvas', () => {
  it('outlines the view the camera committed, not the one it held while rendering', async () => {
    const host = { size: { width: 100, height: 80 } };
    const { rerender } = render(<Camera x={0} host={host} />);
    await act(async () => {});
    await act(async () => rerender(<Camera x={40} host={host} />));
    expect(strokes.at(-1)?.[0]).toBe(40.5);
  });

  it("resizes the outline when the camera's host resizes, with nothing else changing", async () => {
    const resized: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resized.push(cb);
        }
        observe() {}
        disconnect() {}
      },
    );
    const host = { size: { width: 100, height: 80 } };
    render(<Camera x={0} host={host} />);
    await act(async () => {});
    host.size = { width: 160, height: 90 };
    await act(async () => {
      for (const cb of resized) cb();
    });
    expect(strokes.at(-1)?.slice(2)).toEqual([160, 90]);
  });

  describe('redraws on a pan the camera made, when nothing re-renders the chrome', () => {
    /** The chrome read off the camera in scope, memoized so only the camera's own signal can redraw it. */
    const StableChrome = memo(function StableChrome() {
      const camera = useContext(CameraContext);
      return camera ? (
        <ChromeCanvas fit={FIT} size={SIZE} camera={camera} viewId="overview:test" />
      ) : null;
    });
    const chrome = <StableChrome />;
    const at = (x: number) => ({ zoom: 1, pan: { x, y: 0 } });

    it('under a <Stage>', async () => {
      const stage = (x: number) => (
        <Stage
          size={{ width: 400, height: 300 }}
          view={at(x)}
          onViewChange={() => {}}
          overlay={chrome}
        />
      );
      const { rerender } = render(stage(0));
      await act(async () => {});
      const before = strokes.at(-1)?.[0];
      await act(async () => rerender(stage(-40)));
      expect(strokes.at(-1)?.[0]).toBe(40.5);
      expect(before).toBe(0.5);
    });

    it('under a <CanvasStack>', async () => {
      const stack = (x: number) => (
        <CanvasStack layers={[]} view={at(x)} onViewChange={() => {}}>
          {chrome}
        </CanvasStack>
      );
      const { rerender } = render(stack(0));
      await act(async () => {});
      expect(strokes.at(-1)?.[0]).toBe(0.5);
      await act(async () => rerender(stack(-40)));
      expect(strokes.at(-1)?.[0]).toBe(40.5);
    });
  });
});
