import { useEffect, useReducer } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actSettled, renderSettled } from './renderSettled';

/** Re-renders on every animation frame, each render taking `ms`. */
function Animated({ ms }: { ms: number }) {
  const [frames, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let id = requestAnimationFrame(function frame() {
      tick();
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const until = performance.now() + ms;
  while (performance.now() < until) {}
  return <output>{frames}</output>;
}

// A frame due on every turn of the event loop, as on a machine too loaded to render within one.
const frameEveryTurn = () =>
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 0),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('renderSettled', () => {
  it('returns from a tree that re-renders on every frame, and its frames run on after', async () => {
    frameEveryTurn();
    const { container, unmount } = await renderSettled(<Animated ms={3} />);
    const shown = () => Number(container.textContent);
    const settled = shown();
    await actSettled(() => new Promise((r) => setTimeout(r, 30)));
    expect(shown()).toBeGreaterThan(settled);
    unmount();
  });

  it('drops a canceled frame delivered after release', async () => {
    let deliver!: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      deliver = callback;
      return 1;
    });
    const ran = vi.fn();
    let scheduled!: FrameRequestCallback;
    await actSettled(() => {
      cancelAnimationFrame(requestAnimationFrame(ran));
      scheduled = deliver;
    });
    scheduled(0);
    expect(ran).not.toHaveBeenCalled();
  });

  it('runs later held frames even if an earlier one throws', async () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => due.push(callback));
    const error = new Error('frame failed');
    const second = vi.fn();
    await expect(actSettled(() => {
      requestAnimationFrame(() => { throw error; });
      requestAnimationFrame(second);
      for (const callback of due) callback(0);
    })).rejects.toThrow(error);
    expect(second).toHaveBeenCalledOnce();
  });

  it('runs no frame canceled while it held them', async () => {
    const ran = vi.fn();
    await actSettled(async () => {
      const id = requestAnimationFrame(ran);
      await new Promise((r) => setTimeout(r, 40));
      cancelAnimationFrame(id);
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(ran).not.toHaveBeenCalled();
  });

  it('runs no held frame an earlier held frame canceled as it ran', async () => {
    const second = vi.fn();
    await actSettled(async () => {
      let secondId = 0;
      requestAnimationFrame(() => cancelAnimationFrame(secondId));
      secondId = requestAnimationFrame(second);
      await new Promise((r) => setTimeout(r, 40));
    });
    expect(second).not.toHaveBeenCalled();
  });

  it('leaves in place a frame function stubbed while it held frames', async () => {
    const stub = vi.fn(() => 0);
    await actSettled(() => { vi.stubGlobal('requestAnimationFrame', stub); });
    expect(requestAnimationFrame).toBe(stub);
  });
});
