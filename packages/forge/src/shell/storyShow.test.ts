import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterPaint, useStoryShow } from './storyShow';

describe('afterPaint', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (document as { fonts?: unknown }).fonts;
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  const setVisibility = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  /** Fonts that are ready, and frame callbacks held until `runFrame`. */
  function stubFrames() {
    Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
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

  it('finishes without a frame in a hidden document, which runs none', async () => {
    stubFrames();
    setVisibility('hidden');
    const done = vi.fn();
    afterPaint(document.createElement('div'), done);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('finishes when its document is hidden while it waits for a frame', async () => {
    stubFrames();
    const done = vi.fn();
    afterPaint(document.createElement('div'), done);
    await Promise.resolve();
    setVisibility('hidden');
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

  it('answers a show called after the host unmounted', async () => {
    const { result, unmount } = renderHook(() => useStoryShow(document.createElement('div'), false));
    const { show } = result.current;
    unmount();
    const answered = await Promise.race([show().then(() => true), new Promise((r) => setTimeout(() => r(false), 50))]);
    expect(answered).toBe(true);
  });
});
