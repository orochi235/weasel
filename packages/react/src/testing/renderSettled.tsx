import type { ReactElement } from 'react';
import { act, type RenderOptions, type RenderResult, render } from '@testing-library/react';
import { settleFrames } from './frameClock';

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
 * holds each frame that comes due until `act` is done, and runs those in a sync `act`. The
 * global frame functions are wrapped to allow that when this module loads, and a stub of them
 * when an `actSettled` starts; the wrappers stay. A frame escapes the hold only when requested
 * through a function saved before it was wrapped, or through a stub installed during the
 * `actSettled`. React's async `act` returns only after a turn of the event loop finds no update queued, and a tree that re-renders on
 * every frame — a playing clock's transport — leaves none whenever a render takes longer
 * than a frame, as it does on a loaded machine; the `act` then never returns.
 */
export async function actSettled(fn: () => Promise<unknown> | void): Promise<void> {
  const { hold, release } = settleFrames();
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
