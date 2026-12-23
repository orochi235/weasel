import type { ReactElement } from 'react';
import { act, type RenderOptions, type RenderResult, render } from '@testing-library/react';

/**
 * `render`, inside an async `act` that also covers the microtasks the mount queued. A
 * component reading an external store that publishes on a microtask — every windease
 * container does — re-renders there, after a plain `render` has already left `act`.
 * Animation frames requested meanwhile wait until it returns, as in {@link actSettled}.
 */
export async function renderSettled(ui: ReactElement, options?: RenderOptions): Promise<RenderResult> {
  let result!: RenderResult;
  await actSettled(async () => {
    result = render(ui, options);
  });
  return result;
}

/**
 * An async `act` that holds every animation frame requested while it runs, then runs them
 * in a sync `act` once it is done. A frame already requested when it starts may still run
 * once during it; whatever that frame requests next is held. React's async `act` returns
 * only after a turn of the event loop finds no update queued, and a tree that re-renders on
 * every frame — a playing clock's transport — leaves none whenever a render takes longer
 * than a frame, as it does on a loaded machine; the `act` then never returns.
 */
export async function actSettled(fn: () => Promise<unknown> | void): Promise<void> {
  const release = holdFrames();
  try {
    await act(async () => {
      await fn();
    });
  } finally {
    release();
  }
}

type Frames = Pick<typeof globalThis, 'requestAnimationFrame' | 'cancelAnimationFrame'>;

let holding = false;

/** Defers the callback of every frame requested from now on until the returned release runs. */
function holdFrames(): () => void {
  const scope = globalThis as Partial<Frames>;
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = scope;
  if (holding || typeof request !== 'function' || typeof cancel !== 'function') return () => {};
  holding = true;
  let held = true;
  const due: { id: number; run: () => void }[] = [];
  const canceled = new Set<number>();
  const holdingRequest: Frames['requestAnimationFrame'] = (callback) => {
    const id = request.call(scope, (time) => {
      if (held) due.push({ id, run: () => callback(time) });
      else if (!canceled.has(id)) callback(time);
    });
    return id;
  };
  const holdingCancel: Frames['cancelAnimationFrame'] = (id) => {
    canceled.add(id);
    cancel.call(scope, id);
  };
  scope.requestAnimationFrame = holdingRequest;
  scope.cancelAnimationFrame = holdingCancel;
  return () => {
    held = false;
    try {
      // Checked as each runs, since an earlier frame in the batch can cancel a later one.
      if (due.length === 0) return;
      const errors: unknown[] = [];
      act(() => {
        for (const frame of due) {
          if (canceled.has(frame.id)) continue;
          try {
            frame.run();
          } catch (error) {
            errors.push(error);
          }
        }
      });
      if (errors.length === 1) throw errors[0];
      if (errors.length > 1) throw new AggregateError(errors, 'Held animation frames failed');
    } finally {
      // A stub the held function installed in the meantime is left in place.
      if (scope.requestAnimationFrame === holdingRequest) scope.requestAnimationFrame = request;
      if (scope.cancelAnimationFrame === holdingCancel) scope.cancelAnimationFrame = cancel;
      holding = false;
    }
  };
}
