import { expect, it } from 'vitest';
import { createCaptureTrials, type TrialInputs } from './captureContext';

const INPUTS: TrialInputs = {
  entry: { id: 'ui-a--b' },
  layout: 'padded',
  config: {},
  state: null,
  overrides: {},
  playhead: () => null,
};

it('leaves a later publish standing when an earlier one of the same inputs is withdrawn', () => {
  const trials = createCaptureTrials();
  const first = trials.publish('trial-a', INPUTS);
  trials.publish('trial-a', INPUTS);
  first();
  expect(trials.get('trial-a')).toBe(INPUTS);
});
