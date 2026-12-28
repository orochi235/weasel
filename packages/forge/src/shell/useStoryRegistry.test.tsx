import { Profiler, type ReactNode } from 'react';
import { Lab } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type FromFrame, stableStringify } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { connectFrame, flush, installResizeObserver } from './labHarness';
import { useStoryRegistry } from './useStoryRegistry';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const b: IndexEntry = { id: 'x--b', title: 'X', name: 'B', exportName: 'B', file: '/x.stories.tsx' };
const index = [a, b];
const options = { frameUrl: '/frame.html' };

const readyWith = (label: string): Extract<FromFrame, { type: 'ready' }> => ({
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string(label) })),
  layout: 'centered',
  viewport: null,
});

function mount() {
  return renderHook(({ entries }) => useStoryRegistry(entries, options), { initialProps: { entries: index } });
}

describe('useStoryRegistry', () => {
  it('keeps the list’s identity across re-renders with the same index', () => {
    const { result, rerender } = mount();
    const first = result.current.instruments;
    rerender({ entries: index });
    expect(result.current.instruments).toBe(first);
    expect(first.map((i) => i.name)).toEqual(['x--a', 'x--b']);
  });

  it('replaces exactly the readied story’s instrument when its description is new', () => {
    const { result } = mount();
    const [beforeA, beforeB] = result.current.instruments;
    act(() => result.current.onReady(a, readyWith('hi')));
    const [afterA, afterB] = result.current.instruments;
    expect(afterA).not.toBe(beforeA);
    expect(afterB).toBe(beforeB);
    expect(afterA?.config?.defaults()).toEqual({ label: 'hi' });
  });

  it('keeps the list’s identity when a ready repeats the description', () => {
    const { result } = mount();
    act(() => result.current.onReady(a, readyWith('hi')));
    const list = result.current.instruments;
    act(() => result.current.onReady(a, readyWith('hi')));
    expect(result.current.instruments).toBe(list);
  });

  it('appends the declared globals to every story’s schema, provisional or described', () => {
    const globals = { mode: { label: 'Mode', default: 'auto', options: [{ value: 'dark', label: 'Dark' }] } };
    const { result } = renderHook(() => useStoryRegistry(index, { ...options, globals }));
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({ $globals: { mode: 'lab' } });
    act(() => result.current.onReady(a, readyWith('hi')));
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({ label: 'hi', $globals: { mode: 'lab' } });
    expect(result.current.instruments[1]?.config?.defaults()).toEqual({ $globals: { mode: 'lab' } });
  });

  it('forgets what a frame reported once the frame is replaced: a new frame URL, or a reload of its file', () => {
    const { result, rerender } = renderHook(({ frameUrl }) => useStoryRegistry(index, { frameUrl }), {
      initialProps: { frameUrl: '/frame.html' },
    });
    act(() => result.current.onReady(a, readyWith('hi')));
    act(() => result.current.onReady(b, readyWith('b')));
    rerender({ frameUrl: '/next/frame.html' });
    expect(result.current.isReady('x--a')).toBe(false);
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({});
    act(() => result.current.onReady(a, readyWith('hi')));
    act(() => result.current.reload('/x.stories.tsx'));
    expect(result.current.isReady('x--a')).toBe(false);
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({});
  });

  it('forgets what a frame reported once its story has rendered in the document since', () => {
    const importers = { '/x.stories.tsx': () => new Promise<Record<string, unknown>>(() => {}) };
    const isolated = index.map((entry) => ({ ...entry, isolate: 'uses 100vh' }));
    type Props = { entries: IndexEntry[]; inDocument: boolean };
    const { result, rerender } = renderHook(
      ({ entries, inDocument }: Props) => useStoryRegistry(entries, { ...options, ...(inDocument ? { importers } : {}) }),
      { initialProps: { entries: index, inDocument: false } as Props },
    );
    const report = () => act(() => result.current.onReady(a, readyWith('hi')));
    report();
    rerender({ entries: index, inDocument: true });
    rerender({ entries: index, inDocument: false });
    expect(result.current.isReady('x--a')).toBe(false);
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({});

    rerender({ entries: isolated, inDocument: true });
    report();
    expect(result.current.isReady('x--a')).toBe(true);
    rerender({ entries: index, inDocument: true });
    rerender({ entries: isolated, inDocument: true });
    expect(result.current.isReady('x--a')).toBe(false);
  });

  it('forgets a story that leaves the index, so its return starts provisional', () => {
    const { result, rerender } = mount();
    act(() => result.current.onReady(a, readyWith('hi')));
    rerender({ entries: [b] });
    expect(result.current.instruments.map((i) => i.name)).toEqual(['x--b']);
    rerender({ entries: index });
    expect(result.current.instruments[0]?.config?.defaults()).toEqual({});
  });

  it('forgets a departed story in the commit that drops it', () => {
    let commits = 0;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Profiler id="registry" onRender={() => { commits++; }}>{children}</Profiler>
    );
    const { result, rerender } = renderHook(({ entries }) => useStoryRegistry(entries, options), {
      initialProps: { entries: index },
      wrapper,
    });
    act(() => result.current.onReady(a, readyWith('hi')));
    const before = commits;
    rerender({ entries: [b] });
    expect(commits - before).toBe(1);
  });
});

describe('useStoryRegistry under a lab', () => {
  installResizeObserver();

  const conditional: Extract<FromFrame, { type: 'ready' }> = {
    type: 'ready',
    schema: describeSchema(f.schema({ show: f.boolean(true), size: f.number(4).showIf((c) => c.show === true) })),
    layout: 'centered',
    viewport: null,
  };

  function RegistryLab() {
    const registry = useStoryRegistry([a], options);
    return <Lab instruments={registry.instruments} opening={[a.id]} />;
  }

  it('follows the frame’s answers in the settings panel without other input', async () => {
    const view = renderWithIcons(<RegistryLab />);
    const { frame } = connectFrame(view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement);
    frame.send(conditional);
    await flush();
    expect(screen.getByLabelText('Size')).toBeTruthy();
    frame.send({
      type: 'answers',
      answers: { configKey: stableStringify({ show: true, size: 4 }), hidden: ['size'], errors: {} },
    });
    await flush();
    expect(screen.queryByLabelText('Size')).toBeNull();
    frame.close();
  });

  it('settles an edited story’s schema when its frame reports before the workshop hears the edit', async () => {
    const reloads: ((file: string) => void)[] = [];
    function ReloadingLab() {
      const registry = useStoryRegistry([a], options);
      reloads.push(registry.reload);
      return <Lab instruments={registry.instruments} opening={[a.id]} />;
    }
    const view = renderWithIcons(<ReloadingLab />);
    const first = view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement;
    const { frame: before } = connectFrame(first);
    before.send(readyWith('old'));
    await flush();
    // The frame reloaded itself for the edit and reports the new schema first; the report is dropped with the frame.
    before.send(conditional);
    await flush();
    act(() => reloads.at(-1)!(a.file));
    await flush();
    const second = view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement;
    expect(second).not.toBe(first);
    const { frame: after } = connectFrame(second);
    after.send(conditional);
    await flush();
    expect(screen.getByLabelText('Size')).toBeTruthy();
    before.close();
    after.close();
  });

  it('keeps the instrument when an answer arrives for a config no trial holds', async () => {
    const instruments: unknown[] = [];
    function Spy() {
      const registry = useStoryRegistry([a], options);
      instruments.push(registry.instruments[0]);
      return <Lab instruments={registry.instruments} opening={[a.id]} />;
    }
    const view = renderWithIcons(<Spy />);
    const { frame, received } = connectFrame(view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement);
    frame.send(conditional);
    await flush();
    const settled = instruments.at(-1);
    const sent = received.length;
    frame.send({
      type: 'answers',
      answers: { configKey: stableStringify({ show: false, size: 4 }), hidden: ['size'], errors: {} },
    });
    await flush();
    expect(instruments.at(-1)).toBe(settled);
    expect(received.length).toBe(sent);
    expect(screen.getByLabelText('Size')).toBeTruthy();
    frame.close();
  });
});
