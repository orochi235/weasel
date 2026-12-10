import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { JobCapability } from '../job/types';
import { createLabStore } from '../state/store';
import { useTrialJob } from './useTrialJob';

const counter: Instrument = {
  name: 'Counter',
  initialState: () => ({ n: 0 }),
  render: () => null,
};

describe('useTrialJob', () => {
  it('aborts the run in flight when its capability goes away', async () => {
    const store = createLabStore({ instruments: [counter] });
    store
      .getState()
      .addTrial({ id: 't', instrumentName: 'Counter', config: {}, state: { n: 0 }, view: null });
    const signals: AbortSignal[] = [];
    const capability: JobCapability = {
      run: async function* ({ signal }) {
        signals.push(signal);
        await new Promise(() => {});
      },
      onItem: (_item, state) => state,
    };
    const { result, rerender } = renderHook(
      ({ cap }: { cap: JobCapability | undefined }) =>
        useTrialJob({ store, trialId: 't', capability: cap, config: {}, state: { n: 0 } }),
      { initialProps: { cap: capability as JobCapability | undefined } },
    );
    await act(async () => result.current?.start());
    expect(signals).toHaveLength(1);
    rerender({ cap: undefined });
    expect(signals[0]?.aborted).toBe(true);
  });
});
