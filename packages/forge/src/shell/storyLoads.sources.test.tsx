import { act, render, renderHook } from '@testing-library/react';
import { startTransition, Suspense, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { indexId } from '../story/indexPages';
import { librariesFrom } from '../story/library';
import type { IndexEntry, LoadedStory } from '../story/types';
import { type StoryLoads, type StoryLoadSource, useStoryLoads } from './storyLoads';

const entry = (name: string, file = '/x.stories.tsx'): IndexEntry => ({ id: `x--${name.toLowerCase()}`, title: 'X', name, exportName: name, file });
const page: IndexEntry = { id: indexId('X'), title: 'X', name: 'Index', exportName: '', file: '/x.stories.tsx' };
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A deferred import: `land` resolves it with a module holding `names`. */
function deferred() {
  let land!: (names: string[]) => void;
  const module = new Promise<Record<string, unknown>>((resolve) => {
    land = (names) => resolve(Object.fromEntries(names.map((n) => [n, {}])));
  });
  return { module, land };
}

const load: StoryLoadSource['load'] = (mod) => Object.keys(mod).map((name) => ({ id: `x--${name.toLowerCase()}`, exportName: name }) as LoadedStory);
const libraries = librariesFrom(undefined);

function source(index: readonly IndexEntry[], importers: StoryLoadSource['importers']): StoryLoadSource {
  return { index, importers, setup: {}, load, libraries };
}

const storiesOf = (loaded: unknown) =>
  (loaded as { kind: string; bundle?: { stories: LoadedStory[] } } | undefined)?.bundle?.stories.map((s) => s.exportName);

describe('useStoryLoads, as what an entry loads from changes', () => {
  it('drops a loaded index page when a story file joins its component, and sends it back to load', async () => {
    const before = [entry('A'), page];
    const after = [entry('A'), entry('D', '/x2.stories.tsx'), page];
    const importers = { '/x.stories.tsx': () => Promise.resolve({ A: {} }), '/x2.stories.tsx': () => Promise.resolve({ D: {} }) };
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: source(before, importers) });
    await act(async () => { result.current.request(page); await tick(); });
    expect(storiesOf(result.current.loaded.get(page.id))).toEqual(['A']);
    rerender(source(after, importers));
    act(() => result.current.prune(after));
    expect(result.current.loaded.has(page.id)).toBe(false);
    expect(result.current.generations.get(page.id)).toBe(1);
    await act(async () => { result.current.request(page); await tick(); });
    expect(storiesOf(result.current.loaded.get(page.id))).toEqual(['A', 'D']);
  });

  it("reloads the page of a component whose meta names an id, as its file is edited, and when another component's id moves", async () => {
    const named = { ...entry('A'), id: 'mine--a', metaId: 'mine' };
    const other = { ...entry('B', '/y.stories.tsx'), title: 'Y' };
    const own: IndexEntry = { ...page, id: 'mine:index' };
    const importers = { '/x.stories.tsx': () => Promise.resolve({ A: {} }) };
    const { result } = renderHook(() => useStoryLoads(source([named, other, own], importers)));
    const open = () => act(async () => { result.current.request(own); await tick(); });
    await open();
    expect(storiesOf(result.current.loaded.get(own.id))).toEqual(['A']);
    act(() => result.current.reload('/x.stories.tsx'));
    expect(result.current.loaded.has(own.id)).toBe(false);
    await open();
    act(() => result.current.prune([named, { ...other, metaId: 'why' }, own]));
    expect(result.current.loaded.has(own.id)).toBe(false);
  });

  it('drops a loaded index page when one of its story files leaves the index', async () => {
    const before = [entry('A'), entry('D', '/x2.stories.tsx'), page];
    const after = [entry('A'), page];
    const importers = { '/x.stories.tsx': () => Promise.resolve({ A: {} }), '/x2.stories.tsx': () => Promise.resolve({ D: {} }) };
    const { result } = renderHook(() => useStoryLoads(source(before, importers)));
    await act(async () => { result.current.request(page); await tick(); });
    expect(storiesOf(result.current.loaded.get(page.id))).toEqual(['A', 'D']);
    act(() => result.current.prune(after));
    expect(result.current.loaded.has(page.id)).toBe(false);
  });

  it('never publishes an index page loaded for stories the index has since changed', async () => {
    const before = [entry('A'), entry('B'), page];
    const after = [entry('A'), page];
    const slow = deferred();
    const importers = { '/x.stories.tsx': () => slow.module };
    const { result } = renderHook(() => useStoryLoads(source(before, importers)));
    act(() => result.current.request(page));
    act(() => result.current.prune(after));
    await act(async () => { slow.land(['A', 'B']); await tick(); });
    expect(result.current.loaded.has(page.id)).toBe(false);
  });

  it("keeps an index page loaded for its new stories over the load its old stories began", async () => {
    const before = [entry('A'), entry('B'), page];
    const after = [entry('A'), page];
    const slow = deferred();
    const importers = { '/x.stories.tsx': () => slow.module };
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: source(before, importers) });
    act(() => result.current.request(page));
    rerender(source(after, importers));
    act(() => result.current.prune(after));
    act(() => result.current.request(page));
    await act(async () => { slow.land(['A', 'B']); await tick(); });
    expect(storiesOf(result.current.loaded.get(page.id))).toEqual(['A']);
  });

  it('never publishes a story from the file the index has since moved it out of', async () => {
    const moved = entry('A', '/moved.stories.tsx');
    const before = [entry('A'), entry('B')];
    const after = [moved, entry('B')];
    const slow = deferred();
    const importers = { '/x.stories.tsx': () => slow.module, '/moved.stories.tsx': () => new Promise<Record<string, unknown>>(() => {}) };
    const { result } = renderHook(() => useStoryLoads(source(before, importers)));
    act(() => result.current.request(entry('B')));
    act(() => result.current.prune(after));
    await act(async () => { slow.land(['A', 'B']); await tick(); });
    expect(result.current.loaded.has('x--b')).toBe(true);
    expect(result.current.loaded.has('x--a')).toBe(false);
  });

  it('loads the new export of an explicit story id whose index entry names another', async () => {
    const before: IndexEntry = { ...entry('A'), id: 'x--pick' };
    const after: IndexEntry = { ...before, exportName: 'B' };
    const importers = { '/x.stories.tsx': () => Promise.resolve({ A: {}, B: {} }) };
    const exportOf = (loaded: unknown) => (loaded as { story?: LoadedStory } | undefined)?.story?.exportName;
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: source([before], importers) });
    await act(async () => { result.current.request(before); await tick(); });
    expect(exportOf(result.current.loaded.get('x--pick'))).toBe('A');
    rerender(source([after], importers));
    act(() => result.current.prune([after]));
    expect(result.current.loaded.has('x--pick')).toBe(false);
    await act(async () => { result.current.request(after); await tick(); });
    expect(result.current.faults.has('x--pick')).toBe(false);
    expect(exportOf(result.current.loaded.get('x--pick'))).toBe('B');
  });

  it('keeps a pending load whose removal a discarded render pruned', async () => {
    const both = [entry('A'), entry('B')];
    const slow = deferred();
    const importers = { '/x.stories.tsx': () => slow.module };
    let loads!: StoryLoads;
    // Prunes while rendering, as the registry does, then suspends when asked so React discards the render.
    function Pruning({ index, suspend }: { index: readonly IndexEntry[]; suspend: boolean }) {
      loads = useStoryLoads(source(index, importers));
      const [prunedFor, setPrunedFor] = useState(index);
      if (prunedFor !== index) {
        setPrunedFor(index);
        loads.prune(index);
      }
      if (suspend) throw new Promise(() => {});
      return null;
    }
    const view = render(<Suspense fallback={null}><Pruning index={both} suspend={false} /></Suspense>);
    act(() => loads.request(entry('A')));
    act(() => startTransition(() => view.rerender(<Suspense fallback={null}><Pruning index={[entry('B')]} suspend /></Suspense>)));
    await act(async () => { slow.land(['A', 'B']); await tick(); });
    expect(loads.loaded.has('x--a')).toBe(true);
  });
});

describe('useStoryLoads, as loads are joined and retried', () => {
  it('settles a story that left the index and came back from the load its file already holds', async () => {
    const both = [entry('A'), entry('B')];
    const importer = vi.fn(() => Promise.resolve({ A: {}, B: {} }));
    const importers = { '/x.stories.tsx': importer };
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: source(both, importers) });
    await act(async () => { result.current.request(both[0]!); await tick(); });
    expect(result.current.loaded.has('x--b')).toBe(true);
    const onlyA = [entry('A')];
    rerender(source(onlyA, importers));
    act(() => result.current.prune(onlyA));
    expect(result.current.loaded.has('x--b')).toBe(false);
    rerender(source(both, importers));
    act(() => result.current.prune(both));
    await act(async () => { result.current.request(both[1]!); await tick(); });
    expect(result.current.loaded.has('x--b')).toBe(true);
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('bumps a changed entry nobody asked for in the document, so its frame loads it again', () => {
    const before = [entry('A')];
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: source(before, {}) });
    const after = [{ ...entry('A'), exportName: 'A2' }];
    rerender(source(after, {}));
    act(() => result.current.prune(after));
    expect(result.current.generations.get('x--a')).toBe(1);
  });

  it('publishes an index page in flight with a failed file once another request retries that file', async () => {
    const f2 = deferred();
    let calls = 0;
    const importers = {
      '/x.stories.tsx': () => (++calls === 1 ? Promise.reject(new Error('fetch failed')) : new Promise<Record<string, unknown>>(() => {})),
      '/x2.stories.tsx': () => f2.module,
    };
    const index = [entry('A'), entry('D', '/x2.stories.tsx'), page];
    const { result } = renderHook(() => useStoryLoads(source(index, importers)));
    await act(async () => { result.current.request(page); await tick(); });
    // A story of the failed file is opened: its request imports the file again, and that import is still pending.
    await act(async () => { result.current.request(index[0]!); await tick(); });
    await act(async () => { f2.land(['D']); await tick(); });
    expect(result.current.loaded.get(page.id)?.kind).toBe('index');
  });

  it('sends a published page and the faulted stories back to load when a retry of their file succeeds', async () => {
    let calls = 0;
    let land!: (mod: Record<string, unknown>) => void;
    const importers = {
      '/x.stories.tsx': () => (++calls === 1 ? Promise.reject(new Error('fetch failed')) : new Promise<Record<string, unknown>>((resolve) => { land = resolve; })),
    };
    const index = [entry('A'), entry('B'), page];
    const { result } = renderHook(() => useStoryLoads(source(index, importers)));
    await act(async () => { result.current.request(index[0]!); await tick(); });
    expect(result.current.faults.get('x--b')?.message).toBe('fetch failed');
    await act(async () => { result.current.request(page); await tick(); });
    await act(async () => { land({ A: {}, B: {} }); await tick(); });
    // The page asked, so it settled from the retry; the stories its failure faulted are sent back to load.
    expect(result.current.loaded.get(page.id)?.kind).toBe('index');
    expect(result.current.faults.has('x--a')).toBe(false);
    expect(result.current.faults.has('x--b')).toBe(false);
    expect(result.current.generations.get('x--b')).toBe(1);
    expect(result.current.generations.has(page.id)).toBe(false);
    await act(async () => { result.current.request(index[1]!); await tick(); });
    expect(result.current.loaded.has('x--b')).toBe(true);
    expect(calls).toBe(2);
  });

  it('prepares an index page once for every face asking while it loads, and afresh once one of its files is reloaded', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const prepare = vi.fn(() => held);
    const index = [entry('A'), page];
    const live = { ...source(index, { '/x.stories.tsx': () => Promise.resolve({ A: {} }) }), setup: { prepare } };
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => { result.current.request(page); await tick(); });
    await act(async () => { result.current.request(page); await tick(); });
    expect(prepare).toHaveBeenCalledTimes(1);
    act(() => result.current.reload('/x.stories.tsx'));
    await act(async () => { result.current.request(page); await tick(); });
    expect(prepare).toHaveBeenCalledTimes(2);
    await act(async () => { release(); await tick(); });
    expect(result.current.loaded.get(page.id)?.kind).toBe('index');
  });

  it('imports a file that always fails a bounded number of times with its page and a story both open', async () => {
    const importer = vi.fn(() => Promise.reject(new Error('fetch failed')));
    const index = [entry('A'), page];
    const { result } = renderHook(() => useStoryLoads(source(index, { '/x.stories.tsx': importer })));
    await act(async () => {
      result.current.request(page);
      result.current.request(index[0]!);
      await tick();
      await tick();
    });
    expect(result.current.faults.get('x--a')?.message).toBe('fetch failed');
    expect(importer.mock.calls.length).toBeLessThanOrEqual(2);
    expect(result.current.generations.size).toBe(0);
  });
});
