import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterPaint, useStoryShow } from './storyShow';

describe('afterPaint', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (document as { fonts?: unknown }).fonts;
  });

  /** Fonts that are ready, and frame callbacks held until `runFrame`. */
  function stubFrames() {
    Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    return {
      runFrame: () => {
        for (const callback of frames.splice(0)) callback(0);
      },
    };
  }

  it('waits past the frame callback for the frame to paint', async () => {
    const { runFrame } = stubFrames();
    const done = vi.fn();
    afterPaint(document.createElement('div'), done);
    await Promise.resolve();
    runFrame();
    expect(done).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('useStoryShow', () => {
  it('answers a show asked for in the same batch as another holder’s release', async () => {
    const host = document.createElement('div');
    const { result } = renderHook(() => useStoryShow(host, false));
    let first: (() => void) | undefined;
    await act(async () => {
      first = await result.current.show();
    });
    expect(result.current.live).toBe(true);
    let second: Promise<() => void> | undefined;
    act(() => {
      first!();
      second = result.current.show();
    });
    const answered = await Promise.race([second!.then(() => true), new Promise((r) => setTimeout(() => r(false), 50))]);
    expect(answered).toBe(true);
  });
});
