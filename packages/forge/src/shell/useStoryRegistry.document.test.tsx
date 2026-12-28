import { createMemoryAdapter, type RenderContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { LabContextProvider, type LabContextValue, TrialIdContext } from '@weasel-js/labkit';
import { useContext, useLayoutEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ShellConfig } from '../config';
import { meta, story } from '../story/define';
import { indexId } from '../story/indexPages';
import type { IndexEntry } from '../story/types';
import { FOLLOW_APP } from './globals';
import { installResizeObserver } from './labHarness';
import { type CaptureTrials, LoupeCaptureContext } from './loupe/captureContext';
import { LoupeProvider } from './loupe/CaptureInputs';
import { type StoryRegistry, useStoryRegistry } from './useStoryRegistry';
import { Workshop } from './Workshop';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

installResizeObserver();

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const b: IndexEntry = { id: 'x--b', title: 'X', name: 'B', exportName: 'B', file: '/x.stories.tsx' };
const c: IndexEntry = { id: 'y--c', title: 'Y', name: 'C', exportName: 'C', file: '/y.stories.tsx', isolate: 'uses 100vh' };
const xIndex: IndexEntry = { id: indexId('X'), title: 'X', name: 'Index', exportName: '', file: '/x.stories.tsx' };

const xModule = {
  default: meta({ title: 'X' }),
  A: story({ config: f.schema({ label: f.string('hi') }), render: ({ config }) => <button type="button">{config.label}</button> }),
  B: story({ render: () => <p>B</p>, viewport: { width: 320, height: 480 } }),
};
const yModule = { default: meta({ title: 'Y' }), C: story({ render: () => <p>C</p> }) };

const ctx = { config: {}, state: null, setConfig: () => {}, setState: () => {} } as unknown as RenderContext<unknown, unknown>;

function importers() {
  return {
    '/x.stories.tsx': vi.fn(() => Promise.resolve(xModule as unknown as Record<string, unknown>)),
    '/y.stories.tsx': vi.fn(() => Promise.resolve(yModule as unknown as Record<string, unknown>)),
  };
}

describe('useStoryRegistry in the document', () => {
  it('builds a pending instrument, loads the file when a trial renders it, and settles every story of the file', async () => {
    const imports = importers();
    const prepare = vi.fn();
    const { result } = renderHook(() => useStoryRegistry([a, b], { frameUrl: '/frame.html', importers: imports, setup: { prepare } }));
    const [pendingA, pendingB] = result.current.instruments;
    expect(pendingA?.config?.defaults()).toEqual({});
    expect(result.current.isReady('x--a')).toBe(false);
    expect(imports['/x.stories.tsx']).not.toHaveBeenCalled();

    renderWithIcons(<>{pendingA!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    expect(imports['/x.stories.tsx']).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledTimes(2);
    const [loadedA, loadedB] = result.current.instruments;
    expect(loadedA).not.toBe(pendingA);
    expect(loadedA?.config?.defaults()).toEqual({ label: 'hi' });
    expect(loadedB).not.toBe(pendingB);
    expect(result.current.isReady('x--b')).toBe(true);
    expect(loadedB?.stage?.size).toEqual({ width: 320, height: 480 });
  });

  it('loads through the committed importers, not an abandoned render\'s', async () => {
    const committed = importers();
    const abandoned = importers();
    let registry!: StoryRegistry;
    function Probe({ imports }: { imports: ReturnType<typeof importers> }): null {
      const r = useStoryRegistry([a, b], { frameUrl: '/frame.html', importers: imports });
      useLayoutEffect(() => { registry = r; });
      return null;
    }
    renderThenAbandon(committed, abandoned, (imports) => <Probe imports={imports} />);
    renderWithIcons(<>{registry.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(committed['/x.stories.tsx']).toHaveBeenCalledTimes(1));
    expect(abandoned['/x.stories.tsx']).not.toHaveBeenCalled();
  });

  it('loads a story asked for before its importer arrived, once the importers hold its file', async () => {
    const { result, rerender } = renderHook(({ imports }) => useStoryRegistry([a], { frameUrl: '/frame.html', importers: imports }), {
      initialProps: { imports: {} as Record<string, () => Promise<Record<string, unknown>>> },
    });
    const view = renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => {
      view.rerender(<>{result.current.instruments[0]!.render(ctx)}</>);
      expect(screen.getByText(/No importer for \/x\.stories\.tsx/)).toBeTruthy();
    });

    rerender({ imports: importers() });
    await waitFor(() => {
      view.rerender(<>{result.current.instruments[0]!.render(ctx)}</>);
      expect(result.current.isReady('x--a')).toBe(true);
    });
    view.unmount();
  });

  it('renders the fault in place of a story whose module fails to load', async () => {
    const imports = { '/x.stories.tsx': () => Promise.reject(new Error('syntax error in x')) };
    const { result } = renderHook(() => useStoryRegistry([a, b], { frameUrl: '/frame.html', importers: imports }));
    const { rerender } = renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.instruments[0]).not.toBe(undefined));
    await waitFor(() => {
      rerender(<>{result.current.instruments[0]!.render(ctx)}</>);
      expect(screen.getByRole('alert').textContent).toContain('syntax error in x');
    });
    expect(result.current.isReady('x--a')).toBe(false);
    expect(screen.getByRole('alert').textContent).toContain('import');
  });

  it("loads a component's index page from its files", async () => {
    const imports = importers();
    const { result } = renderHook(() => useStoryRegistry([a, b, xIndex], { frameUrl: '/frame.html', importers: imports }));
    renderWithIcons(<>{result.current.instruments[2]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady(xIndex.id)).toBe(true));
    expect(imports['/x.stories.tsx']).toHaveBeenCalledTimes(1);
    expect(result.current.instruments[2]?.title).toBe('X');
  });

  it("publishes an index page's trial to the Pixels lenses, as a story's", async () => {
    const { result } = renderHook(() => useStoryRegistry([a, b, xIndex], { frameUrl: '/frame.html', importers: importers() }));
    const got: { trials: CaptureTrials | null } = { trials: null };
    function Probe() {
      const capture = useContext(LoupeCaptureContext);
      useLayoutEffect(() => {
        got.trials = capture?.trials ?? null;
      });
      return null;
    }
    const tree = () => (
      <LabContextProvider value={{ instruments: [] } as unknown as LabContextValue}>
        <LoupeProvider captureBase="/">
          <Probe />
          <TrialIdContext.Provider value="trial-x">{result.current.instruments[2]!.render(ctx)}</TrialIdContext.Provider>
        </LoupeProvider>
      </LabContextProvider>
    );
    const { rerender } = renderWithIcons(tree());
    await waitFor(() => expect(result.current.isReady(xIndex.id)).toBe(true));
    rerender(tree());
    await waitFor(() => expect(got.trials?.get('trial-x')?.entry.id).toBe(xIndex.id));
    expect(got.trials?.get('trial-x')?.layout).toBe('fullscreen');
  });


  it('lets go of a story loaded from a file the index has since moved it out of', async () => {
    const moved = { ...a, file: '/moved.stories.tsx' };
    const movedModule = {
      default: meta({ title: 'X' }),
      A: story({ config: f.schema({ label: f.string('moved') }), render: () => <p>moved</p> }),
    } as unknown as Record<string, unknown>;
    const imports = { ...importers(), '/moved.stories.tsx': vi.fn(() => Promise.resolve(movedModule)) };
    const { result, rerender } = renderHook(({ entries }) => useStoryRegistry(entries, { frameUrl: '/frame.html', importers: imports }), {
      initialProps: { entries: [a] },
    });
    renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    rerender({ entries: [moved] });
    expect(result.current.isReady('x--a')).toBe(false);
    renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.instruments[0]?.config?.defaults()).toEqual({ label: 'moved' }));
  });

  it('reload drops a file and imports it again for the entries that had it', async () => {
    const imports = importers();
    const { result } = renderHook(() => useStoryRegistry([a, b], { frameUrl: '/frame.html', importers: imports }));
    const { rerender } = renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    act(() => result.current.reload('/x.stories.tsx'));
    expect(result.current.isReady('x--a')).toBe(false);
    rerender(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    expect(imports['/x.stories.tsx']).toHaveBeenCalledTimes(2);
  });

  it('keeps the reloaded file\'s stories when the import a reload replaced lands after it', async () => {
    const version = (label: string) => ({
      default: meta({ title: 'X' }),
      A: story({ config: f.schema({ label: f.string(label) }), render: () => <p>A</p> }),
    }) as unknown as Record<string, unknown>;
    let landOld!: () => void;
    const old = new Promise<Record<string, unknown>>((resolve) => { landOld = () => resolve(version('old')); });
    const load = vi.fn().mockReturnValueOnce(old).mockReturnValue(Promise.resolve(version('new')));
    const { result } = renderHook(() => useStoryRegistry([a], { frameUrl: '/frame.html', importers: { '/x.stories.tsx': load } }));
    const { rerender } = renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    act(() => result.current.reload('/x.stories.tsx'));
    rerender(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    await act(async () => { landOld(); await old; });
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({ label: 'new' });
  });

  it('keeps the reloaded index page when the import a reload replaced lands after it', async () => {
    const version = (text: string) => ({
      default: meta({ title: 'X' }),
      A: story({ render: () => <p>{text}</p> }),
    }) as unknown as Record<string, unknown>;
    let landOld!: () => void;
    const old = new Promise<Record<string, unknown>>((resolve) => { landOld = () => resolve(version('old')); });
    const load = vi.fn().mockReturnValueOnce(old).mockReturnValue(Promise.resolve(version('new')));
    const { result } = renderHook(() => useStoryRegistry([a, xIndex], { frameUrl: '/frame.html', importers: { '/x.stories.tsx': load } }));
    const page = () => (
      <LabContextProvider value={{ instruments: [] } as unknown as LabContextValue}>
        {result.current.instruments[1]!.render(ctx)}
      </LabContextProvider>
    );
    const { rerender } = renderWithIcons(page());
    act(() => result.current.reload('/x.stories.tsx'));
    rerender(page());
    await waitFor(() => expect(result.current.isReady(xIndex.id)).toBe(true));
    await act(async () => { landOld(); await old; });
    rerender(page());
    expect(screen.queryByText('old')).toBeNull();
    expect(screen.getAllByText('new').length).toBeGreaterThan(0);
  });

  it('loads an index page again when one of its other files is edited while it loads', async () => {
    const d: IndexEntry = { id: 'x--d', title: 'X', name: 'D', exportName: 'D', file: '/x2.stories.tsx' };
    const x2Module = { default: meta({ title: 'X' }), D: story({ render: () => <p>D</p> }) } as unknown as Record<string, unknown>;
    let landX!: () => void;
    const slow = new Promise<Record<string, unknown>>((resolve) => { landX = () => resolve(xModule as unknown as Record<string, unknown>); });
    const imports = { '/x.stories.tsx': vi.fn(() => slow), '/x2.stories.tsx': vi.fn(() => Promise.resolve(x2Module)) };
    const { result } = renderHook(() => useStoryRegistry([a, d, xIndex], { frameUrl: '/frame.html', importers: imports }));
    const page = () => (
      <LabContextProvider value={{ instruments: [] } as unknown as LabContextValue}>
        {result.current.instruments[2]!.render(ctx)}
      </LabContextProvider>
    );
    const { rerender } = renderWithIcons(page());
    await waitFor(() => expect(imports['/x2.stories.tsx']).toHaveBeenCalledTimes(1));
    act(() => result.current.reload('/x2.stories.tsx'));
    rerender(page());
    await act(async () => { landX(); await slow; });
    await waitFor(() => expect(result.current.isReady(xIndex.id)).toBe(true));
    expect(imports['/x2.stories.tsx']).toHaveBeenCalledTimes(2);
  });

  it('imports a failed file again as a sibling or the story itself is opened, once per opening', async () => {
    let failures = 2;
    const importer = vi.fn(() => failures-- > 0 ? Promise.reject(new Error('fetch failed')) : Promise.resolve(xModule as unknown as Record<string, unknown>));
    const { result } = renderHook(() => useStoryRegistry([a, b], { frameUrl: '/frame.html', importers: { '/x.stories.tsx': importer } }));
    const face = (n: number) => <>{result.current.instruments[n]!.render(ctx)}</>;
    const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

    const first = renderWithIcons(face(0));
    await settle();
    first.rerender(face(0));
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('fetch failed');
    expect(importer).toHaveBeenCalledTimes(1);

    const sibling = renderWithIcons(face(1));
    await settle();
    sibling.rerender(face(1));
    first.rerender(face(0));
    await settle();
    expect(importer).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('alert')).toHaveLength(2);

    first.unmount();
    renderWithIcons(face(0));
    await settle();
    expect(importer).toHaveBeenCalledTimes(3);
    expect(result.current.isReady('x--a')).toBe(true);
    expect(result.current.isReady('x--b')).toBe(true);
  });

  it('calls an isolated story ready only once its frame reports, though its file loaded for an inline sibling', async () => {
    const solo: IndexEntry = { ...b, isolate: 'uses 100vh' };
    const { result } = renderHook(() => useStoryRegistry([a, solo], { frameUrl: '/frame.html', importers: importers() }));
    renderWithIcons(<>{result.current.instruments[0]!.render(ctx)}</>);
    await waitFor(() => expect(result.current.isReady('x--a')).toBe(true));
    expect(result.current.isReady('x--b')).toBe(false);
  });
});

describe('Workshop in the document', () => {
  it('renders the story the hash names inside a story host, with no frame', async () => {
    location.hash = '#/x--a';
    const { container } = renderWithIcons(
      <Workshop index={[a, b]} frameUrl="/frame.html" importers={importers()} setup={{}} storage={createMemoryAdapter()} />,
    );
    // A lab, a trial and a story module under a loaded test run take more than testing-library's second.
    await waitFor(() => expect(screen.getByRole('button', { name: 'hi' })).toBeInTheDocument(), { timeout: 15_000 });
    const host = screen.getByRole('button', { name: 'hi' }).closest('.fg-story');
    expect(host).not.toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    history.replaceState(null, '', '/');
  });

  it('keeps an isolated story in a frame and never imports its module', async () => {
    location.hash = '#/y--c';
    const imports = importers();
    const { container } = renderWithIcons(
      <Workshop index={[a, c]} frameUrl="/frame.html" importers={imports} setup={{}} storage={createMemoryAdapter()} />,
    );
    await waitFor(() => expect(container.querySelector('iframe.fg-frame-view')).not.toBeNull(), { timeout: 5000 });
    expect(container.querySelector('iframe.fg-frame-view')?.getAttribute('src')).toBe('/frame.html#y--c');
    expect(imports['/y.stories.tsx']).not.toHaveBeenCalled();
    history.replaceState(null, '', '/');
  });
});

describe('the lab’s mode switch reaching trials', () => {
  const following: ShellConfig = {
    globals: {
      mode: {
        label: 'Mode',
        default: FOLLOW_APP,
        follows: (chrome) => chrome.mode,
        options: [
          { value: 'auto', label: 'Auto (OS)' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ],
      },
    },
  };
  const modes = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.map(([globals]) => (globals as { mode?: unknown }).mode);

  // One case per kind of trial: an index page must take the globals exactly as a story does.
  it.each([
    ['a story', 'x--a'],
    ['an index page', indexId('X')],
  ])('%s follows the switch while Mode is App, and a Mode picked in the toolbar overrides it', async (_kind, id) => {
    location.hash = `#/${id}`;
    const applyGlobals = vi.fn();
    renderWithIcons(
      <Workshop
        index={[a, b]}
        frameUrl="/frame.html"
        importers={importers()}
        setup={{ applyGlobals }}
        config={following}
        storage={createMemoryAdapter()}
      />,
    );
    await waitFor(() => expect(applyGlobals).toHaveBeenCalled(), { timeout: 15_000 });
    await waitFor(() => expect(modes(applyGlobals).at(-1)).toBe('auto'));

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /^Theme: Auto/ }));
    });
    await waitFor(() => expect(modes(applyGlobals).at(-1)).toBe('light'));

    const toolbar = within(screen.getByRole('toolbar', { name: 'Globals' }));
    expect(toolbar.getByRole('button', { name: /Mode/ })).toHaveTextContent('App');
    act(() => {
      fireEvent.click(toolbar.getByRole('button', { name: /Mode/ }));
    });
    fireEvent.click(await screen.findByRole('option', { name: 'Dark' }));
    await waitFor(() => expect(modes(applyGlobals).at(-1)).toBe('dark'));
    // The switch still styles the lab's own chrome; it just no longer reaches the trial.
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /^Theme: Light/ }));
    });
    await waitFor(() => expect(screen.getByRole('button', { name: /^Theme: Dark/ })).toBeInTheDocument());
    expect(modes(applyGlobals).at(-1)).toBe('dark');
    history.replaceState(null, '', '/');
  });
});
