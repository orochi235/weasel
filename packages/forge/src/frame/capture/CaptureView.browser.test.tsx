import '../frame.css';
import '../../shell/shell.css';
import './CaptureView.browser.test.css';
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { f } from '@weasel-js/labkit/config';
import { afterEach, expect, it } from 'vitest';
import type { IndexBundle } from '../../story/indexBundle';
import type { LoadedStory } from '../../story/types';
import type { CapturePayload } from '../../vite/capture/payload';
import { CaptureView } from '@weasel-js/forge/testing/frame';

// Where a scroller stands is layout: a real browser's.

afterEach(cleanup);

const story: LoadedStory = {
  id: 'ui-tall--long',
  title: 'ui/Tall',
  name: 'Long',
  exportName: 'Long',
  config: {} as LoadedStory['config'],
  initialState: null,
  render: () => (
    <div className="fg-capture-test-tall">
      <div className="fg-capture-test-marker" />
    </div>
  ),
  decorators: [],
  layout: 'fullscreen',
  viewport: null,
  isolate: null,
  play: null,
  timeline: null,
};

const payload: CapturePayload = {
  story: story.id,
  isolate: false,
  config: {},
  state: null,
  globals: {},
  overrides: {},
  playhead: null,
  box: { width: 200, height: 100 },
  layout: 'fullscreen',
  dpr: 1,
  scroll: { left: 40, top: 300 },
  lab: { globals: {}, mode: 'light' },
  colorScheme: 'light',
};

it("renders the patch the screen's scroller stood at, not the story's top", async () => {
  let rendered = false;
  const { container } = render(<CaptureView subject={{ kind: 'story', story }} payload={payload} setup={{}} onRendered={() => (rendered = true)} />);
  await expect.poll(() => rendered).toBe(true);
  const box = container.querySelector<HTMLElement>('[data-fg-capture]')!.getBoundingClientRect();
  const marker = container.querySelector('.fg-capture-test-marker')!.getBoundingClientRect();
  expect(marker.top - box.top).toBe(0);
  expect(marker.left - box.left).toBe(0);
});

it('stands at the patch at once for a story whose scroller scrolls smoothly', async () => {
  let at: number[] = [];
  const smooth = { ...story, render: () => <><style>{'.fg-story__scroll { scroll-behavior: smooth }'}</style>{story.render({} as never)}</> };
  const { container } = render(
    <CaptureView
      subject={{ kind: 'story', story: smooth }}
      payload={payload}
      setup={{}}
      onRendered={() => {
        const scroller = container.querySelector('.fg-story__scroll')!;
        at = [scroller.scrollLeft, scroller.scrollTop];
      }}
    />,
  );
  await expect.poll(() => at).toEqual([40, 300]);
});

it("renders an isolated story at the patch its frame's document stood at", async () => {
  let rendered = false;
  const withToolbar = {
    ...story,
    render: () => (
      <>
        <div className="fg-capture-test-toolbar" style={{ position: 'fixed', top: 0, left: 0 }}>Tools</div>
        {story.render({} as never)}
      </>
    ),
  };
  const isolated = { ...payload, isolate: true };
  const { container } = render(<CaptureView subject={{ kind: 'story', story: withToolbar }} payload={isolated} setup={{}} onRendered={() => (rendered = true)} />);
  await expect.poll(() => rendered).toBe(true);
  const box = container.querySelector<HTMLElement>('[data-fg-capture]')!.getBoundingClientRect();
  const marker = container.querySelector('.fg-capture-test-marker')!.getBoundingClientRect();
  expect(marker.top - box.top).toBe(0);
  expect(marker.left - box.left).toBe(0);
  const toolbar = container.querySelector('.fg-capture-test-toolbar')!.getBoundingClientRect();
  expect(toolbar.top - box.top).toBe(0);
  expect(toolbar.left - box.left).toBe(0);
});

it('keeps the leading edge of an oversized centered isolated story in reach', async () => {
  let rendered = false;
  const wide = { ...story, render: () => <div className="fg-capture-test-wide" style={{ width: 700, flex: 'none' }} /> };
  const { container } = render(
    <CaptureView
      subject={{ kind: 'story', story: wide }}
      payload={{ ...payload, isolate: true, layout: 'centered', scroll: { left: 0, top: 0 } }}
      setup={{}}
      onRendered={() => { rendered = true; }}
    />,
  );
  await expect.poll(() => rendered).toBe(true);
  const box = container.querySelector('[data-fg-capture]')!.getBoundingClientRect();
  const panel = container.querySelector('.fg-capture-test-wide')!.getBoundingClientRect();
  expect(panel.left).toBe(box.left);
});

function LateGrowingStory() {
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = content.current!;
    const scroller = el.closest<HTMLElement>('.fg-story__scroll')!;
    const scrollTo = scroller.scrollTo.bind(scroller);
    let attempts = 0;
    const report = () => { el.textContent = String(scroller.scrollTop); };
    scroller.addEventListener('scroll', report);
    scroller.scrollTo = (options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') scrollTo(options, y ?? 0);
      else scrollTo(options);
      if (++attempts === 2) el.style.height = '1000px';
    };
    return () => {
      scroller.scrollTo = scrollTo;
      scroller.removeEventListener('scroll', report);
    };
  }, []);
  return <div ref={content} style={{ height: 1 }}>0</div>;
}

it('captures scroll-driven content after the last restoration attempt', async () => {
  let captured: string | null | undefined;
  const { container } = render(
    <CaptureView
      subject={{ kind: 'story', story: { ...story, render: () => <LateGrowingStory /> } }}
      payload={{ ...payload, scroll: { left: 0, top: 300 } }}
      setup={{}}
      onRendered={() => { captured = container.querySelector('.fg-story__scroll')?.textContent; }}
    />,
  );
  await expect.poll(() => captured).toBe('300');
});

it("renders an index page's story cells before it says it has painted", async () => {
  const cell: LoadedStory = {
    ...story,
    id: 'ui-tall--cell',
    name: 'Cell',
    exportName: 'Cell',
    config: f.schema({}) as LoadedStory['config'],
    render: () => <p className="fg-capture-test-cell">cell</p>,
  };
  const bundle: IndexBundle = { title: 'ui/Tall', library: 'ui', galleries: [], labs: [], pages: new Map(), failures: [], stories: [cell], descriptions: {}, render: null };
  let rendered = false;
  const { container } = render(
    <CaptureView
      subject={{ kind: 'index', bundle }}
      payload={{ ...payload, story: 'ui-tall:index', box: { width: 600, height: 400 }, scroll: { left: 0, top: 0 } }}
      setup={{}}
      onRendered={() => (rendered = true)}
    />,
  );
  await expect.poll(() => rendered).toBe(true);
  expect(container.querySelector('.fg-capture-test-cell')?.textContent).toBe('cell');
});
