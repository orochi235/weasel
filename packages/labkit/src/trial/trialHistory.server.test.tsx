import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useHistoryVersion, useMountedHistory } from './trialHistory';

function Slot() {
  const { history } = useMountedHistory();
  useHistoryVersion(undefined);
  return <output>{history ? 'history' : 'none'}</output>;
}

describe('the trial history hooks on a server', () => {
  it('render with no history mounted', () => {
    expect(renderToString(<Slot />)).toContain('none');
  });
});
