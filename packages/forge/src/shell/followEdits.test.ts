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

const IMPORTERS_PATH = '/@id/__x00__virtual:forge/importers.js';
/** The payload of vite's update at `timestamp`, accepted at each of `paths`. */
const update = (timestamp: number, ...paths: string[]) => ({
  type: 'update',
  updates: paths.map((acceptedPath) => ({ type: 'js-update', path: acceptedPath, acceptedPath, timestamp })),
});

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
    emit('forge:story', { file: '/edited.stories.tsx', revision: 1 });
    emit('vite:beforeUpdate', update(1, IMPORTERS_PATH));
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
    emit('forge:story', { file: '/a.stories.tsx', revision: 1 });
    emit('forge:story', { file: '/b.stories.tsx', revision: 1 });
    emit('vite:beforeUpdate', update(1, IMPORTERS_PATH));
    expect(w.reloadStory).not.toHaveBeenCalled();
    const next = {} as FrameImporters;
    edits.importers(next, 1);
    expect(w.setImporters).toHaveBeenCalledWith(next);
    expect(w.reloadStory.mock.calls).toEqual([['/a.stories.tsx'], ['/b.stories.tsx']]);
    edits.importers(next, 1);
    expect(w.reloadStory).toHaveBeenCalledTimes(2);
  });

  /** Two edits, the second pushed while the importers of the first are still loading. */
  function twoQuickEdits() {
    const { events, emit } = hot();
    const w = workshop();
    const edits = followEdits(events, w);
    emit('forge:story', { file: '/a.stories.tsx', revision: 1 });
    emit('vite:beforeUpdate', update(1, IMPORTERS_PATH));
    emit('forge:story', { file: '/b.stories.tsx', revision: 2 });
    emit('vite:beforeUpdate', update(2, IMPORTERS_PATH));
    return { w, edits, first: {} as FrameImporters, second: {} as FrameImporters };
  }

  it('reloads each of two quick edits from its own importers', () => {
    const { w, edits, first, second } = twoQuickEdits();
    edits.importers(first, 1);
    expect(w.reloadStory.mock.calls).toEqual([['/a.stories.tsx']]);
    edits.importers(second, 2);
    expect(w.reloadStory.mock.calls).toEqual([['/a.stories.tsx'], ['/b.stories.tsx']]);
  });

  it('reloads both of two quick edits from the newer importers, and ignores the older ones landing after', () => {
    const { w, edits, first, second } = twoQuickEdits();
    edits.importers(second, 2);
    expect(w.reloadStory.mock.calls).toEqual([['/a.stories.tsx'], ['/b.stories.tsx']]);
    edits.importers(first, 1);
    expect(w.setImporters.mock.calls).toHaveLength(1);
    expect(w.setImporters.mock.calls[0]).toEqual([second]);
    expect(w.reloadStory).toHaveBeenCalledTimes(2);
  });

  it('orders importers by when the server sent their updates, not by timestamp', () => {
    const { events, emit } = hot();
    const w = workshop();
    const edits = followEdits(events, w);
    emit('forge:story', { file: '/a.stories.tsx', revision: 1 });
    emit('forge:story', { file: '/b.stories.tsx', revision: 2 });
    emit('vite:beforeUpdate', update(2, IMPORTERS_PATH));
    emit('vite:beforeUpdate', update(1, IMPORTERS_PATH));
    edits.importers({}, 2);
    edits.importers({}, 1);
    expect(w.reloadStory.mock.calls).toEqual([['/b.stories.tsx'], ['/a.stories.tsx']]);
  });

  it('leaves a story alone whose component took its own update, unless that update is then passed on', () => {
    const { events, emit } = hot();
    const w = workshop();
    const edits = followEdits(events, w);
    emit('forge:story', { file: '/a.stories.tsx', revision: 1 });
    emit('vite:beforeUpdate', update(1, '/Button.tsx'));
    emit('forge:story', { file: '/b.stories.tsx', revision: 2 });
    emit('vite:beforeUpdate', update(2, IMPORTERS_PATH));
    edits.importers({}, 2);
    expect(w.reloadStory.mock.calls).toEqual([['/b.stories.tsx']]);

    // `hot.invalidate()` sends the module's importers the update again, at the timestamp it had.
    emit('forge:story', { file: '/a.stories.tsx', revision: 3 });
    emit('vite:beforeUpdate', update(3, '/Button.tsx'));
    emit('vite:beforeUpdate', update(3, IMPORTERS_PATH));
    edits.importers({}, 3);
    expect(w.reloadStory.mock.calls).toEqual([['/b.stories.tsx'], ['/a.stories.tsx']]);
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
