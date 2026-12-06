/** How a trial's config drafts and settling writes group into undo steps. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { unruledConfigSchema } from '../instrument/serializers';
import { createLabStore } from '../state/store';
import type { TrialConfigChangeHandler } from './trialConfigChange';
import { addTrial } from './trialOps';
import { type TrialWritesOptions, useTrialWrites } from './useTrialWrites';

const instrument = defineInstrument({
  name: 'Model',
  config: f.schema({ a: f.number(0) }),
  initialState: (config) => ({ a: config.a }),
  undo: {},
  render: () => null,
});

function open(extra: Pick<TrialWritesOptions, 'mounted'> = {}) {
  const store = createLabStore({ instruments: [instrument] });
  store.setState({ trials: addTrial([], [instrument], 'Model') });
  const trialId = store.getState().trials[0]?.id ?? '';
  const schema = unruledConfigSchema(instrument);
  if (!schema) throw new Error('the instrument declares a schema');
  const { result } = renderHook(() =>
    useTrialWrites({ store, trialId, instrument, schema, ...extra }),
  );
  const history = () => store.getState().trials[0]?.history;
  const config = () => (store.getState().trials[0]?.config as { a: number }).a;
  return {
    store,
    trialId,
    writes: () => result.current,
    draft: (v: number) => act(() => result.current.draftConfig('a', v)),
    set: (v: number) => act(() => result.current.setConfig('a', v)),
    history,
    config,
  };
}

let clock = 1_000_000;
const later = (ms: number) => {
  clock += ms;
  vi.setSystemTime(clock);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(clock);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('a settling config write', () => {
  it('at a value its drafts never reached still ends their gesture', () => {
    const { draft, set, history } = open();
    draft(1);
    later(40);
    set(2);
    later(40);
    draft(3);
    expect(history()?.undoDepth()).toBe(2);
  });
});

describe('a gesture back where it started', () => {
  it('leaves both steps when something recorded over its own', () => {
    const changes: TrialConfigChangeHandler[] = [];
    const t = open({
      mounted: {
        current: () => null,
        history: null,
        changes: { mount: () => () => {}, handlers: () => changes },
      },
    });
    t.draft(1);
    changes.push(() => t.writes().snapshot('state.change'));
    later(40);
    t.draft(0);
    changes.length = 0;
    t.set(0);
    expect(t.history()?.undoDepth()).toBe(2);
    act(() => void t.history()?.undo());
    act(() => void t.history()?.undo());
    expect(t.config()).toBe(0);
  });
});
