import { act, fireEvent, render, screen } from '@testing-library/react';
import { f } from '@weasel-js/labkit/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StoryGlobals } from '../../protocol/messages';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import type { LoadedStory, StoryContext } from '../../story/types';
import { type IndexEnv, IndexEnvContext, IndexStory } from './IndexPage';

const loaded = (spec: unknown) => loadNativeModule({ default: meta({ title: 'ui/Cell' }), Only: spec }, 'ui/Cell')[0]!;

function page(only: LoadedStory, globals: StoryGlobals = {}, onError: (error: unknown) => void = () => {}) {
  const env: IndexEnv = { title: 'ui/Cell', stories: [only], descriptions: {}, globals, decorators: [], open: () => {}, onError };
  return (
    <IndexEnvContext.Provider value={env}>
      <IndexStory story={only} />
    </IndexEnvContext.Provider>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('a cell away from the viewport', () => {
  it('builds its state when it first comes near, and keeps it from then on', () => {
    let report: (near: boolean) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(heard: IntersectionObserverCallback) {
          report = (near) => act(() => heard([{ isIntersecting: near, rootBounds: null } as IntersectionObserverEntry], this as never));
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const initialState = vi.fn(() => ({ count: 0 }));
    const only = loaded(
      story<Record<string, never>, { count: number }>({
        initialState,
        render: ({ state, setState }) => <button type="button" onClick={() => setState({ count: state.count + 1 })}>{state.count}</button>,
      }),
    );
    render(page(only));
    expect(initialState).not.toHaveBeenCalled();
    report(true);
    fireEvent.click(screen.getByRole('button'));
    report(false);
    expect(screen.queryByRole('button')).toBeNull();
    report(true);
    expect(screen.getByRole('button').textContent).toBe('1');
    expect(initialState).toHaveBeenCalledTimes(1);
  });
});

describe('a specimen that threw', () => {
  it('renders again once the globals it threw under change, and not before', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const only = loaded(
      story({
        render: ({ globals }) => {
          if (globals.mode === 'dark') throw new Error('no dark');
          return <p>drawn</p>;
        },
      }),
    );
    const onError = vi.fn();
    const { rerender } = render(page(only, { mode: 'dark' }, onError));
    expect(screen.getByText('no dark')).toBeTruthy();
    rerender(page(only, { mode: 'dark' }, onError));
    expect(onError).toHaveBeenCalledTimes(1);
    rerender(page(only, { mode: 'light' }, onError));
    expect(screen.getByText('drawn')).toBeTruthy();
    vi.mocked(console.error).mockRestore();
  });
});

describe("a specimen's setConfig", () => {
  /** A cell on `defaults`, with its story's context as last rendered. */
  function specimen(defaults: () => unknown) {
    let ctx: StoryContext | undefined;
    const only = loaded(story({ render: (held) => ((ctx = held as StoryContext), null) }));
    render(page({ ...only, config: { ...f.schema({}), defaults } }));
    return {
      config: () => ctx!.config,
      write: (path: string, value: unknown) => act(() => ctx!.setConfig(path, value)),
    };
  }

  it('sets a dotted path and leaves the rest', () => {
    const { config, write } = specimen(() => ({ grid: { snap: false, size: 4 } }));
    write('grid.snap', true);
    expect(config()).toEqual({ grid: { snap: true, size: 4 } });
  });

  it("replaces the whole config at '', as in the story's own trial", () => {
    const { config, write } = specimen(() => ({ label: 'Go', size: 2 }));
    write('', { label: 'Save' });
    expect(config()).toEqual({ label: 'Save' });
  });

  it('writes a list entry by its index, keeping a list', () => {
    const { config, write } = specimen(() => ({ items: [{ label: 'a' }, { label: 'b' }] }));
    write('items.0.label', 'z');
    expect(config()).toEqual({ items: [{ label: 'z' }, { label: 'b' }] });
  });
});
