import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { librariesFrom } from '../story/library';
import type { IndexEntry, LoadedStory } from '../story/types';
import { type StoryLoadSource, useStoryLoads } from './storyLoads';

const entry = (name: string): IndexEntry => ({ id: `x--${name.toLowerCase()}`, title: 'X', name, exportName: name, file: '/x.stories.tsx' });
const index = [entry('A'), entry('B'), entry('C')];

function source(prepare: (story: LoadedStory) => Promise<void>): StoryLoadSource {
  const mod = { A: {}, B: {}, C: {} };
  return {
    index,
    importers: { '/x.stories.tsx': () => Promise.resolve(mod) },
    setup: { prepare },
    load: () => index.map((e) => ({ id: e.id, exportName: e.exportName }) as LoadedStory),
    libraries: librariesFrom(undefined),
  };
}

describe('useStoryLoads', () => {
  it('loads and prepares a file once for every entry asked for while it loads, and keeps what landed', async () => {
    const prepare = vi.fn(() => Promise.resolve());
    const live = source(prepare);
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => {
      for (const e of index) result.current.request(e);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(prepare).toHaveBeenCalledTimes(3);
    const first = result.current.loaded.get('x--a');
    expect(first).toBeDefined();
    await act(async () => {
      result.current.request(index[1]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(result.current.loaded.get('x--a')).toBe(first);
  });

  it('loads a file again after a reload', async () => {
    const prepare = vi.fn(() => Promise.resolve());
    const live = source(prepare);
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    act(() => result.current.reload('/x.stories.tsx'));
    expect(result.current.loaded.has('x--a')).toBe(false);
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(prepare).toHaveBeenCalledTimes(6);
    expect(result.current.loaded.has('x--b')).toBe(true);
  });

  it('faults only the entry asked for when its export is gone, leaving its siblings loaded', async () => {
    const stale = entry('D');
    const live = { ...source(() => Promise.resolve()), index: [...index, stale] };
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => {
      result.current.request(entry('A'));
      result.current.request(stale);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.faults.get('x--d')?.message).toMatch(/no story export "D"/);
    expect(result.current.faults.has('x--a')).toBe(false);
    expect(result.current.faults.has('x--b')).toBe(false);
    expect(result.current.loaded.has('x--a')).toBe(true);
  });

  it('faults only the story whose preparation fails', async () => {
    const prepare = vi.fn((story: LoadedStory) => (story.exportName === 'B' ? Promise.reject(new Error('B broke')) : Promise.resolve()));
    const live = source(prepare);
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => {
      for (const e of index) result.current.request(e);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.faults.get('x--b')?.message).toBe('B broke');
    expect(result.current.faults.has('x--a')).toBe(false);
    expect(result.current.loaded.has('x--a')).toBe(true);
    expect(result.current.loaded.has('x--c')).toBe(true);
    expect(result.current.loaded.has('x--b')).toBe(false);
  });

  it('drops the stories a file had when loading it again fails', async () => {
    const live = source(() => Promise.resolve());
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: live });
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.loaded.has('x--a')).toBe(true);
    const broken: StoryLoadSource = { ...live, setup: { prepare: () => Promise.resolve() }, load: () => { throw new Error('load broke'); } };
    rerender(broken);
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.faults.get('x--a')?.message).toBe('load broke');
    expect(result.current.loaded.has('x--a')).toBe(false);
    expect(result.current.loaded.has('x--b')).toBe(false);
  });

  it('imports a file again on the next request after its import fails', async () => {
    const live = source(() => Promise.resolve());
    const mod = { A: {}, B: {}, C: {} };
    const importer = vi.fn().mockRejectedValueOnce(new Error('fetch failed')).mockResolvedValue(mod);
    const flaky: StoryLoadSource = { ...live, importers: { '/x.stories.tsx': importer } };
    const { result } = renderHook(() => useStoryLoads(flaky));
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.faults.get('x--a')?.message).toBe('fetch failed');
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(importer).toHaveBeenCalledTimes(2);
    expect(result.current.faults.has('x--a')).toBe(false);
    expect(result.current.loaded.has('x--a')).toBe(true);
  });

  it('keeps the load started under a new setup when the old one lands after it', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    const live = source(() => held);
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: live });
    act(() => result.current.request(index[0]!));
    const prepared: LoadedStory[] = [];
    const fresh: StoryLoadSource = { ...live, setup: { prepare: (story) => { prepared.push(story); return Promise.resolve(); } } };
    rerender(fresh);
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    const loaded = result.current.loaded.get('x--a');
    expect(loaded?.kind === 'story' && prepared.includes(loaded.story)).toBe(true);
    await act(async () => {
      release();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.loaded.get('x--a')).toBe(loaded);
  });

  it('lets go of a file that leaves the index, importing it afresh if it comes back', async () => {
    const live = source(() => Promise.resolve());
    const mod = { A: {}, B: {}, C: {} };
    const importer = vi.fn(() => Promise.resolve(mod));
    const counted: StoryLoadSource = { ...live, importers: { '/x.stories.tsx': importer } };
    const { result } = renderHook(() => useStoryLoads(counted));
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    act(() => result.current.prune([]));
    expect(result.current.loaded.size).toBe(0);
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(importer).toHaveBeenCalledTimes(2);
    expect(result.current.loaded.has('x--a')).toBe(true);
  });

  it('faults the story whose importer throws before returning its promise', async () => {
    const live = source(() => Promise.resolve());
    const throwing: StoryLoadSource = { ...live, importers: { '/x.stories.tsx': () => { throw new Error('lookup failed'); } } };
    const { result } = renderHook(() => useStoryLoads(throwing));
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.faults.get('x--a')?.message).toBe('lookup failed');
  });

  it("publishes a story once its own preparation finishes, while a sibling's is still pending", async () => {
    const stuck = new Promise<void>(() => {});
    const live = source((story) => (story.exportName === 'B' ? stuck : Promise.resolve()));
    const { result } = renderHook(() => useStoryLoads(live));
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.loaded.has('x--a')).toBe(true);
    expect(result.current.loaded.has('x--c')).toBe(true);
    expect(result.current.loaded.has('x--b')).toBe(false);
  });

  it('sends the stories asked for back to load when a function among the parameters changes, and not for an equal copy', async () => {
    const live = source(() => Promise.resolve());
    const format = (n: number) => String(n);
    const withFormat = (f: (n: number) => string, extra = {}): StoryLoadSource => ({ ...live, setup: { ...live.setup, parameters: { format: f, ...extra } } });
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: withFormat(format) });
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    rerender(withFormat(format));
    expect(result.current.loaded.has('x--a')).toBe(true);
    rerender(withFormat((n) => `#${n}`));
    expect(result.current.loaded.has('x--a')).toBe(false);
    expect(result.current.generations.get('x--a')).toBe(1);
  });

  it('sends every story asked for back to load, prepared afresh, when the setup changes', async () => {
    const live = source(() => Promise.resolve());
    const { result, rerender } = renderHook((props: StoryLoadSource) => useStoryLoads(props), { initialProps: live });
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.loaded.has('x--a')).toBe(true);
    rerender({ ...live, setup: { ...live.setup } });
    expect(result.current.loaded.has('x--a')).toBe(true);
    const prepared: LoadedStory[] = [];
    rerender({ ...live, setup: { prepare: (story) => { prepared.push(story); return Promise.resolve(); } } });
    expect(result.current.loaded.has('x--a')).toBe(false);
    expect(result.current.generations.get('x--a')).toBe(1);
    expect(result.current.generations.has('x--c')).toBe(false);
    await act(async () => {
      result.current.request(index[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    const loaded = result.current.loaded.get('x--a');
    expect(loaded?.kind === 'story' && prepared.includes(loaded.story)).toBe(true);
  });
});
