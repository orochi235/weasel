import { useEffect, useReducer, useState } from 'react';
import { render } from '@testing-library/react';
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

/** Delivers what `frames` holds after the calling `fn` has settled, while `act` is still draining. */
const deliverInDrain = async (frames: readonly FrameRequestCallback[]): Promise<void> => {
  for (let turn = 0; turn < 10; turn++) await null;
  for (const callback of frames) callback(0);
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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

  it('lets the function await a frame', async () => {
    const stepped = vi.fn();
    await actSettled(async () => {
      await new Promise((r) => requestAnimationFrame(r));
      stepped();
    });
    expect(stepped).toHaveBeenCalledOnce();
  });

  it('runs later held frames even if an earlier one throws', async () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => due.push(callback));
    const error = new Error('frame failed');
    const second = vi.fn();
    await expect(actSettled(() => {
      requestAnimationFrame(() => { throw error; });
      requestAnimationFrame(second);
      void deliverInDrain(due);
    })).rejects.toThrow(error);
    expect(second).toHaveBeenCalledOnce();
  });

  it('rejects with the error that failed `act` when a held frame throws too', async () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => due.push(callback));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const original = new Error('render failed');
    const frameError = new Error('frame failed');
    let fail!: () => void;
    function Failing() {
      const [failed, setFailed] = useState(false);
      fail = () => setFailed(true);
      if (failed) throw original;
      return null;
    }
    render(<Failing />);
    await expect(actSettled(() => {
      requestAnimationFrame(() => { throw frameError; });
      void deliverInDrain(due).then(fail);
    })).rejects.toBe(original);
    expect(logged).toHaveBeenCalledWith(expect.any(String), frameError);
  });

  it('runs no frame canceled while it held them', async () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => due.push(callback));
    const ran = vi.fn();
    const other = vi.fn();
    await actSettled(() => {
      const id = requestAnimationFrame(ran);
      requestAnimationFrame(other);
      void deliverInDrain(due).then(() => {
        expect(other).not.toHaveBeenCalled();
        cancelAnimationFrame(id);
      });
    });
    expect(other).toHaveBeenCalledOnce();
    expect(ran).not.toHaveBeenCalled();
  });

  it('runs no held frame an earlier held frame canceled as it ran', async () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => due.push(callback));
    const second = vi.fn();
    const first = vi.fn(() => cancelAnimationFrame(secondId));
    let secondId = 0;
    await actSettled(() => {
      requestAnimationFrame(first);
      secondId = requestAnimationFrame(second);
      void deliverInDrain(due);
    });
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it('leaves in place a frame function stubbed while it held frames', async () => {
    const stub = vi.fn(() => 0);
    await actSettled(() => { vi.stubGlobal('requestAnimationFrame', stub); });
    expect(requestAnimationFrame).toBe(stub);
  });
});
