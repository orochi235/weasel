import { expect, it } from 'vitest';
import { VERTICAL_AXIS } from './kinds';
import { symmetrySpecFor } from './settings';

it('gives each session its own axis preset', () => {
  const spec = symmetrySpecFor('vertical');
  spec.angle = 0.3;
  expect(symmetrySpecFor('vertical').angle).toBe(VERTICAL_AXIS);
});
