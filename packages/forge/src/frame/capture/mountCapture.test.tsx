import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { meta, story } from '../../story/define';
import { indexId } from '../../story/indexPages';
import type { CapturePayload } from '../../vite/capture/payload';
import type { FrameSetup } from '../FrameController';
import { mountCapture } from './mountCapture';

const FILE = '/repo/a.stories.tsx';
const ID = 'ui-a--only';

const payload: CapturePayload = {
  story: ID,
  isolate: false,
  config: {},
  state: null,
  globals: { mode: 'dark' },
  overrides: {},
  playhead: null,
  box: { width: 100, height: 50 },
  layout: 'padded',
  dpr: 1,
  scroll: { left: 0, top: 0 },
  lab: { globals: {}, mode: 'light' },
  colorScheme: 'light',
};

function mount(setup: FrameSetup = {}, extra: Partial<Parameters<typeof mountCapture>[0]> = {}) {
  document.body.innerHTML = '<div id="root"></div>';
  mountCapture({
    index: [{ id: ID, title: 'ui/A', name: 'Only', exportName: 'Only', file: FILE }],
    importers: { [FILE]: async () => ({ default: meta({ title: 'ui/A' }), Only: story({ render: () => <p>only</p> }) }) },
    setup,
    ...extra,
  });
  return window.__forgeCapture!;
}

// `render` waits on the story's effects, which an `act` scope holds back until the awaited promise settles.
const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
let wasAct: boolean | undefined;
beforeAll(() => {
  wasAct = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
});
afterAll(() => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = wasAct;
});

afterEach(() => {
  delete window.__forgeCapture;
  for (const el of Array.from(document.head.querySelectorAll('[data-fg-globals], [data-fg-overrides]'))) el.remove();
  document.body.innerHTML = '';
});

describe('mountCapture', () => {
  it('resolves a render once the story has painted', async () => {
    const capture = mount();
    await capture.render(payload);
    expect(document.querySelector('[data-fg-capture]')?.textContent).toBe('only');
  });

  it("hands a story of a file whose meta names an id the id the workshop does", async () => {
    const Only = { render: (_args: unknown, ctx: { id: string }) => <p>{ctx.id}</p> };
    const capture = mount({}, {
      index: [{ id: 'mine--only', title: 'ui/A', metaId: 'mine', name: 'Only', exportName: 'Only', file: FILE }],
      importers: { [FILE]: async () => ({ default: { title: 'ui/A', id: 'mine' }, Only }) },
    });
    await capture.render({ ...payload, story: 'mine--only' });
    expect(document.querySelector('[data-fg-capture]')?.textContent).toBe('mine--only');
  });

  it('rejects a render with what throws outside the story’s own boundary', async () => {
    const capture = mount({
      applyGlobals: () => {
        throw new Error('the frame config broke');
      },
    });
    // React reports a caught error to the console as well; the rejection is what this asserts.
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(capture.render(payload)).rejects.toThrow('the frame config broke');
    quiet.mockRestore();
  });

  it("renders a component's index page from its index id, its history read from the dependency graph", async () => {
    const dependencies = vi.fn(async () => ({
      'ui/A': {
        source: 'A.tsx',
        uses: [],
        usedBy: [],
        history: { created: '2026-01-02T00:00:00Z', modified: '2026-03-04T00:00:00Z', introduced: '1.0.0', modifiedIn: null },
      },
    }));
    const capture = mount({}, { dependencies } as Partial<Parameters<typeof mountCapture>[0]>);
    await capture.render({ ...payload, story: indexId('ui/A'), layout: 'fullscreen' });
    const page = document.querySelector('[data-fg-capture]')!;
    expect(page.querySelector('h1')?.textContent).toBe('A');
    expect(page.textContent).toContain('only');
    expect(page.querySelector('[aria-label="History"]')?.textContent).toContain('1.0.0');
  });

  it('retries dependencies after rendering an index without its graph', async () => {
    const graph = {
      'ui/A': {
        source: 'A.tsx',
        uses: [],
        usedBy: [],
        history: { created: '2026-01-02T00:00:00Z', modified: '2026-03-04T00:00:00Z', introduced: '1.0.0', modifiedIn: null },
      },
    };
    const dependencies = vi.fn(async () => graph).mockRejectedValueOnce(new Error('server restarting'));
    const capture = mount({}, { dependencies });
    const indexPayload = { ...payload, story: indexId('ui/A'), layout: 'fullscreen' as const };
    await capture.render(indexPayload);
    expect(document.querySelector('[data-fg-capture] [aria-label="History"]')).toBeNull();
    await capture.render(indexPayload);
    expect(document.querySelector('[data-fg-capture] [aria-label="History"]')?.textContent).toContain('1.0.0');
    await capture.render(indexPayload);
    expect(dependencies).toHaveBeenCalledTimes(2);
  });

  it('rejects a render a later one replaced before it painted, and resolves the later one', async () => {
    const capture = mount();
    const first = capture.render(payload);
    const second = capture.render({ ...payload, globals: { mode: 'light' } });
    await expect(first).rejects.toThrow('A later capture replaced the render of "ui-a--only" before it painted');
    await expect(second).resolves.toBeUndefined();
  });

  it('rejects a replaced request while its story preparation is still pending', async () => {
    let start!: () => void;
    let finish!: () => void;
    const started = new Promise<void>((resolve) => { start = resolve; });
    const preparation = new Promise<void>((resolve) => { finish = resolve; });
    const capture = mount({
      prepare: (loaded) => {
        if (loaded.exportName !== 'Slow') return;
        start();
        return preparation;
      },
    }, {
      index: [
        { id: ID, title: 'ui/A', name: 'Only', exportName: 'Only', file: FILE },
        { id: 'ui-a--slow', title: 'ui/A', name: 'Slow', exportName: 'Slow', file: FILE },
      ],
      importers: { [FILE]: async () => ({
        default: meta({ title: 'ui/A' }),
        Only: story({ render: () => <p>only</p> }),
        Slow: story({ render: () => <p>slow</p> }),
      }) },
    });
    const stale = capture.render({ ...payload, story: 'ui-a--slow' }).catch((error: Error) => error.message);
    try {
      await started;
      await capture.render(payload);
      await expect(Promise.race([stale, Promise.resolve('still pending')])).resolves.toContain('A later capture replaced');
      expect(document.querySelector('[data-fg-capture]')?.textContent).toBe('only');
    } finally {
      finish();
      await stale;
    }
  });

  it('rejects an index id no story of the index belongs to', async () => {
    const capture = mount();
    await expect(capture.render({ ...payload, story: indexId('ui/B') })).rejects.toThrow('No component with index');
  });

  it('rejects a story the index does not hold', async () => {
    const capture = mount();
    await expect(capture.render({ ...payload, story: 'ui-a--missing' })).rejects.toThrow('No story with id "ui-a--missing"');
  });
});
