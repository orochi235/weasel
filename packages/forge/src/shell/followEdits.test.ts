import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameImporters } from '../frame/mountFrame';
import type { ComponentGraph } from '../story/types';
import { followEdits, type HotEvents } from './followEdits';
import { createRevision } from './loupe/captureContext';
import { endpoint, hosts, payload, request, settle, shown, stubBitmaps } from './loupe/pixels.fixture';
import { LENS_REST_MS } from '@weasel-js/labkit/loupe';
import { createPixelsSource } from './loupe/pixelsSource';
import type { MountedWorkshop } from './mountWorkshop';

/** vite's `import.meta.hot`, as far as the workshop listens: the test emits what the plugin would push. */
function hot() {
  const listeners = new Map<string, ((data: never) => void)[]>();
  const events: HotEvents = {
    on: (event, listener) => void listeners.set(event, [...(listeners.get(event) ?? []), listener]),
    off: (event, listener) => void listeners.set(event, (listeners.get(event) ?? []).filter((registered) => registered !== listener)),
  };
  const emit = (event: string, data?: unknown) => {
    for (const listener of listeners.get(event) ?? []) listener(data as never);
  };
  return { events, emit };
}

function workshop(revise: () => void = () => {}) {
  return {
    setIndex: vi.fn(),
    setImporters: vi.fn(),
    reloadStory: vi.fn(),
    setDependencies: vi.fn(),
    revise: vi.fn(revise),
    unmount: vi.fn(),
  } satisfies MountedWorkshop;
}

beforeEach(stubBitmaps);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('followEdits', () => {
  it('stops delivering hot updates after disposal', () => {
    const { events, emit } = hot();
    const previous = workshop();
    const edits = followEdits(events, previous);
    edits.dispose();
    const current = workshop();
    followEdits(events, current);

    emit('forge:index', []);
    emit('forge:deps', {});
    emit('forge:story', { file: '/edited.stories.tsx' });
    emit('vite:beforeUpdate');
    edits.importers({} as FrameImporters);
    edits.dependencies({} as ComponentGraph);

    expect(previous.setIndex).not.toHaveBeenCalled();
    expect(previous.setDependencies).not.toHaveBeenCalled();
    expect(previous.setImporters).not.toHaveBeenCalled();
    expect(previous.revise).not.toHaveBeenCalled();
    expect(current.setIndex).toHaveBeenCalledWith([]);
    expect(current.setDependencies).toHaveBeenCalledWith({});
    expect(current.revise).toHaveBeenCalledTimes(2);
  });

  it('reloads each edited story once the importers that fetch it arrive', () => {
    const { events, emit } = hot();
    const w = workshop();
    const edits = followEdits(events, w);
    emit('forge:story', { file: '/a.stories.tsx' });
    emit('forge:story', { file: '/b.stories.tsx' });
    expect(w.reloadStory).not.toHaveBeenCalled();
    const next = {} as FrameImporters;
    edits.importers(next);
    expect(w.setImporters).toHaveBeenCalledWith(next);
    expect(w.reloadStory.mock.calls).toEqual([['/a.stories.tsx'], ['/b.stories.tsx']]);
    edits.importers(next);
    expect(w.reloadStory).toHaveBeenCalledTimes(2);
  });

  it('keeps a pushed graph over the initial one deps.js loaded after it', () => {
    const { events, emit } = hot();
    const w = workshop();
    const edits = followEdits(events, w);
    const pushed = { A: { source: 'new.tsx' } } as unknown as ComponentGraph;
    emit('forge:deps', pushed);
    edits.dependencies({ A: { source: 'old.tsx' } } as unknown as ComponentGraph);
    expect(w.setDependencies.mock.calls).toEqual([[pushed]]);
  });

  it('applies the initial graph when nothing was pushed before it', () => {
    const w = workshop();
    const initial = { A: { source: 'a.tsx' } } as unknown as ComponentGraph;
    followEdits(hot().events, w).dependencies(initial);
    expect(w.setDependencies).toHaveBeenCalledWith(initial);
  });

  it('marks every capture stale on a stylesheet-only update', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const revision = createRevision();
    const source = createPixelsSource({
      base: '/',
      payloadFor: () => payload('story-a'),
      fetch,
      revision: revision.get,
      subscribeRevision: revision.subscribe,
    });
    const { events, emit } = hot();
    followEdits(events, workshop(revision.bump));
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    await vi.advanceTimersByTimeAsync(0);
    posts[0]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);

    emit('vite:beforeUpdate', { type: 'update', updates: [{ type: 'css-update', path: '/src/button.css', acceptedPath: '/src/button.css', timestamp: 1 }] });
    expect(shown(slot)).toBe(false);
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    expect(posts).toHaveLength(2);
    handle.detach();
  });
});
