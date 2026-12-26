import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createHostedAnimator } from '@weasel-js/animator';
import { useReadout } from './readout';

const RANGE = { start: 100, min: 25, max: 400 };

/** Two readouts on one hosted animator, and a call that runs its frames for `ms`. */
function mountTwo() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const { result } = renderHook(() => ({
    a: useReadout(hosted.animator, RANGE, 'stiff'),
    b: useReadout(hosted.animator, RANGE, 'stiff'),
  }));
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 16) {
      now += 16;
      act(() => hosted.tick(now));
    }
  };
  return { result, run };
}

it('leaves one readout springing on when a second on the same animator is moved', () => {
  const { result, run } = mountTwo();
  act(() => result.current.a.set(400));
  run(48);
  act(() => result.current.b.set(200));
  expect(result.current.a.committed).toBe(400);
  run(4000);
  expect(result.current.a.shown).toBeCloseTo(400, 0);
  expect(result.current.b.shown).toBeCloseTo(200, 0);
});

it('stops only its own spring', () => {
  const { result, run } = mountTwo();
  act(() => {
    result.current.a.set(400);
    result.current.b.set(50);
  });
  run(48);
  act(() => result.current.b.stop());
  expect(result.current.a.committed).toBe(400);
  expect(result.current.b.committed).toBeLessThan(100);
  expect(result.current.b.committed).toBeGreaterThan(50);
  run(4000);
  expect(result.current.a.shown).toBeCloseTo(400, 0);
});
