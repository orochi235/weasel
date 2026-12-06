/** A live trial whose instrument stops keeping its marks in storage of its own. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AnnotationStorage,
  AnnotationsCapability,
  SerializedMarkStore,
} from '../annotations/types';
import type { TrialRecord } from '../state/types';
import { useTrialMarks } from './useTrialMarks';

const TARGET = { id: 'pane', ref: { current: null }, content: { width: 200, height: 100 } };
const MARK = {
  target: 'pane',
  kind: 'rect' as const,
  frac: { x: 0.2, y: 0.3, width: 0.1, height: 0.1 },
};

const record: TrialRecord = {
  id: 't',
  instrumentName: 'Marked',
  config: {},
  state: {},
  view: null,
};

const markCount = (doc: unknown): number =>
  JSON.stringify((doc as SerializedMarkStore | undefined)?.scenes ?? {}).split('"rect"').length - 1;

function open() {
  const storage: AnnotationStorage = { load: vi.fn(async () => null as never), save: vi.fn() };
  const owning: AnnotationsCapability = { targets: () => [TARGET], storage };
  const plain: AnnotationsCapability = { targets: () => [TARGET] };
  const save = vi.fn();
  const { result, rerender } = renderHook(
    ({ capability }: { capability: AnnotationsCapability }) =>
      useTrialMarks({ lab: {}, record, config: {}, capability, keptMarks: null, save }),
    { initialProps: { capability: owning } },
  );
  return { result, storage, save, toRecord: () => rerender({ capability: plain }) };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a trial's marks when the instrument drops its own storage", () => {
  it("opens the record's marks rather than carrying the storage's into it", () => {
    const { result, save, toRecord } = open();
    act(() => void result.current.annotations.add(MARK));
    act(() => void vi.advanceTimersByTime(300));
    toRecord();
    expect(result.current.annotations.query()).toEqual([]);
    act(() => void result.current.annotations.add(MARK));
    act(() => void vi.advanceTimersByTime(300));
    expect(markCount(save.mock.calls.at(-1)?.[1])).toBe(1);
  });

  it('saves a mark still waiting on its save to the storage it was made in', () => {
    const { result, storage, save, toRecord } = open();
    act(() => void result.current.annotations.add(MARK));
    toRecord();
    act(() => void vi.advanceTimersByTime(300));
    expect(markCount(vi.mocked(storage.save).mock.calls.at(-1)?.[0])).toBe(1);
    expect(save.mock.calls.map((call) => markCount(call[1]))).not.toContain(1);
  });
});
