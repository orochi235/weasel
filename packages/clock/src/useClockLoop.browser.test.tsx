/** jsdom renders nothing, so only a browser can say that a target has no box. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { createClock } from './clock';
import { createClockRegistry } from './registry';
import { useClockLoop } from './useClockLoop';

afterEach(cleanup);

it('counts no time for a clock in a display:none pane before its observer reports', () => {
  const pane = document.body.appendChild(document.createElement('div'));
  pane.style.display = 'none';
  const el = pane.appendChild(document.createElement('div'));
  const handle = createClock({ rate: 1 });
  const registry = createClockRegistry();
  registry.register('t1', handle, () => el);
  let queued: FrameRequestCallback[] = [];
  const frames = { requestFrame: (cb: FrameRequestCallback) => queued.push(cb), cancelFrame: () => { queued = []; } };
  function Host() {
    useClockLoop(registry, frames);
    return null;
  }
  render(<Host />);
  // In one task, so no intersection report lands between the frames.
  for (const t of [0, 16, 32]) {
    act(() => {
      const due = queued;
      queued = [];
      for (const cb of due) cb(t);
    });
  }
  expect(handle.clock.elapsed).toBe(0);
  pane.remove();
});
