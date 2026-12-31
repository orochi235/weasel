/**
 * A `<Trial>` handed a new `id` is a different trial: the marks drawn on the old one, still inside their save
 * debounce, are saved to the old one's record and never to the new one's.
 */
import { act, waitFor } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useAnnotations } from '../annotations/controls/AnnotationsContext';
import type { AnnotationsApi } from '../annotations/types';
import { defineInstrument } from '../instrument/defineInstrument';
import { LabActions } from '../lab/LabActions';
import type { LabContextValue } from '../lab/LabContext';
import { LabContextProvider } from '../lab/LabContextProvider';
import { LabStoreContext } from '../state/context';
import { createLabStore, type LabStore } from '../state/store';
import { Trial } from './Trial';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

let api: AnnotationsApi | null = null;
function Pane() {
  api = useAnnotations();
  return <div data-testid="pane" />;
}
/** Read through a call, so TypeScript does not narrow `api` to null across the render. */
function marks(): AnnotationsApi {
  if (!api) throw new Error('no annotations api — did the instrument render?');
  return api;
}

const TARGET = { id: 'pane', ref: { current: null }, content: { width: 200, height: 100 } };
const inspector = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Inspector',
  initialState: () => ({}),
  render: () => <Pane />,
  annotations: { targets: () => [TARGET] },
});

const MARK = {
  target: 'pane',
  kind: 'rect' as const,
  frac: { x: 0.2, y: 0.3, width: 0.1, height: 0.1 },
};

function makeStore(): LabStore {
  const store = createLabStore();
  for (const id of ['a', 'b']) {
    store.getState().addTrial({
      id,
      instrumentName: 'Inspector',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
  }
  return store;
}

function Harness({ store, id }: { store: LabStore; id: string }) {
  const lab = {
    instruments: [inspector],
    trials: store.getState().trials,
    addTrial: vi.fn(),
    cloneTrial: vi.fn(),
    closeTrial: vi.fn(),
    resetTrial: vi.fn(),
    reorderTrials: vi.fn(),
    swapTrial: vi.fn(),
    focusedTrialId: id,
    focusTrial: vi.fn(),
    savedSnapshots: [],
    saveSnapshot: vi.fn(),
    loadSnapshot: vi.fn(),
    deleteSnapshot: vi.fn(),
    mode: 'auto',
    setMode: vi.fn(),
    marks: true,
    marksSwitch: true,
    setMarks: vi.fn(),
    holdMarks: () => () => {},
  } as unknown as LabContextValue;
  return (
    <LabStoreContext.Provider value={{ store }}>
      <LabContextProvider value={lab}>
        <LabActions>
          <Trial id={id} />
        </LabActions>
      </LabContextProvider>
    </LabStoreContext.Provider>
  );
}

const annotationsOf = (store: LabStore, id: string): unknown =>
  store.getState().trials.find((t) => t.id === id)?.annotations;

describe('a <Trial> whose id changes', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves a mark drawn on the old trial to its record, not the new one', async () => {
    const store = makeStore();
    api = null;
    const view = await renderSettled(<Harness store={store} id="a" />, { wrapper: withIcons });
    await waitFor(() => expect(api).not.toBeNull());
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    act(() => {
      marks().add(MARK);
    });
    // Inside the 250 ms save debounce.
    await act(() => vi.advanceTimersByTimeAsync(20));
    view.rerender(<Harness store={store} id="b" />);
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(annotationsOf(store, 'b')).toBeUndefined();
    expect(marks().query()).toHaveLength(0);
    expect(annotationsOf(store, 'a')).toBeDefined();

    view.rerender(<Harness store={store} id="a" />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(marks().query()).toMatchObject([{ target: 'pane', kind: 'rect', frac: MARK.frac }]);
  });
});
