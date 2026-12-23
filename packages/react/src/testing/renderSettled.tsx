import type { ReactElement } from 'react';
import { act, type RenderOptions, type RenderResult, render } from '@testing-library/react';

/**
 * `render`, inside an async `act` that also covers the microtasks the mount queued. A
 * component reading an external store that publishes on a microtask — every windease
 * container does — re-renders there, after a plain `render` has already left `act`.
 * Animation frames due once `ui` has mounted wait until it returns, as in {@link actSettled}.
 */
export async function renderSettled(ui: ReactElement, options?: RenderOptions): Promise<RenderResult> {
  let result!: RenderResult;
  await actSettled(async () => {
    result = render(ui, options);
  });
  return result;
}

/**
 * An async `act` that lets animation frames run while `fn` does, so `fn` can await one, then
 * holds each frame requested since it started and still to run, until `act` is done, and runs
 * those in a sync `act`. A frame already requested when it starts may still run once while the
 * others are held; whatever that frame requests next is held. React's async `act` returns
 * only after a turn of the event loop finds no update queued, and a tree that re-renders on
 * every frame — a playing clock's transport — leaves none whenever a render takes longer
 * than a frame, as it does on a loaded machine; the `act` then never returns.
 */
export async function actSettled(fn: () => Promise<unknown> | void): Promise<void> {
  const { hold, release } = wrapFrames();
  try {
    await act(async () => {
      try {
        await fn();
      } finally {
        hold();
      }
    });
  } catch (error) {
    try {
      release();
    } catch (frameError) {
      console.error('A held animation frame failed as well:', frameError);
    }
    throw error;
  }
  release();
}

type Frames = Pick<typeof globalThis, 'requestAnimationFrame' | 'cancelAnimationFrame'>;

/** A requested frame; its callback is dropped once run or canceled. */
interface Frame {
  id?: number;
  callback: FrameRequestCallback | null;
}

let wrapping = false;

/** Wraps the global frame functions: frames run as usual until `hold`, then wait for `release`, which unwraps them. */
function wrapFrames(): { hold(): void; release(): void } {
  const scope = globalThis as Partial<Frames>;
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = scope;
  if (wrapping || typeof request !== 'function' || typeof cancel !== 'function') return { hold() {}, release() {} };
  wrapping = true;
  let phase: 'passing' | 'holding' | 'released' = 'passing';
  // A loop can keep these wrappers long after the release, so neither collection may keep a frame past its end.
  const pending = new Map<number, Frame>();
  const due: { frame: Frame; time: number }[] = [];
  const run = (frame: Frame, time: number): void => {
    const { callback, id } = frame;
    frame.callback = null;
    if (id !== undefined) pending.delete(id);
    callback?.(time);
  };
  const wrappedRequest: Frames['requestAnimationFrame'] = (callback) => {
    if (phase === 'released') return request.call(scope, callback);
    const frame: Frame = { callback };
    const id = request.call(scope, (time) => {
      if (phase === 'holding') due.push({ frame, time });
      else run(frame, time);
    });
    frame.id = id;
    if (frame.callback) pending.set(id, frame);
    return id;
  };
  const wrappedCancel: Frames['cancelAnimationFrame'] = (id) => {
    const frame = pending.get(id);
    if (frame) frame.callback = null;
    pending.delete(id);
    cancel.call(scope, id);
  };
  scope.requestAnimationFrame = wrappedRequest;
  scope.cancelAnimationFrame = wrappedCancel;
  return {
    hold: () => { phase = 'holding'; },
    release: () => {
      phase = 'released';
      try {
        runHeld(due.splice(0).map(({ frame, time }) => () => run(frame, time)));
      } finally {
        // A stub the wrapped function installed in the meantime is left in place.
        if (scope.requestAnimationFrame === wrappedRequest) scope.requestAnimationFrame = request;
        if (scope.cancelAnimationFrame === wrappedCancel) scope.cancelAnimationFrame = cancel;
        wrapping = false;
      }
    },
  };
}

/** Runs every held frame in one sync `act`, then throws what any of them threw. */
function runHeld(frames: readonly (() => void)[]): void {
  if (frames.length === 0) return;
  const errors: unknown[] = [];
  act(() => {
    for (const frame of frames) {
      try {
        frame();
      } catch (error) {
        errors.push(error);
      }
    }
  });
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Held animation frames failed');
}
