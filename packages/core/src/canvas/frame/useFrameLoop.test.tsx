/**
 * Frame-loop behavior that `<Canvas>` cannot observe. Canvas's own `paint`
 * bails on a null canvas ref, so after unmount every path looks alike from
 * outside — a paint spy here is what distinguishes "declined" from "ran and
 * found nothing to draw".
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { idFramesReadable } from '../pixelReads/useIdReaders';
import { useFrameLoop } from './useFrameLoop';
import type { FrameLoop } from './useFrameLoop';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

afterEach(() => { cleanup(); });

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function Host({ loopRef, paint, syncPaint }: {
  loopRef: { current: FrameLoop | null };
  paint: () => boolean;
  syncPaint?: boolean;
}) {
  loopRef.current = useFrameLoop(paint, { syncPaint });
  return null;
}

describe('useFrameLoop', () => {
  it('declines a sync paint once unmounted', () => {
    const loopRef = { current: null as FrameLoop | null };
    const paint = vi.fn(() => true);
    const { unmount } = render(<Host loopRef={loopRef} paint={paint} syncPaint />);

    const loop = loopRef.current!;
    act(() => { loop.requestRedraw(); });
    expect(paint).toHaveBeenCalledTimes(1);

    unmount();
    act(() => { loop.requestRedraw(); });
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('declines a scheduled paint once unmounted', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const paint = vi.fn(() => true);
    const { unmount } = render(<Host loopRef={loopRef} paint={paint} />);
    const loop = loopRef.current!;
    act(() => { loop.requestRedraw(); });
    await frame();
    await frame();
    expect(paint).toHaveBeenCalledTimes(1);

    unmount();
    act(() => { loop.requestRedraw(); });
    await frame();
    await frame();
    expect(paint).toHaveBeenCalledTimes(1);
  });
});

/**
 * A paint that throws.
 *
 * The throw skips the `!landed` branch, so before this the loop cleared the
 * dirty flag and scheduled nothing: the surface kept the last landed frame's
 * pixels and only repainted when something unrelated requested a redraw. In
 * WeaselDraw that showed up as one malformed node blanking the whole
 * document until the pointer moved.
 */
describe('useFrameLoop — a paint that throws', () => {
  it('retries on the next frame, and the retry lands', async () => {
    const loopRef = { current: null as FrameLoop | null };
    let calls = 0;
    const paint = vi.fn(() => {
      calls += 1;
      if (calls === 1) throw new Error('bad node');
      return true;
    });
    render(<Host loopRef={loopRef} paint={paint} />);
    const loop = loopRef.current!;

    // The first frame throws out of the rAF callback; jsdom reports it as an
    // unhandled error, which is not this test's subject.
    const onError = vi.fn();
    window.addEventListener('error', onError);
    await act(async () => { loop.requestRedraw(); await frame(); });
    expect(paint).toHaveBeenCalledTimes(1);

    // No further request — the loop re-armed itself.
    await act(async () => { await frame(); await frame(); });
    expect(paint).toHaveBeenCalledTimes(2);
    window.removeEventListener('error', onError);
  });

  it('does not spin when every paint throws', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const paint = vi.fn(() => { throw new Error('always bad'); });
    render(<Host loopRef={loopRef} paint={paint} />);
    const loop = loopRef.current!;

    const onError = vi.fn();
    window.addEventListener('error', onError);
    await act(async () => { loop.requestRedraw(); await frame(); });
    await act(async () => { await frame(); await frame(); await frame(); });
    // One request, one retry, then it stops asking rather than burning
    // every frame on a failure that isn't going to clear on its own.
    expect(paint).toHaveBeenCalledTimes(2);
    window.removeEventListener('error', onError);
  });
});

/** A subscriber that throws costs its own call, as on every other weasel emitter. */
describe('useFrameLoop — a subscriber that throws', () => {
  it('lets the paint and the other subscribers run, and does not throw into the caller', () => {
    const loopRef = { current: null as FrameLoop | null };
    const paint = vi.fn(() => true);
    render(<Host loopRef={loopRef} paint={paint} syncPaint />);
    const loop = loopRef.current!;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const heard: string[] = [];
    loop.subscribeBeforePaint(() => { throw new Error('bad before'); });
    loop.subscribeBeforePaint(() => { heard.push('before'); });
    loop.subscribeFrame(() => { throw new Error('bad after'); });
    loop.subscribeFrame(() => { heard.push('after'); });

    expect(() => act(() => { loop.requestRedraw(); })).not.toThrow();
    expect(paint).toHaveBeenCalledTimes(1);
    expect(heard).toEqual(['before', 'after']);
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});

describe('useFrameLoop after an abandoned render', () => {
  it('keeps the committed syncPaint', () => {
    const loopRef = { current: null as FrameLoop | null };
    const paint = vi.fn(() => true);
    renderThenAbandon(false, true, (syncPaint) => (
      <Host loopRef={loopRef} paint={paint} syncPaint={syncPaint} />
    ));
    act(() => { loopRef.current!.requestRedraw(); });
    expect(paint).not.toHaveBeenCalled();
  });

  it('paints with the committed paint', () => {
    const loopRef = { current: null as FrameLoop | null };
    const a = vi.fn(() => true);
    const b = vi.fn(() => true);
    renderThenAbandon(a, b, (paint) => <Host loopRef={loopRef} paint={paint} syncPaint />);
    act(() => { loopRef.current!.requestRedraw(); });
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });
});

describe('useFrameLoop — before-paint subscribers', () => {
  it('runs before the paint and hands both phases the same frame time', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const order: string[] = [];
    const times: number[] = [];
    const paint = vi.fn(() => { order.push('paint'); return true; });
    render(<Host loopRef={loopRef} paint={paint} />);
    const loop = loopRef.current!;
    loop.subscribeBeforePaint((t) => { order.push('before'); times.push(t); });
    loop.subscribeFrame((t) => { order.push('after'); times.push(t); });

    await act(async () => { loop.requestRedraw(); await frame(); await frame(); });
    expect(order).toEqual(['before', 'paint', 'after']);
    expect(times[0]).toBeTypeOf('number');
    expect(times[1]).toBe(times[0]);
  });

  it('declines unbuilt id replay during before-paint callbacks with content pending', () => {
    const loopRef = { current: null as FrameLoop | null };
    const read = vi.fn();
    render(<Host loopRef={loopRef} paint={() => true} syncPaint />);
    const loop = loopRef.current!;
    const off = loop.subscribeBeforePaint(() => read(idFramesReadable([{ built: () => false }], loop)));
    act(() => { loop.requestRedraw(); });
    off();
    expect(read).toHaveBeenCalledWith(false);
    expect(loop.contentPending()).toBe(false);
  });

  it('hands a sync paint the current time', () => {
    const loopRef = { current: null as FrameLoop | null };
    render(<Host loopRef={loopRef} paint={() => true} syncPaint />);
    const loop = loopRef.current!;
    const seen = vi.fn();
    loop.subscribeBeforePaint(seen);
    const now = vi.spyOn(performance, 'now').mockReturnValue(1234);
    try {
      act(() => { loop.requestRedraw(); });
    } finally {
      now.mockRestore();
    }
    expect(seen).toHaveBeenCalledWith(1234);
  });

  it('stops calling an unsubscribed before-paint subscriber', async () => {
    const loopRef = { current: null as FrameLoop | null };
    render(<Host loopRef={loopRef} paint={() => true} />);
    const loop = loopRef.current!;
    const seen = vi.fn();
    const off = loop.subscribeBeforePaint(seen);
    off();
    await act(async () => { loop.requestRedraw(); await frame(); await frame(); });
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('useFrameLoop — suspension', () => {
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  afterEach(() => { delete (document as { hidden?: boolean }).hidden; });

  it('tells resume subscribers when the loop leaves suspension', () => {
    const loopRef = { current: null as FrameLoop | null };
    render(<Host loopRef={loopRef} paint={() => true} />);
    const loop = loopRef.current!;
    const resumed = vi.fn();
    const off = loop.subscribeResume(resumed);

    act(() => { setHidden(true); });
    expect(resumed).not.toHaveBeenCalled();
    act(() => { setHidden(false); });
    expect(resumed).toHaveBeenCalledTimes(1);

    off();
    act(() => { setHidden(true); });
    act(() => { setHidden(false); });
    expect(resumed).toHaveBeenCalledTimes(1);
  });
});

describe('useFrameLoop — frame time', () => {
  it('never hands a frame an earlier time than the sync paint before it', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const { rerender } = render(<Host loopRef={loopRef} paint={() => true} syncPaint />);
    const loop = loopRef.current!;
    const times: number[] = [];
    loop.subscribeBeforePaint((t) => { times.push(t); });

    // A sync paint made late in an animation frame reads a clock that is ahead
    // of the timestamp the next rAF callback of that same frame carries.
    const ahead = performance.now() + 1e9;
    const now = vi.spyOn(performance, 'now').mockReturnValue(ahead);
    try {
      act(() => { loop.requestRedraw(); });
    } finally {
      now.mockRestore();
    }
    rerender(<Host loopRef={loopRef} paint={() => true} />);
    await act(async () => { loop.requestRedraw(); await frame(); await frame(); });

    expect(times).toHaveLength(2);
    expect(times[1]).toBeGreaterThanOrEqual(times[0]);
  });
});

describe('useFrameLoop — recovery', () => {
  it('retries a later throw once a paint since the last one has returned', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const results: ('throw' | boolean)[] = ['throw', false, 'throw', true];
    const paint = vi.fn(() => {
      const next = results.shift() ?? true;
      if (next === 'throw') throw new Error('bad node');
      return next;
    });
    render(<Host loopRef={loopRef} paint={paint} />);
    const loop = loopRef.current!;
    const onError = vi.fn();
    window.addEventListener('error', onError);
    await act(async () => { loop.requestRedraw(); await frame(); await frame(); await frame(); });
    expect(paint).toHaveBeenCalledTimes(2);

    await act(async () => { loop.requestRedraw(); await frame(); await frame(); await frame(); });
    expect(paint).toHaveBeenCalledTimes(4);
    window.removeEventListener('error', onError);
  });

  it('paintNow says whether pixels landed, and schedules a frame when they did not', async () => {
    const loopRef = { current: null as FrameLoop | null };
    const results = [false, true];
    const paint = vi.fn(() => results.shift() ?? true);
    render(<Host loopRef={loopRef} paint={paint} />);
    let landed: boolean | undefined;
    act(() => { landed = loopRef.current!.paintNow(); });
    expect(landed).toBe(false);
    expect(paint).toHaveBeenCalledTimes(1);
    await act(async () => { await frame(); await frame(); });
    expect(paint).toHaveBeenCalledTimes(2);
  });
});
