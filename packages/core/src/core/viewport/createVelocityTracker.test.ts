import { expect, it } from 'vitest';
import { createVelocityTracker } from './createVelocityTracker';

it('expires tied samples at the start of the velocity window', () => {
  const tracker = createVelocityTracker();
  tracker.record(0, 0, 0);
  tracker.record(0, 0, 10);
  tracker.record(10, 0, 10);

  expect(tracker.getVelocity(109)).toEqual({ vx: 0.1, vy: 0 });
  expect(tracker.getVelocity(110)).toEqual({ vx: 0, vy: 0 });
  expect(tracker.getVelocity(111)).toEqual({ vx: 0, vy: 0 });
});
