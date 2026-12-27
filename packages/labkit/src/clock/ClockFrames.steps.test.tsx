/** How many frames a `<ClockFrames>` over a clock that is not seekable plays to open its frames. */
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ClockFrames, HeldClock } from './HeldClock';
import { useTrialClock } from './hooks';

const played = vi.hoisted(() => ({ frames: 0 }));
vi.mock('@weasel-js/clock', async (load) => {
  const clock = await load<typeof import('@weasel-js/clock')>();
  return {
    ...clock,
    createClock: (...args: Parameters<typeof clock.createClock>) => {
      const handle = clock.createClock(...args);
      let at = handle.clock.elapsed;
      // Only a sync that moved the clock is a step of its run.
      handle.onFrame((elapsed) => {
        if (elapsed !== at) played.frames += 1;
        at = elapsed;
      });
      return handle;
    },
  };
});

const SPEC = { duration: 1000, loop: 2, seekable: false, step: 10 };

function Place() {
  const clock = useTrialClock();
  return <output aria-label="place">{clock && `${clock.elapsed} ${clock.pass}`}</output>;
}

it('opens each frame where it stands, playing none of the run before it', () => {
  played.frames = 0;
  render(
    <ClockFrames aria-label="Run" spec={SPEC} every={500} passes="all">
      <Place />
    </ClockFrames>,
  );
  expect(screen.getAllByLabelText('place').map((o) => o.textContent)).toEqual([
    '0 0',
    '500 0',
    '1000 1',
    '1500 1',
    '2000 1',
  ]);
  expect(played.frames).toBe(0);
});

it('plays the frames between when the clock it holds moves on, for what its run builds up', () => {
  const held = (at: number) => (
    <HeldClock spec={SPEC} at={at}>
      <Place />
    </HeldClock>
  );
  const { rerender } = render(held(100));
  played.frames = 0;
  rerender(held(200));
  expect(played.frames).toBe(10);
});
