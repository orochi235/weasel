import { createMemoryAdapter, type LabContextValue } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import type { IndexEntry } from '../story/types';
import type { ShellConfig } from '../config';
import { parseRoute } from '../route/url';
import { describeSchema } from '../protocol/schema';
import { connectFrame, flush, installResizeObserver } from './labHarness';
import { dropRouteParams, readRouteParams } from './useRoute';
import { Workshop } from './Workshop';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

installResizeObserver();

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const b: IndexEntry = { id: 'x--b', title: 'X', name: 'B', exportName: 'B', file: '/x.stories.tsx' };

const xModule = {
  default: meta({ title: 'X' }),
  A: story({
    config: f.schema({ label: f.string('hi'), look: f.group({ px: f.number(4), round: f.boolean(false) }) }),
    render: ({ config }) => (
      <output data-testid="story">
        {config.label}/{config.look.px}/{String(config.look.round)}
      </output>
    ),
  }),
  B: story({ config: f.schema({ count: f.number(1) }), render: ({ config }) => <output data-testid="story">B{config.count}</output> }),
};

const importers = () => ({ '/x.stories.tsx': vi.fn(() => Promise.resolve(xModule as unknown as Record<string, unknown>)) });

function mount(hash: string) {
  history.replaceState(null, '', `/${hash}`);
  return renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={importers()} storage={createMemoryAdapter()} />);
}

/** The story's text, once its module has loaded; the first load in a jsdom realm takes over a second. */
const shows = (text: string) =>
  waitFor(() => expect(screen.getByTestId('story').textContent).toBe(text), { timeout: 5000 });

afterEach(() => {
  dropRouteParams();
  history.replaceState(null, '', '/');
});

describe('pins in the URL', () => {
  it('pins the globals a link names on the trial it opens, and drops them from the URL', async () => {
    const config: ShellConfig = {
      globals: { mode: { label: 'Mode', default: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] } },
    };
    const globalsModule = {
      default: meta({ title: 'X' }),
      A: story({ config: f.schema({ label: f.string('hi') }), render: ({ config, globals }) => <output data-testid="story">{config.label}/{String(globals.mode)}</output> }),
    };
    history.replaceState(null, '', '/#/x--a?label=Go&%24globals.mode=dark');
    renderWithIcons(
      <Workshop
        index={[a]}
        frameUrl="/frame.html"
        config={config}
        importers={{ '/x.stories.tsx': vi.fn(() => Promise.resolve(globalsModule as unknown as Record<string, unknown>)) }}
        storage={createMemoryAdapter()}
      />,
    );
    await shows('Go/dark');
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Go'));
  });
});

describe('knobs in the URL', () => {
  it('opens a clearable knob cleared from an empty param, and keeps the param', async () => {
    const clearModule = {
      default: meta({ title: 'X' }),
      A: story({
        config: f.schema({ size: f.number(12).clearable() }),
        render: ({ config }) => <output data-testid="story">size:{String(config.size)}</output>,
      }),
    };
    history.replaceState(null, '', '/#/x--a?size=');
    renderWithIcons(
      <Workshop
        index={[a]}
        frameUrl="/frame.html"
        importers={{ '/x.stories.tsx': vi.fn(() => Promise.resolve(clearModule as unknown as Record<string, unknown>)) }}
        storage={createMemoryAdapter()}
      />,
    );
    await shows('size:undefined');
    await waitFor(() => expect(location.hash).toBe('#/x--a?size='));
  });

  it('opens a JSON knob with the own undefined field its link holds, and keeps it in the URL', async () => {
    const jsonModule = {
      default: meta({ title: 'X' }),
      A: story({
        config: f.schema({ options: f.custom('json', {} as Record<string, unknown>) }),
        render: ({ config }) => <output data-testid="story">fields:{Object.keys(config.options as object).join(',')}</output>,
      }),
    };
    const param = '~{"a":{"$type":"undefined","value":null}}';
    history.replaceState(null, '', `/#/x--a?options=${encodeURIComponent(param)}`);
    renderWithIcons(
      <Workshop
        index={[a]}
        frameUrl="/frame.html"
        importers={{ '/x.stories.tsx': vi.fn(() => Promise.resolve(jsonModule as unknown as Record<string, unknown>)) }}
        storage={createMemoryAdapter()}
      />,
    );
    await shows('fields:a');
    await waitFor(() => expect(parseRoute(location.hash).params.options).toBe(param));
  });

  it('opens a story at the knob values its URL names, grouped ones by dotted path', async () => {
    mount('#/x--a?label=Go&look.px=8&look.round=true');
    await shows('Go/8/true');
  });

  it('ignores a knob that does not parse or names no arg, and drops it from the URL', async () => {
    mount('#/x--a?label=Go&look.px=wide&nope=1');
    await shows('Go/4/false');
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Go'));
  });

  it('writes a changed knob back to the URL in place, and drops one returned to its default', async () => {
    mount('#/x--a');
    await shows('hi/4/false');
    const entries = history.length;
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: 'Save' } });
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'));
    fireEvent.change(label, { target: { value: 'hi' } });
    await waitFor(() => expect(location.hash).toBe('#/x--a'));
    expect(history.length).toBe(entries);
  });

  it('keeps the reserved t param when it rewrites the knobs, and never reads t as a knob', async () => {
    mount('#/x--a?t=2.5&label=Go');
    await shows('Go/4/false');
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Stop' } });
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Stop&t=2.5'));
  });

  it('drops the previous story’s knobs when the route moves to another story', async () => {
    mount('#/x--a?label=Go');
    await shows('Go/4/false');
    act(() => {
      location.hash = '#/x--b';
    });
    await shows('B1');
    expect(location.hash).toBe('#/x--b');
  });

  it('keeps the knobs of an open trial when its story is picked in the tree from a URL that names none', async () => {
    const storage = createMemoryAdapter();
    const workshop = () => <Workshop index={[a, b]} frameUrl="/frame.html" importers={importers()} storage={storage} />;
    history.replaceState(null, '', '/#/x--a');
    const first = renderWithIcons(workshop());
    await shows('hi/4/false');
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Save' } });
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'));
    // labkit saves a trial's config a moment after it changes.
    await waitFor(() => expect(JSON.stringify(storage.listSync?.(''))).toContain('Save'), { timeout: 5000 });
    first.unmount();

    history.replaceState(null, '', '/');
    renderWithIcons(workshop());
    await shows('Save/4/false');
    fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
    const folder = screen.getByRole('treeitem', { name: 'X' });
    // The fold mark: the folder's own row would open its index page in the trial.
    if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(folder.querySelector('[data-tree-twisty]')!);
    // Picking an open story scrolls its trial into view, which jsdom has no method for.
    const proto = Element.prototype as { scrollIntoView?: () => void };
    proto.scrollIntoView = () => {};
    try {
      fireEvent.click(within(screen.getByRole('treeitem', { name: 'A' })).getByText('A'));
      await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'));
      await shows('Save/4/false');
    } finally {
      delete proto.scrollIntoView;
    }
  });

  it('keeps a restored trial’s knobs when its story is picked in the tree before its module has loaded', async () => {
    const storage = createMemoryAdapter();
    history.replaceState(null, '', '/#/x--a');
    const first = renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={importers()} storage={storage} />);
    await shows('hi/4/false');
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Save' } });
    await waitFor(() => expect(JSON.stringify(storage.listSync?.(''))).toContain('Save'), { timeout: 5000 });
    first.unmount();

    history.replaceState(null, '', '/');
    let load = (): void => {};
    const pending = new Promise<Record<string, unknown>>((resolve) => {
      load = () => resolve(xModule as unknown as Record<string, unknown>);
    });
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={{ '/x.stories.tsx': () => pending }} storage={storage} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Tree' }, { timeout: 5000 }));
    const folder = screen.getByRole('treeitem', { name: 'X' });
    if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(folder.querySelector('[data-tree-twisty]')!);
    const proto = Element.prototype as { scrollIntoView?: () => void };
    proto.scrollIntoView = () => {};
    try {
      fireEvent.click(within(screen.getByRole('treeitem', { name: 'A' })).getByText('A'));
      expect(screen.queryByTestId('story')).toBeNull();
      await act(async () => {
        load();
        await pending;
      });
      await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'), { timeout: 5000 });
      await shows('Save/4/false');
    } finally {
      delete proto.scrollIntoView;
    }
  });

  it('keeps a restored trial’s knobs when its story, already in a URL that names no knobs, is picked before its module has loaded', async () => {
    const storage = createMemoryAdapter();
    history.replaceState(null, '', '/#/x--a');
    const first = renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={importers()} storage={storage} />);
    await shows('hi/4/false');
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Save' } });
    await waitFor(() => expect(JSON.stringify(storage.listSync?.(''))).toContain('Save'), { timeout: 5000 });
    first.unmount();

    history.replaceState(null, '', '/#/x--a');
    let load = (): void => {};
    const pending = new Promise<Record<string, unknown>>((resolve) => {
      load = () => resolve(xModule as unknown as Record<string, unknown>);
    });
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={{ '/x.stories.tsx': () => pending }} storage={storage} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Tree' }, { timeout: 5000 }));
    const folder = screen.getByRole('treeitem', { name: 'X' });
    if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(folder.querySelector('[data-tree-twisty]')!);
    const proto = Element.prototype as { scrollIntoView?: () => void };
    proto.scrollIntoView = () => {};
    try {
      fireEvent.click(within(screen.getByRole('treeitem', { name: 'A' })).getByText('A'));
      expect(screen.queryByTestId('story')).toBeNull();
      await act(async () => {
        load();
        await pending;
      });
      await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'), { timeout: 5000 });
      await shows('Save/4/false');
    } finally {
      delete proto.scrollIntoView;
    }
  });

  it('applies knobs typed into the URL of the story already open', async () => {
    mount('#/x--a');
    await shows('hi/4/false');
    act(() => {
      location.hash = '#/x--a?look.px=12';
    });
    await shows('hi/12/false');
  });
  it('writes the knobs of a trial the focus moves to into the URL, rather than reading the URL over them', async () => {
    let lab: LabContextValue | undefined;
    const config: ShellConfig = { labChrome: [{ id: 'probe', region: 'overlay', render: (ctx) => ((lab = ctx), null) }] };
    history.replaceState(null, '', '/#/x--a');
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" config={config} importers={importers()} storage={createMemoryAdapter()} />);
    await shows('hi/4/false');
    const first = lab!.focusedTrialId!;
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Save' } });
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'));
    act(() => lab!.addTrial('x--a'));
    const second = lab!.focusedTrialId!;
    expect(second).not.toBe(first);
    await waitFor(() => expect(screen.getAllByTestId('story')).toHaveLength(2));
    const labelOf = (id: string) => (lab!.trials.find((t) => t.id === id)?.config as { label?: string } | undefined)?.label;
    fireEvent.change(screen.getAllByRole('textbox', { name: 'Label' }).at(-1)!, { target: { value: 'Other' } });
    await waitFor(() => expect(labelOf(second)).toBe('Other'));
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Other'));
    act(() => lab!.focusTrial(first));
    expect(lab!.focusedTrialId).toBe(first);
    await waitFor(() => expect(location.hash).toBe('#/x--a?label=Save'));
    expect(labelOf(first)).toBe('Save');
    expect(labelOf(second)).toBe('Other');
  });
});

describe('a knob changed just before Back', () => {
  it('is in the URL and the trial once Forward returns to its entry, and never in the entry Back went to', async () => {
    mount('#/x--b');
    await shows('B1');
    act(() => { location.hash = '#/x--a'; });
    await shows('hi/4/false');
    await waitFor(() => expect(location.hash).toBe('#/x--a'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Save' } });
    await waitFor(() => expect(readRouteParams()).toEqual({ label: 'Save' }));
    expect(location.hash).toBe('#/x--a');
    act(() => history.back());
    await shows('B1');
    expect(location.hash).toBe('#/x--b');
    act(() => history.forward());
    await shows('Save/4/false');
    expect(location.hash).toBe('#/x--a?label=Save');
  });
});

describe('a deep link’s knobs reach the story’s initializer', () => {
  // Seeds its count from the label's length: 6 from the default, 4 from `label=taps`.
  const counterModule = {
    default: meta({ title: 'X' }),
    A: story({
      config: f.schema({ label: f.string('clicks') }),
      initialState: (config): { n: number } => ({ n: config.label.length }),
      render: ({ config, state }) => <output data-testid="story">{`${config.label}:${state?.n ?? 'empty'}`}</output>,
    }),
    B: story({ config: f.schema({ count: f.number(1) }), render: () => <output data-testid="story">B</output> }),
  };
  const counterImporters = () => ({ '/x.stories.tsx': vi.fn(() => Promise.resolve(counterModule as unknown as Record<string, unknown>)) });

  it('seeds a story still loading from the linked knobs', async () => {
    history.replaceState(null, '', '/#/x--a?label=taps');
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={counterImporters()} storage={createMemoryAdapter()} />);
    await shows('taps:4');
  });

  it('opens an already loaded story at the linked knobs, its initializer reading them', async () => {
    history.replaceState(null, '', '/#/x--b');
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={counterImporters()} storage={createMemoryAdapter()} />);
    await shows('B');
    act(() => {
      location.hash = '#/x--a?label=taps';
    });
    await shows('taps:4');
  });

  it('seeds a story from the destination knobs when Back replays its swap', async () => {
    history.replaceState(null, '', '/#/x--a?label=taps');
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={counterImporters()} storage={createMemoryAdapter()} />);
    await shows('taps:4');
    fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
    const folder = screen.getByRole('treeitem', { name: /^X/ });
    if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(within(folder).getByText('X'));
    fireEvent.click(within(screen.getByRole('treeitem', { name: 'B' })).getByText('B'));
    await shows('B');
    act(() => history.back());
    await shows('taps:4');
  });

  it('holds a framed story’s init until the linked knobs are in its config', async () => {
    history.replaceState(null, '', '/#/x--a?label=taps');
    const { container } = renderWithIcons(<Workshop index={[a]} frameUrl="/frame.html" storage={createMemoryAdapter()} />);
    await waitFor(() => expect(container.querySelector('iframe.fg-frame-view')).not.toBeNull());
    const { frame, received } = connectFrame(container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement);
    frame.send({ type: 'ready', schema: describeSchema(f.schema({ label: f.string('clicks') })), layout: 'centered', viewport: null });
    await waitFor(() => expect(received.some((m) => m.type === 'init')).toBe(true));
    await flush();
    const init = received.find((m) => m.type === 'init');
    expect(init).toEqual(expect.objectContaining({ type: 'init', config: { label: 'taps' }, state: null }));
    frame.close();
  });

  it('leaves a knob typed into the URL of an open story an edit, without seeding it again', async () => {
    history.replaceState(null, '', '/#/x--a');
    renderWithIcons(<Workshop index={[a, b]} frameUrl="/frame.html" importers={counterImporters()} storage={createMemoryAdapter()} />);
    await shows('clicks:6');
    act(() => {
      location.hash = '#/x--a?label=taps';
    });
    await shows('taps:6');
  });
});
