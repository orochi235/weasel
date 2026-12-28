import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createMemoryAdapter, openRecordsSync, type RecordCache } from '@weasel-js/storage';
import { useAutosave, type SessionWrite } from './useAutosave';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const write = (value: string) => (): SessionWrite => ({ primary: ['doc', value] });

describe('useAutosave', () => {
  it('writes after the delay, not before', () => {
    vi.useFakeTimers();
    renderHook(() => useAutosave(write('a')));
    vi.advanceTimersByTime(299);
    expect(localStorage.getItem('doc')).toBeNull();
    vi.advanceTimersByTime(1);
    expect(localStorage.getItem('doc')).toBe('"a"');
  });

  it('writes a pending save at once on pagehide and on unmount', async () => {
    vi.useFakeTimers();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(write(v)), { initialProps: { v: 'a' } });
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem('doc')).toBe('"a"');
    rerender({ v: 'b' });
    unmount();
    // Behind the first save's write, so a few microtasks later.
    await vi.advanceTimersByTimeAsync(0);
    expect(localStorage.getItem('doc')).toBe('"b"');
  });

  it('writes a pending save at once when the page turns hidden', () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    renderHook(() => useAutosave(write('a'), { debounceMs: Infinity }));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(localStorage.getItem('doc')).toBe('"a"');
  });

  it('with a revision, saves on mount and then only when it changes', async () => {
    vi.useFakeTimers();
    let written = 0;
    const counted = (v: string) => (): SessionWrite => { written += 1; return { primary: ['doc', v] }; };
    const { rerender } = renderHook(({ v }) => useAutosave(counted(v), { revision: v }), { initialProps: { v: 'a' } });
    vi.advanceTimersByTime(300);
    expect([localStorage.getItem('doc'), written]).toEqual(['"a"', 1]);
    rerender({ v: 'a' });
    vi.advanceTimersByTime(300);
    expect(written).toBe(1);
    rerender({ v: 'b' });
    await vi.advanceTimersByTimeAsync(300);
    expect(localStorage.getItem('doc')).toBe('"b"');
  });

  it('writes the dependents beside the primary, skips a null write, and reports each attempt', async () => {
    vi.useFakeTimers();
    const onSaved = vi.fn();
    const { rerender } = renderHook(({ skip }) => useAutosave(
      (): SessionWrite | null => (skip ? null : { primary: ['doc', 'a'], dependents: [['undo', 'u']] }),
      { onSaved },
    ), { initialProps: { skip: true } });
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).not.toHaveBeenCalled();
    rerender({ skip: false });
    await vi.advanceTimersByTimeAsync(300);
    expect([localStorage.getItem('doc'), localStorage.getItem('undo')]).toEqual(['"a"', '"u"']);
    expect(onSaved).toHaveBeenLastCalledWith(true);
  });

  it('reports a failure when the write will not serialize or storage is unreachable', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onSaved = vi.fn();
    const cycle = new Error('cycle');
    renderHook(() => useAutosave(() => { throw cycle; }, { onSaved }));
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).toHaveBeenLastCalledWith(false, cycle);
    onSaved.mockClear();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('denied'); });
    renderHook(() => useAutosave(write('a'), { onSaved }));
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).toHaveBeenLastCalledWith(false);
  });

  it('passes on the error of a save that throws, and logs it when there is no onSaved', async () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = new Error('broken cache');
    const records = { get writable(): boolean { throw broken; } } as unknown as RecordCache;
    const onSaved = vi.fn();
    renderHook(() => useAutosave(write('a'), { records, onSaved }));
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).toHaveBeenLastCalledWith(false, broken);
    renderHook(() => useAutosave(write('a'), { records }));
    await vi.advanceTimersByTimeAsync(300);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('save failed'), broken);
  });

  it('runs the save queued behind one whose onSaved threw, and logs the throw', async () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boom = new Error('listener');
    const heard: boolean[] = [];
    const onSaved = (ok: boolean) => { heard.push(ok); if (heard.length === 1) throw boom; };
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(write(v), { onSaved }), { initialProps: { v: 'a' } });
    window.dispatchEvent(new Event('pagehide'));
    rerender({ v: 'b' });
    unmount();
    await vi.advanceTimersByTimeAsync(0);
    expect([localStorage.getItem('doc'), heard]).toEqual(['"b"', [true, true]]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('onSaved threw'), boom);
  });

  it('logs a write that throws when there is no onSaved to hear it', async () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cycle = new Error('cycle');
    renderHook(() => useAutosave(() => { throw cycle; }));
    await vi.advanceTimersByTimeAsync(300);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('write threw'), cycle);
    error.mockRestore();
  });

  it('writes to the records it is given, and reports a write they refuse', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let full = false;
    const storage = { ...memory, set: async (k: string, v: unknown) => { if (full) throw new Error('quota'); await memory.set(k, v); } };
    const records = openRecordsSync({ storage, prefix: 'app:', retryMs: false });
    const onSaved = vi.fn();
    const { rerender } = renderHook(({ v }) => useAutosave(() => ({ primary: ['doc', { v }] }), { records, onSaved }), { initialProps: { v: 1 } });
    await vi.advanceTimersByTimeAsync(300);
    expect([backing.get('app:doc'), localStorage.getItem('doc')]).toEqual([{ v: 1 }, null]);
    expect(onSaved).toHaveBeenLastCalledWith(true);
    full = true;
    rerender({ v: 2 });
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).toHaveBeenLastCalledWith(false);
    expect([backing.get('app:doc'), records.get('doc')]).toEqual([{ v: 1 }, { v: 1 }]);
    await records.close();
  });
});

it('rolls back to the last save from another writer', async () => {
  vi.useFakeTimers();
  const { rerender } = renderHook(({ value }) => useAutosave(write(value)), { initialProps: { value: 'a' } });
  await vi.advanceTimersByTimeAsync(300);
  const { writeSession } = await import('./sessionStore');
  await writeSession(['doc', 'b']);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('storage full'); });
  rerender({ value: 'c' });
  await vi.advanceTimersByTimeAsync(300);
  expect(localStorage.getItem('doc')).toBe('"b"');
});

it('flushes a pending write to its original target before saving the new target', async () => {
  vi.useFakeTimers();
  const { rerender } = renderHook(({ key }) => useAutosave(
    () => ({ primary: [key, key] }), { revision: 1, target: [key] },
  ), { initialProps: { key: 'first' } });
  rerender({ key: 'second' });
  expect(localStorage.getItem('first')).toBe('"first"');
  expect(localStorage.getItem('second')).toBeNull();
  await vi.advanceTimersByTimeAsync(300);
  expect(localStorage.getItem('second')).toBe('"second"');
});

describe('useAutosave hold', () => {
  it('writes the save pending at the hold, then nothing while held, on a change, a pagehide, or an unmount', async () => {
    vi.useFakeTimers();
    const { result, rerender, unmount } = renderHook(({ v }) => useAutosave(write(v)), { initialProps: { v: 'a' } });
    result.current.hold();
    expect(localStorage.getItem('doc')).toBe('"a"');
    rerender({ v: 'replay' });
    await vi.advanceTimersByTimeAsync(300);
    window.dispatchEvent(new Event('pagehide'));
    unmount();
    await vi.advanceTimersByTimeAsync(300);
    expect(localStorage.getItem('doc')).toBe('"a"');
  });

  it('schedules a save once the last hold is released, and a second release does nothing', async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useAutosave(write(v), { revision: v }), { initialProps: { v: 'a' } });
    await vi.advanceTimersByTimeAsync(300);
    const first = result.current.hold();
    const second = result.current.hold();
    rerender({ v: 'b' });
    first();
    first();
    await vi.advanceTimersByTimeAsync(300);
    expect(localStorage.getItem('doc')).toBe('"a"');
    second();
    await vi.advanceTimersByTimeAsync(300);
    expect(localStorage.getItem('doc')).toBe('"b"');
  });
});

it('starts the latest capture on pagehide while another capture is writing', async () => {
  vi.useFakeTimers();
  const backing = new Map<string, unknown>();
  const memory = createMemoryAdapter(backing);
  let release = () => {};
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  let ordered = Promise.resolve();
  const set = vi.fn((key: string, value: unknown) => {
    ordered = ordered.then(async () => {
      if (value === 'first') await blocked;
      await memory.set(key, value);
    });
    return ordered;
  });
  const records = openRecordsSync({ storage: { ...memory, set }, prefix: '', retryMs: false });
  const { rerender } = renderHook(({ value }) => useAutosave(write(value), { records }), {
    initialProps: { value: 'first' },
  });
  await vi.advanceTimersByTimeAsync(300);
  rerender({ value: 'intermediate' });
  await vi.advanceTimersByTimeAsync(300);
  rerender({ value: 'latest' });
  window.dispatchEvent(new Event('pagehide'));
  expect(set.mock.calls).toEqual([['doc', 'first'], ['doc', 'latest']]);
  release();
  await vi.advanceTimersByTimeAsync(0);
  expect(backing.get('doc')).toBe('latest');
  await records.close();
});
