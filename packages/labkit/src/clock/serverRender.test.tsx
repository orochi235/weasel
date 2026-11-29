import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createKeyClaims, useClaimed } from '../lab/keyClaims';
import { useTrialClock } from './hooks';
import { useTransportControl } from './useTransportControl';

const claims = createKeyClaims<unknown>();

function Readout() {
  const clock = useTrialClock();
  const control = useTransportControl();
  const keyed = useClaimed(claims);
  return <output>{clock || control || keyed ? 'clock' : 'none'}</output>;
}

describe('the clock hooks on a server', () => {
  it('render with no clock', () => {
    expect(renderToString(<Readout />)).toContain('none');
  });
});
