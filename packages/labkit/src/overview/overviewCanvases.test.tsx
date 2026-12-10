import { act, render } from '@testing-library/react';
import type { View, ViewApi } from '@weasel-js/core';
import { useInsertionEffect, useMemo, useRef } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CameraContextValue } from '../canvas/CameraInput';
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
});
