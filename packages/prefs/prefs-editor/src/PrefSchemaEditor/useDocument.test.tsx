import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import type { PrefGroup } from '@weasel-js/prefs';
import { type DocumentCodec, type DraftStorage, type OpenedDocument, schemaCodec } from '@weasel-js/prefs/edit';
import { useDocument } from './useDocument';

afterEach(cleanup);

interface Doc { n: number }
const BASE: Doc = { n: 0 };

function memory(): DraftStorage & { keys(): string[] } {
  const held = new Map<string, string>();
  return {
    getItem: (k) => held.get(k) ?? null,
    setItem: (k, v) => void held.set(k, v),
    removeItem: (k) => void held.delete(k),
    keys: () => [...held.keys()],
  };
}

/** What the stub codec was last asked to keep as sent, by key. */
const sentUnder = new Map<string, unknown>();
afterEach(() => sentUnder.clear());

const codec: DocumentCodec<Doc> = {
  openDraft: () => null,
  saveDraft: (key, value, _base, _stacks, savedAt, storage) => storage!.setItem(key, JSON.stringify({ value, savedAt })),
  dropDraft: (key, storage) => storage!.removeItem(key),
  packSent: (value) => ({ ...value }),
  // What was sent is the baseline's now; anything else is still the reader's.
  afterTaken: (value, sent, base) => (value.n === (sent as Doc).n ? base : value),
  saveSent: (key, sent) => void sentUnder.set(key, sent),
  openSent: (key) => sentUnder.get(key) ?? null,
  dropSent: (key) => void sentUnder.delete(key),
};

function setup(storage = memory(), same?: (a: Doc, b: Doc) => boolean) {
  const hook = renderHook(({ taken }: { taken: boolean }) => {
    const [value, setValue] = useState(BASE);
    const doc = useDocument({
      value, onChange: setValue, base: BASE, same, codec, opened: null, draftKey: 'k', draftStorage: storage, taken,
      selection: { get: () => [], set: () => {} },
    });
    return { value, setValue, doc };
  }, { initialProps: { taken: false } });
  return { ...hook, storage };
}

describe('useDocument', () => {
  it('records no step, and hands nothing on, for a commit of the value it holds', () => {
    const seen: Doc[] = [];
    const { result } = renderHook(() => {
      const [value, setValue] = useState(BASE);
      const doc = useDocument({
        value, onChange: (next: Doc) => setValue(next), base: BASE, same: (a, b) => a.n === b.n, codec, opened: null, taken: false,
        selection: { get: () => [], set: () => {} }, onCommit: (_before, after) => void seen.push(after),
      });
      return { value, doc };
    });
    act(() => result.current.doc.commit({ n: 0 }));
    expect(result.current.doc.canUndo).toBe(false);
    expect(result.current.value).toBe(BASE);
    expect(seen).toEqual([]);
  });

  it('commits an edit, steps back from it, and steps forward again', () => {
    const { result } = setup();
    act(() => result.current.doc.commit({ n: 1 }));
    expect(result.current.value).toEqual({ n: 1 });
    expect(result.current.doc.canUndo).toBe(true);
    act(() => result.current.doc.step('undo'));
    expect(result.current.value).toBe(BASE);
    expect(result.current.doc.canRedo).toBe(true);
    act(() => result.current.doc.step('redo'));
    expect(result.current.value).toEqual({ n: 1 });
  });

  it('steps back one commit at a time when two land before a render', () => {
    const { result } = setup();
    act(() => {
      result.current.doc.commit({ n: 1 });
      result.current.doc.commit({ n: 2 });
    });
    act(() => result.current.doc.step('undo'));
    expect(result.current.value).toEqual({ n: 1 });
    act(() => result.current.doc.step('undo'));
    expect(result.current.value).toBe(BASE);
  });

  it('keeps a draft after an edit and drops it back at the baseline', () => {
    const { result, storage } = setup();
    act(() => result.current.doc.commit({ n: 1 }));
    expect(storage.keys()).toEqual(['k']);
    expect(result.current.doc.draftSavedAt).not.toBeNull();
    act(() => result.current.doc.step('undo'));
    expect(storage.keys()).toEqual([]);
    expect(result.current.doc.draftSavedAt).toBeNull();
  });

  it('starts its history over when the value is set from outside', () => {
    const { result } = setup();
    act(() => result.current.doc.commit({ n: 1 }));
    act(() => result.current.setValue({ n: 9 }));
    expect(result.current.doc.canUndo).toBe(false);
  });

  it('returns to the baseline once what it sent is taken, and keeps no step back', async () => {
    const { result, rerender, storage } = setup();
    act(() => result.current.doc.commit({ n: 1 }));
    await act(() => result.current.doc.send(async () => {}));
    expect(sentUnder.get('k')).toEqual({ n: 1 });
    rerender({ taken: true });
    expect(result.current.value).toBe(BASE);
    expect(result.current.doc.canUndo).toBe(false);
    expect(storage.keys()).toEqual([]);
    expect(sentUnder.size).toBe(0);
  });

  it('returns to the baseline when the host takes a send before its promise settles', async () => {
    const { result, rerender } = setup();
    act(() => result.current.doc.commit({ n: 1 }));
    let settle!: () => void;
    let sending!: Promise<void>;
    act(() => { sending = result.current.doc.send(() => new Promise<void>((r) => { settle = r; })); });
    rerender({ taken: true });
    await act(async () => { settle(); await sending; });
    expect(result.current.value).toBe(BASE);
    expect(result.current.doc.canUndo).toBe(false);
  });

  it('takes what it sent against the baseline it was edited on, which the host has since replaced', async () => {
    const asked: Array<[Doc, Doc | undefined]> = [];
    const watching: DocumentCodec<Doc> = { ...codec, afterTaken: (_value, _sent, base, editedOn) => (asked.push([base, editedOn]), base) };
    const accepted: Doc = { n: 1 };
    const { result, rerender } = renderHook(({ base, taken }: { base: Doc; taken: boolean }) => {
      const [value, setValue] = useState(BASE);
      return useDocument({ value, onChange: setValue, base, codec: watching, opened: null, draftKey: 'k', draftStorage: memory(), taken, selection: { get: () => [], set: () => {} } });
    }, { initialProps: { base: BASE, taken: false } });
    act(() => result.current.commit({ n: 1 }));
    await act(() => result.current.send(async () => {}));
    rerender({ base: accepted, taken: true });
    expect(asked).toEqual([[accepted, BASE]]);
    expect(asked[0]![1]).toBe(BASE);
  });

  it('keeps the later of two sends as sent when the earlier one lands last', async () => {
    const { result } = setup();
    let landFirst!: () => void;
    let landSecond!: () => void;
    act(() => result.current.doc.commit({ n: 1 }));
    let first!: Promise<void>;
    act(() => { first = result.current.doc.send(() => new Promise<void>((r) => { landFirst = r; })); });
    act(() => result.current.doc.commit({ n: 2 }));
    let second!: Promise<void>;
    act(() => { second = result.current.doc.send(() => new Promise<void>((r) => { landSecond = r; })); });
    await act(async () => { landSecond(); await second; });
    await act(async () => { landFirst(); await first; });
    expect(sentUnder.get('k')).toEqual({ n: 2 });
  });

  describe('told what makes two values the same', () => {
    const sameN = (a: Doc, b: Doc) => a.n === b.n;

    it('keeps its history when the value comes back from outside as another object, the same', () => {
      const { result } = setup(memory(), sameN);
      act(() => result.current.doc.commit({ n: 1 }));
      act(() => result.current.setValue({ n: 1 }));
      expect(result.current.doc.canUndo).toBe(true);
      act(() => result.current.setValue({ n: 9 }));
      expect(result.current.doc.canUndo).toBe(false);
    });

    it('drops the draft on an edit back to a value the same as the baseline', () => {
      const { result, storage } = setup(memory(), sameN);
      act(() => result.current.doc.commit({ n: 1 }));
      expect(storage.keys()).toEqual(['k']);
      act(() => result.current.doc.commit({ n: 0 }));
      expect(storage.keys()).toEqual([]);
      expect(result.current.doc.draftSavedAt).toBeNull();
    });
  });

  it('keeps what a schema’s codec sent beside the draft, under the draft’s key and `:sent`', async () => {
    const storage = memory();
    const base: PrefGroup = { name: 'Prefs', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: true } } };
    const schemas = schemaCodec<PrefGroup>([]);
    const { result } = renderHook(() => {
      const [value, setValue] = useState(base);
      return useDocument({
        value, onChange: setValue, base, codec: schemas, opened: null, draftKey: 'k', draftStorage: storage, taken: false,
        selection: { get: () => [], set: () => {} },
      });
    });
    act(() => result.current.commit({ ...base, name: 'Settings' }));
    await act(() => result.current.send(async () => {}));
    expect(storage.keys()).toEqual(['k', 'k:sent']);
    expect(JSON.parse(storage.getItem('k:sent')!)).toMatchObject({ name: 'Settings' });
  });

  it('hands a draft on once under Strict Mode, with its steps and its place in storage', () => {
    const storage = memory();
    let stacks: Parameters<DocumentCodec<Doc>['saveDraft']>[3] | null = null;
    const watching: DocumentCodec<Doc> = { ...codec, saveDraft: (...args) => { stacks = args[3]; codec.saveDraft(...args); } };
    const mount = (opened: OpenedDocument<Doc> | null, onChange: (next: Doc) => void, wrapper?: typeof StrictMode) => renderHook(() => {
      const [value, setValue] = useState(BASE);
      const doc = useDocument({
        value, onChange: (next: Doc) => { onChange(next); setValue(next); }, base: BASE, codec: watching, opened, draftKey: 'k', draftStorage: storage, taken: false,
        selection: { get: () => [], set: () => {} },
      });
      return { value, doc };
    }, { wrapper });
    const editing = mount(null, () => {});
    act(() => editing.result.current.doc.commit({ n: 1 }));
    editing.unmount();
    const onChange = vi.fn();
    const { result } = mount({ savedAt: 1, value: { n: 1 }, stacks, met: 'same' }, onChange, StrictMode);
    expect(onChange.mock.calls).toEqual([[{ n: 1 }]]);
    expect(result.current.value).toEqual({ n: 1 });
    expect(storage.keys()).toEqual(['k']);
    act(() => result.current.doc.step('undo'));
    expect(result.current.value).toEqual(BASE);
  });
});
