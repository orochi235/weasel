import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openChannel } from '../../protocol/channel';
import type { FromFrame, ToFrame } from '../../protocol/messages';
import { describeSchema } from '../../protocol/schema';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import type { IndexRender, LoadedStory } from '../../story/types';
import type { FrameSetup } from '../FrameController';
import { startIndex } from './startIndex';

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

const stories = loadNativeModule(
  {
    default: meta({ title: 'Kit/Button' }),
    Primary: story({
      config: f.schema({ label: f.string('Save'), disabled: f.boolean(false) }),
      initialState: () => ({ n: 0 }),
      render: ({ config, state, setState }) => (
        <button type="button" disabled={config.disabled} onClick={() => setState((s) => ({ n: s.n + 1 }))}>
          {`${config.label}:${state.n}`}
        </button>
      ),
    }),
    Broken: story({
      render: () => {
        throw new Error('no button today');
      },
    }),
  },
  'Kit/Button',
);

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) act(() => fn());
  vi.restoreAllMocks();
});

function start(options: { render?: IndexRender; setup?: FrameSetup; loaded?: readonly LoadedStory[] } = {}) {
  const { port1, port2 } = new MessageChannel();
  const shell = openChannel<FromFrame, ToFrame>(port1);
  const frame = openChannel<ToFrame, FromFrame>(port2);
  const received: FromFrame[] = [];
  shell.on((msg) => received.push(msg));
  const container = document.createElement('div');
  document.body.append(container);
  const stop = startIndex({
    bundle: {
      title: 'Kit/Button',
      library: 'Kit',
      description: 'Presses things.',
      galleries: [],
      labs: [],
      pages: new Map(),
      failures: [],
      stories: options.loaded ?? stories,
      descriptions: { 'kit-button--primary': 'The one to press.' },
      render: options.render ?? null,
    },
    channel: frame,
    container,
    ...(options.setup ? { setup: options.setup } : {}),
  });
  let stopped = false;
  const stopOnce = () => {
    if (!stopped) {
      stopped = true;
      stop();
    }
  };
  cleanups.push(() => {
    stopOnce();
    shell.close();
    frame.close();
    container.remove();
  });
  return { shell, received, container, stop: stopOnce };
}

const init = async (shell: ReturnType<typeof start>['shell']) => {
  shell.send({ type: 'init', config: {}, state: null, globals: { mode: 'dark' } });
  await flush();
};

describe('startIndex', () => {
  it('says ready as a fullscreen page with no controls, and draws nothing before init', async () => {
    const { received, container } = start();
    await flush();
    expect(received[0]).toEqual({
      type: 'ready',
      schema: describeSchema(f.schema({})),
      layout: 'fullscreen',
      viewport: null,
    });
    expect(container.querySelector('.fg-index')).toBeNull();
  });

  it('heads the page with the component and shows each story with its description, then says it rendered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell, received } = start();
    await init(shell);
    expect(screen.getByRole('heading', { level: 1, name: 'Button' })).toBeInTheDocument();
    expect(screen.getByText('Kit')).toBeInTheDocument();
    expect(screen.getByText('Presses things.')).toBeInTheDocument();
    const primary = screen.getByRole('region', { name: 'Primary' });
    expect(within(primary).getByText('The one to press.')).toBeInTheDocument();
    expect(received.some((m) => m.type === 'rendered')).toBe(true);
  });

  it('shows a story once per value of its boolean control, each interactive on its own', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell } = start();
    await init(shell);
    const row = screen.getByRole('region', { name: 'Primary: Disabled' });
    const [off, on] = within(row).getAllByRole('button') as [HTMLButtonElement, HTMLButtonElement];
    expect([off.disabled, on.disabled]).toEqual([false, true]);
    expect(within(row).getByText('true')).toBeInTheDocument();
    fireEvent.click(off);
    expect(off.textContent).toBe('Save:1');
    const main = within(screen.getByRole('region', { name: 'Primary' })).getAllByRole('button', { name: 'Save:0' });
    expect(main.length).toBeGreaterThan(0);
  });

  it('shows variants once per set of controls, under the first story that has it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const twins = loadNativeModule(
      {
        default: meta({ title: 'Kit/Button' }),
        One: story({ config: f.schema({ on: f.boolean(false) }), render: ({ config }) => <i>{`one:${config.on}`}</i> }),
        Two: story({ config: f.schema({ on: f.boolean(true) }), render: ({ config }) => <i>{`two:${config.on}`}</i> }),
        Three: story({ config: f.schema({ size: f.enum('s', ['s', 'l']) }), render: () => <i>three</i> }),
      },
      'Kit/Button',
    );
    const { shell } = start({ loaded: twins });
    await init(shell);
    expect(within(screen.getByRole('region', { name: 'One' })).getByRole('region', { name: 'One: On' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Two' })).queryByRole('region', { name: /On$/ })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Three' })).getByRole('region', { name: 'Three: Size' })).toBeInTheDocument();
  });

  it('keeps a throwing story in its own cell instead of faulting the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell, received } = start();
    await init(shell);
    expect(within(screen.getByRole('region', { name: 'Broken' })).getByText('no button today')).toBeInTheDocument();
    expect(received.some((m) => m.type === 'fault')).toBe(false);
  });

  it('asks the shell to open a story', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell, received } = start();
    await init(shell);
    fireEvent.click(within(screen.getByRole('heading', { name: 'Primary' })).getByRole('link', { name: 'Primary' }));
    await flush();
    expect(received.at(-1)).toEqual({ type: 'open', id: 'kit-button--primary' });
  });

  it('applies the globals on init and again when they change', async () => {
    const applyGlobals = vi.fn();
    const { shell } = start({ setup: { applyGlobals }, loaded: stories.slice(0, 1) });
    await init(shell);
    shell.send({ type: 'globals', globals: { mode: 'light' } });
    await flush();
    expect(applyGlobals.mock.calls.map((call) => call[0])).toEqual([{ mode: 'dark' }, { mode: 'light' }]);
  });

  it("renders the component's own page with the generated page's parts", async () => {
    const render: IndexRender = ({ title, stories: all, Story, Variants }) => (
      <section aria-label="Custom">
        <h1>{`Custom ${title}`}</h1>
        <Story story={all[0] as LoadedStory} config={{ label: 'Go' }} label="go" />
        <Variants story={all[0] as LoadedStory} />
      </section>
    );
    const { shell } = start({ render, loaded: stories.slice(0, 1) });
    await init(shell);
    const custom = screen.getByRole('region', { name: 'Custom' });
    expect(within(custom).getByRole('heading', { name: 'Custom Kit/Button' })).toBeInTheDocument();
    expect(within(custom).getAllByRole('button', { name: 'Go:0' })).toHaveLength(1);
    expect(within(custom).getByRole('region', { name: 'Primary: Disabled' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('faults the frame when the page itself throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const render: IndexRender = () => {
      throw new Error('bad page');
    };
    const { shell, received } = start({ render });
    await init(shell);
    await waitFor(() =>
      expect(received.find((m) => m.type === 'fault')).toMatchObject({
        phase: 'render',
        message: 'bad page',
        stack: expect.stringContaining('bad page'),
        seq: 1,
      }),
    );
  });

  it('retries a failed page on sequenced inputs and announces only after recovery', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell, received } = start({
      render: ({ globals }) => {
        if (globals.mode === 'dark') throw new Error('bad mode');
        return <h1>Recovered index</h1>;
      },
    });
    await init(shell);
    await waitFor(() => expect(received).toContainEqual(expect.objectContaining({ type: 'fault', seq: 1 })));
    shell.send({ type: 'config', config: {} });
    await waitFor(() => expect(received).toContainEqual(expect.objectContaining({ type: 'fault', seq: 2 })));
    expect(received.some((m) => m.type === 'rendered')).toBe(false);
    shell.send({ type: 'globals', globals: { mode: 'light' } });
    await waitFor(() => expect(received).toContainEqual({ type: 'rendered' }));
    expect(screen.getByRole('heading', { name: 'Recovered index' })).toBeInTheDocument();
  });

  it('takes the page down and reports the error when a globals cleanup throws', async () => {
    const setup: FrameSetup = {
      applyGlobals: (_globals, target) =>
        target.onDispose(() => {
          throw new Error('cleanup failed');
        }),
    };
    const { shell, container, stop } = start({ setup });
    await init(shell);
    expect(container.querySelector('h1')).not.toBeNull();
    expect(() => act(() => stop())).toThrow('cleanup failed');
    expect(container.childElementCount).toBe(0);
    expect(document.querySelector('[data-fg-overrides]')).toBeNull();
  });

  it('outlines the elements an a11y.highlight names, and clears them on an empty one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { shell } = start();
    await init(shell);
    shell.send({ type: 'a11y.highlight', targets: [['.fg-index h1']] });
    await flush();
    expect(document.querySelectorAll('[data-fg-a11y-highlight]')).toHaveLength(1);
    shell.send({ type: 'a11y.highlight', targets: [] });
    await flush();
    expect(document.querySelectorAll('[data-fg-a11y-highlight]')).toHaveLength(0);
  });

  it('reports where the document stands after ready, and scrolls it where the shell says', async () => {
    const { shell, received } = start();
    await flush();
    expect(received.slice(0, 2).map((m) => m.type)).toEqual(['ready', 'scroll']);
    const scroller = document.scrollingElement ?? document.documentElement;
    // jsdom's elements have no `scrollTo`, so the document's is stood in for.
    Object.defineProperty(scroller, 'scrollTo', {
      configurable: true,
      value: ({ left, top }: { left: number; top: number }) => Object.assign(scroller, { scrollLeft: left, scrollTop: top }),
    });
    cleanups.push(() => {
      Reflect.deleteProperty(scroller, 'scrollTo');
      scroller.scrollTop = 0;
    });
    shell.send({ type: 'scroll', left: 0, top: 40 });
    await flush();
    expect(scroller.scrollTop).toBe(40);
  });

  it('applies vars.set as an override and reports the vars the page uses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const sheet = document.createElement('style');
    sheet.textContent = ':root { --fg-t-index-ink: red; } .fg-index { color: var(--fg-t-index-ink); }';
    document.head.append(sheet);
    try {
      const { shell, received } = start();
      await init(shell);
      shell.send({ type: 'vars.set', name: '--fg-t-index-ink', value: 'blue' });
      await flush();
      expect(document.head.querySelector('style[data-fg-overrides]')?.textContent).toContain('--fg-t-index-ink: blue;');
      await waitFor(() => {
        const last = received.filter((m) => m.type === 'vars').at(-1);
        expect(last?.vars.find((v) => v.name === '--fg-t-index-ink')).toMatchObject({ value: 'blue', overridden: true });
      });
    } finally {
      sheet.remove();
    }
  });

  it('faults the frame when applying the globals throws, naming the input it answers', async () => {
    const applyGlobals = vi.fn(() => {
      throw new Error('no such mode');
    });
    const { shell, received } = start({ setup: { applyGlobals } });
    await init(shell);
    // The fault is a round trip over a MessageChannel, which one timer tick does not outlast on a loaded machine.
    await waitFor(() =>
      expect(received.find((m) => m.type === 'fault')).toMatchObject({ phase: 'render', message: 'no such mode', seq: 1 }),
    );
    expect(received.some((m) => m.type === 'rendered')).toBe(false);
  });
});
