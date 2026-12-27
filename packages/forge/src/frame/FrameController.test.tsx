import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openChannel } from '../protocol/channel';
import { type CssVarReport, type FromFrame, stableStringify, type ToFrame } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import type { Decorator, LoadedStory } from '../story/types';
import { scanCssVars } from './cssVars';
import { type FrameSetup, startFrame } from './FrameController';

vi.mock('./cssVars', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./cssVars')>();
  return { ...actual, scanCssVars: vi.fn(actual.scanCssVars) };
});

// A MessagePort delivers in order, but not in order with timers: a reply two hops away can land after a
// setTimeout(0). A round trip through the same ports arrives behind everything the frame sent before it.
const barriers = new Set<() => Promise<void>>();

async function flush() {
  await act(async () => {
    await Promise.all([...barriers].map((barrier) => barrier()));
  });
}

const counter = loadNativeModule(
  {
    default: meta({ title: 'Test/Counter' }),
    Counter: story({
      config: f.schema({ label: f.string('clicks'), gated: f.number(1).showIf((c) => c.label !== 'off') }),
      initialState: () => ({ n: 0 }),
      render: ({ config, state, setState, setConfig }) => (
        <div>
          <p data-testid="out">{`${config.label}:${state.n}`}</p>
          <button type="button" onClick={() => setState((s) => ({ n: s.n + 1 }))}>
            inc
          </button>
          <button type="button" onClick={() => setConfig('label', 'renamed')}>
            rename
          </button>
        </div>
      ),
    }),
  },
  'Test/Auto',
)[0]!;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) act(() => fn());
});

function start(loaded: LoadedStory, setup?: FrameSetup) {
  const { port1, port2 } = new MessageChannel();
  const echo = (event: MessageEvent) => {
    if (event.data?.barrier) port2.postMessage(event.data);
  };
  port2.addEventListener('message', echo);
  const barrier = () =>
    new Promise<void>((resolve) => {
      const done = (event: MessageEvent) => {
        if (!event.data?.barrier) return;
        port1.removeEventListener('message', done);
        resolve();
      };
      port1.addEventListener('message', done);
      port1.postMessage({ barrier: true });
    });
  barriers.add(barrier);
  const shell = openChannel<FromFrame, ToFrame>(port1);
  const frame = openChannel<ToFrame, FromFrame>(port2);
  const received: FromFrame[] = [];
  shell.on((msg) => received.push(msg));
  const container = document.createElement('div');
  document.body.append(container);
  const stopFrame = startFrame({ story: loaded, channel: frame, container, ...(setup ? { setup } : {}) });
  let stopped = false;
  const stop = () => {
    if (!stopped) stopFrame();
    stopped = true;
  };
  cleanups.push(() => {
    barriers.delete(barrier);
    stop();
    container.remove();
    shell.close();
    frame.close();
  });
  const of = <T extends FromFrame['type']>(type: T) =>
    received.filter((m): m is Extract<FromFrame, { type: T }> => m.type === type);
  return { shell, received, of, stop };
}

const init = { type: 'init', config: { label: 'clicks', gated: 1 }, state: null, globals: {} } as const;

describe('startFrame', () => {
  it('sends ready first, carrying the described schema', async () => {
    const { received } = start(counter);
    await flush();
    expect(received[0]).toMatchObject({ type: 'ready', schema: describeSchema(counter.config) });
    expect(received[0]).not.toHaveProperty('globals');
  });

  it('names the globals the story declares in ready, for the workshop to read', async () => {
    const { received } = start({ ...counter, globals: { mode: 'dark' } });
    await flush();
    expect(received[0]).toMatchObject({ type: 'ready', globals: { mode: 'dark' } });
  });

  it('opens a story whose schema holds an action, and runs it on an action message with its own config and writer', async () => {
    const withAction = loadNativeModule(
      {
        default: meta({ title: 'Test/Action' }),
        Action: story({
          config: f.schema({ label: f.string('x'), go: f.action(({ path, config, setConfig }) => setConfig('label', `${path}:${String(config.label)}`)) }),
          render: ({ config }) => <p data-testid="out">{config.label}</p>,
        }),
      },
      'Test/Action',
    )[0]!;
    const { shell, of } = start(withAction);
    await flush();
    expect(of('ready')).toHaveLength(1);
    shell.send({ type: 'init', config: { label: 'x' }, state: null, globals: {} });
    await flush();
    shell.send({ type: 'action', path: 'go' });
    await flush();
    expect(of('setConfig')).toEqual([{ type: 'setConfig', path: 'label', value: 'go:x' }]);
  });

  it('drops an action sent with an init whose render throws, and runs one once the story has rendered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const [fragile] = loadNativeModule(
      {
        default: meta({ title: 'Test/FragileAction' }),
        FragileAction: story({
          config: f.schema({ ok: f.boolean(false), go: f.action(({ setConfig }) => setConfig('ok', true)) }),
          render: ({ config }) => {
            if (!config.ok) throw new Error('bad config');
            return <p>fine</p>;
          },
        }),
      },
      'Test/Auto',
    );
    const { shell, of } = start(fragile!);
    shell.send({ type: 'init', config: { ok: false }, state: null, globals: {} });
    shell.send({ type: 'action', path: 'go' });
    await flush();
    expect(of('fault')).toHaveLength(1);
    expect(of('setConfig')).toEqual([]);
    shell.send({ type: 'inputs', config: { ok: true } });
    shell.send({ type: 'action', path: 'go' });
    await flush();
    expect(of('setConfig')).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it('says it has rendered once, after init commits its first render, and not before', async () => {
    const { shell, of, received } = start(counter);
    await flush();
    expect(of('rendered')).toEqual([]);
    shell.send(init);
    await flush();
    expect(screen.getByTestId('out').textContent).toBe('clicks:0');
    expect(of('rendered')).toEqual([{ type: 'rendered' }]);
    expect(received.findIndex((m) => m.type === 'rendered')).toBeGreaterThan(received.findIndex((m) => m.type === 'ready'));
    shell.send({ type: 'inputs', config: { label: 'again', gated: 1 } });
    await flush();
    expect(of('rendered')).toHaveLength(1);
  });

  it('says nothing once stopped while its first render waits on fonts', async () => {
    let fontsReady: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
      fontsReady = resolve;
    });
    Object.defineProperty(document, 'fonts', { value: Object.assign(new EventTarget(), { ready }), configurable: true });
    try {
      const { shell, of, stop } = start(counter);
      shell.send(init);
      await flush();
      act(() => stop());
      fontsReady();
      await ready;
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      await flush();
      expect(of('rendered')).toEqual([]);
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  });

  it('renders on init and seeds state when the trial has none', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    await flush();
    expect(screen.getByTestId('out').textContent).toBe('clicks:0');
    expect(of('setState')).toEqual([{ type: 'setState', state: { n: 0 }, seq: 1, seed: true }]);
  });

  it('re-renders on a config message and answers for that config', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    await flush();
    const config = { label: 'hello', gated: 1 };
    shell.send({ type: 'inputs', config });
    await flush();
    expect(screen.getByTestId('out').textContent).toBe('hello:0');
    expect(of('answers').at(-1)?.answers.configKey).toBe(stableStringify(config));
  });

  it("answers again under the same config when the story says its answers moved", async () => {
    const listeners = new Set<() => void>();
    let hidden = false;
    const moving: LoadedStory = {
      ...counter,
      config: f.schema({ label: f.string('clicks').showIf(() => !hidden) }),
      answers: {
        subscribe: (_trialId, listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        version: () => hidden,
      },
    };
    const { shell, of } = start(moving);
    shell.send(init);
    await flush();
    expect(of('answers').at(-1)?.answers.hidden).toEqual([]);
    hidden = true;
    for (const listener of listeners) listener();
    await flush();
    expect(of('answers').at(-1)?.answers.hidden).toEqual(['label']);
  });

  it('answers again under the same config after a show-if predicate threw once', async () => {
    let throws = true;
    const flaky: LoadedStory = {
      ...counter,
      config: f.schema({
        label: f.string('clicks').showIf(() => {
          if (!throws) return true;
          throws = false;
          throw new Error('not ready');
        }),
      }),
    };
    const { shell, of } = start(flaky);
    shell.send(init);
    await flush();
    expect(of('fault')).toEqual([expect.objectContaining({ message: 'not ready' })]);
    expect(of('answers')).toEqual([]);
    shell.send({ type: 'inputs', state: { n: 1 } });
    await flush();
    expect(of('answers').at(-1)?.answers.configKey).toBe(stableStringify(init.config));
  });

  it('answers hidden paths from the story schema', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    await flush();
    shell.send({ type: 'inputs', config: { label: 'off', gated: 1 } });
    await flush();
    expect(of('answers').at(-1)?.answers.hidden).toContain('gated');
  });

  it('applies setState locally at once and sends it', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    await flush();
    act(() => {
      fireEvent.click(screen.getByText('inc'));
    });
    expect(screen.getByTestId('out').textContent).toBe('clicks:1');
    await flush();
    expect(of('setState').at(-1)).toEqual({ type: 'setState', state: { n: 1 }, seq: 1 });
  });

  it('sends setConfig without re-rendering by itself', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    await flush();
    act(() => {
      fireEvent.click(screen.getByText('rename'));
    });
    await flush();
    expect(of('setConfig')).toEqual([{ type: 'setConfig', path: 'label', value: 'renamed' }]);
    expect(screen.getByTestId('out').textContent).toBe('clicks:0');
  });

  it('replaces state on a state message and re-renders', async () => {
    const { shell } = start(counter);
    shell.send(init);
    await flush();
    shell.send({ type: 'inputs', state: { n: 5 } });
    await flush();
    expect(screen.getByTestId('out').textContent).toBe('clicks:5');
  });

  it('makes the opening state again when the trial is reset to none', async () => {
    const { shell, of } = start(counter);
    shell.send(init);
    shell.send({ type: 'inputs', state: { n: 5 } });
    shell.send({ type: 'inputs', state: null });
    await flush();
    expect(of('fault')).toEqual([]);
    expect(screen.getByTestId('out').textContent).toBe('clicks:0');
    expect(of('setState').at(-1)).toEqual({ type: 'setState', state: { n: 0 }, seq: 3, seed: true });
  });

  it('renders config and state from one message together, and names that message on a write its effect makes', async () => {
    const seen: string[] = [];
    function Probe({ label, n, write }: { label: string; n: number; write: (state: { n: number }) => void }) {
      seen.push(`${label}:${n}`);
      useLayoutEffect(() => {
        if (label === 'restored' && n === 5) write({ n: 6 });
      }, [label, n, write]);
      return null;
    }
    const [probed] = loadNativeModule(
      {
        default: meta({ title: 'Test/Probed' }),
        Probed: story({
          config: f.schema({ label: f.string('clicks') }),
          initialState: () => ({ n: 0 }),
          render: ({ config, state, setState }) => <Probe label={config.label} n={state.n} write={setState} />,
        }),
      },
      'Test/Auto',
    );
    const { shell, of } = start(probed!);
    shell.send({ type: 'init', config: { label: 'clicks' }, state: null, globals: {} });
    shell.send({ type: 'inputs', config: { label: 'restored' }, state: { n: 5 } });
    await flush();
    expect([...new Set(seen)]).toEqual(['clicks:0', 'restored:5', 'restored:6']);
    expect(of('setState').at(-1)).toEqual({ type: 'setState', state: { n: 6 }, seq: 2 });
  });

  it('applies globals to the document and re-renders on init and on a globals message', async () => {
    const [themed] = loadNativeModule(
      {
        default: meta({ title: 'Test/Themed' }),
        Themed: story({ render: ({ globals }) => <p data-testid="mode">{String(globals.mode)}</p> }),
      },
      'Test/Auto',
    );
    const applyGlobals = vi.fn();
    const { shell } = start(themed!, { applyGlobals });
    shell.send({ type: 'init', config: {}, state: null, globals: { mode: 'light' } });
    await flush();
    expect(applyGlobals).toHaveBeenLastCalledWith(
      { mode: 'light' },
      expect.objectContaining({ root: document.documentElement, scope: ':root' }),
    );
    expect(screen.getByTestId('mode').textContent).toBe('light');
    shell.send({ type: 'inputs', globals: { mode: 'dark' } });
    await flush();
    expect(applyGlobals).toHaveBeenCalledTimes(2);
    expect(applyGlobals).toHaveBeenLastCalledWith(
      { mode: 'dark' },
      expect.objectContaining({ root: document.documentElement, scope: ':root' }),
    );
    expect(screen.getByTestId('mode').textContent).toBe('dark');
  });

  it("applies a story's own globals to the document over the toolbar's", async () => {
    const [themed] = loadNativeModule(
      {
        default: meta({ title: 'Test/Pinned' }),
        Pinned: story({ render: ({ globals }) => <p data-testid="mode">{String(globals.mode)}</p> }),
      },
      'Test/Auto',
    );
    const applyGlobals = vi.fn();
    const { shell } = start({ ...themed!, globals: { mode: 'dark' } }, { applyGlobals });
    shell.send({ type: 'init', config: {}, state: null, globals: { mode: 'light', lang: 'fr' } });
    await flush();
    expect(applyGlobals).toHaveBeenLastCalledWith({ mode: 'dark', lang: 'fr' }, expect.anything());
    expect(screen.getByTestId('mode').textContent).toBe('dark');
    shell.send({ type: 'inputs', globals: { mode: 'light' } });
    await flush();
    expect(applyGlobals).toHaveBeenLastCalledWith({ mode: 'dark' }, expect.anything());
  });

  it('faults, carrying the input count, when applying globals throws on init or on a globals message', async () => {
    const applyGlobals = vi.fn((globals: Record<string, unknown>) => {
      if (globals.mode === 'bad') throw new Error('no such mode');
    });
    const { shell, of } = start(counter, { applyGlobals });
    shell.send({ ...init, globals: { mode: 'bad' } });
    await flush();
    expect(of('fault')).toEqual([expect.objectContaining({ phase: 'render', message: 'no such mode', seq: 1 })]);
    shell.send({ type: 'inputs', globals: { mode: 'dark' } });
    shell.send({ type: 'inputs', globals: { mode: 'bad' } });
    await flush();
    expect(of('fault').at(-1)).toEqual(expect.objectContaining({ phase: 'render', message: 'no such mode', seq: 3 }));
    expect(of('fault')[0]?.stack).toContain('no such mode');
  });

  it('applies globals that failed again on the next input, whatever it is', async () => {
    let broken = false;
    const applyGlobals = vi.fn(() => {
      if (broken) throw new Error('theme not loaded');
    });
    const { shell, of } = start(counter, { applyGlobals });
    shell.send(init);
    await flush();
    broken = true;
    shell.send({ type: 'inputs', globals: { mode: 'dark' } });
    shell.send({ type: 'inputs', config: { label: 'taps', gated: 1 } });
    await flush();
    expect(of('fault').map((m) => m.seq)).toEqual([2, 3]);
    broken = false;
    shell.send({ type: 'inputs', config: { label: 'hits', gated: 1 } });
    await flush();
    expect(applyGlobals).toHaveBeenCalledTimes(4);
    expect(applyGlobals).toHaveBeenLastCalledWith({ mode: 'dark' }, expect.anything());
    shell.send({ type: 'inputs', config: { label: 'taps', gated: 1 } });
    await flush();
    expect(applyGlobals).toHaveBeenCalledTimes(4);
    expect(of('fault')).toHaveLength(2);
  });

  it('faults when a story’s initialState throws on init', async () => {
    const throwing: LoadedStory = {
      ...counter,
      initialState: () => {
        throw new Error('no initial state');
      },
    };
    const { shell, of } = start(throwing);
    shell.send(init);
    await flush();
    expect(of('fault')).toEqual([expect.objectContaining({ phase: 'render', message: 'no initial state', seq: 1 })]);
  });

  it('nests decorators setup outermost, then meta, then story', async () => {
    const wrap =
      (d: string): Decorator =>
      (inner) => <div data-d={d}>{inner()}</div>;
    const [decorated] = loadNativeModule(
      {
        default: meta({ title: 'Test/Decorated', decorators: [wrap('meta')] }),
        Decorated: story({ decorators: [wrap('story')], render: () => <p data-testid="content">content</p> }),
      },
      'Test/Auto',
    );
    const { shell } = start(decorated!, { decorators: [wrap('setup')] });
    shell.send({ type: 'init', config: {}, state: null, globals: {} });
    await flush();
    const chain: string[] = [];
    for (let el = screen.getByTestId('content').closest('[data-d]'); el; el = el.parentElement!.closest('[data-d]')) {
      chain.push(el.getAttribute('data-d')!);
    }
    expect(chain).toEqual(['story', 'meta', 'setup']);
  });

  it('reports a render throw as a fault and recovers on new input', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const [fragile] = loadNativeModule(
      {
        default: meta({ title: 'Test/Fragile' }),
        Fragile: story({
          config: f.schema({ ok: f.boolean(false) }),
          render: ({ config }) => {
            if (!config.ok) throw new Error('bad config');
            return <p data-testid="fine">fine</p>;
          },
        }),
      },
      'Test/Auto',
    );
    const { shell, of } = start(fragile!);
    shell.send({ type: 'init', config: { ok: false }, state: null, globals: {} });
    await flush();
    expect(of('fault')).toEqual([expect.objectContaining({ phase: 'render', message: 'bad config' })]);
    expect(document.querySelector('.fg-frame__fault')?.textContent).toContain('bad config');
    shell.send({ type: 'inputs', config: { ok: true } });
    await flush();
    expect(screen.getByTestId('fine')).toBeTruthy();
    vi.restoreAllMocks();
  });

  it('tags a render fault with the count of inputs the render had received', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const [picky] = loadNativeModule(
      {
        default: meta({ title: 'Test/Picky' }),
        Picky: story({
          config: f.schema({ v: f.string('ok') }),
          render: ({ config }) => {
            if (config.v === 'A') throw new Error('bad A');
            return <p data-testid="picky">{config.v}</p>;
          },
        }),
      },
      'Test/Auto',
    );
    const { shell, of } = start(picky!);
    shell.send({ type: 'init', config: { v: 'ok' }, state: null, globals: {} });
    shell.send({ type: 'inputs', config: { v: 'A' } });
    shell.send({ type: 'inputs', config: { v: 'B' } });
    await flush();
    expect(of('fault')).toEqual([expect.objectContaining({ phase: 'render', message: 'bad A', seq: 2 })]);
    expect(screen.getByTestId('picky').textContent).toBe('B');
    vi.restoreAllMocks();
  });

  describe('CSS variables', () => {
    const [styled] = loadNativeModule(
      {
        default: meta({ title: 'Test/Styled' }),
        Styled: story({ render: () => <p style={{ color: 'var(--fg-t-ink)' }}>styled</p> }),
      },
      'Test/Auto',
    );
    const rootStyle = document.createElement('style');
    rootStyle.textContent = ':root { --fg-t-ink: red; }';
    const settle = async (ms: number) => {
      await act(async () => {
        await new Promise((r) => setTimeout(r, ms));
      });
      await flush();
    };
    const empty = { type: 'init', config: {}, state: null, globals: {} } as const;
    const ink = (vars: CssVarReport[] | undefined) => vars?.find((v) => v.name === '--fg-t-ink');

    afterEach(() => rootStyle.remove());

    it('reports the vars the rendered story uses after init', async () => {
      document.head.append(rootStyle);
      const { shell, of } = start(styled!);
      shell.send(empty);
      await flush();
      expect(ink(of('vars').at(-1)?.vars)).toEqual({ name: '--fg-t-ink', value: 'red', overridden: false, used: true });
    });

    it('applies vars.set as an override, reports it, and drops it on a null value', async () => {
      document.head.append(rootStyle);
      const { shell, of } = start(styled!);
      shell.send(empty);
      await flush();
      shell.send({ type: 'vars.set', name: '--fg-t-ink', value: 'blue' });
      await flush();
      expect(document.head.querySelector('style[data-fg-overrides]')?.textContent).toContain('--fg-t-ink: blue;');
      expect(ink(of('vars').at(-1)?.vars)).toEqual({ name: '--fg-t-ink', value: 'blue', overridden: true, used: true });
      shell.send({ type: 'vars.set', name: '--fg-t-ink', value: null });
      await flush();
      expect(ink(of('vars').at(-1)?.vars)).toEqual({ name: '--fg-t-ink', value: 'red', overridden: false, used: true });
    });

    it('answers each vars.set with the last report, flag updated, and never rescans for it', async () => {
      document.head.append(rootStyle);
      const { shell, of } = start(styled!);
      shell.send(empty);
      await flush();
      await settle(150);
      const before = of('vars').length;
      vi.mocked(scanCssVars).mockClear();
      const values = ['#111111', '#222222', '#333333', null] as const;
      for (const value of values) {
        shell.send({ type: 'vars.set', name: '--fg-t-ink', value });
        await flush();
      }
      await settle(150);
      expect(scanCssVars).not.toHaveBeenCalled();
      const sent = of('vars').slice(before);
      expect(sent.map((m) => ink(m.vars)?.overridden)).toEqual([true, true, true, false]);
      expect(ink(sent.at(-1)?.vars)).toEqual({ name: '--fg-t-ink', value: 'red', overridden: false, used: true });
    });

    it('writes overrides under the scope the setup names', async () => {
      const { shell } = start(styled!, { cssVarsScope: '[data-fg-t-scope]' });
      shell.send(empty);
      shell.send({ type: 'vars.set', name: '--fg-t-ink', value: 'blue' });
      await flush();
      expect(document.head.querySelector('style[data-fg-overrides]')?.textContent).toMatch(
        /^:is\(\[data-fg-t-scope\]\):not\(#fg-overrides\) \{/,
      );
    });

    it('does not count vars.set as render input', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const [fragile] = loadNativeModule(
        {
          default: meta({ title: 'Test/Fragile2' }),
          Fragile2: story({
            render: () => {
              throw new Error('always');
            },
          }),
        },
        'Test/Auto',
      );
      const { shell, of } = start(fragile!);
      shell.send({ type: 'vars.set', name: '--fg-t-ink', value: 'blue' });
      shell.send(empty);
      await flush();
      expect(of('fault')).toEqual([expect.objectContaining({ phase: 'render', seq: 1 })]);
      vi.restoreAllMocks();
    });

    it('rescans once the document settles after a mutation', async () => {
      const { shell, of } = start(styled!);
      shell.send(empty);
      await flush();
      const late = document.createElement('style');
      late.textContent = '.late { color: var(--fg-t-late); }';
      document.head.append(late);
      await settle(150);
      late.remove();
      expect(of('vars').at(-1)?.vars.map((v) => v.name)).toContain('--fg-t-late');
    });

    it('rescans when an attribute a stylesheet selects on changes outside any input', async () => {
      const modes = document.createElement('style');
      modes.textContent = ':root { --fg-t-ink: red; } :root[data-wzl-mode="dark"] { --fg-t-ink: white; }';
      document.head.append(modes);
      const { shell, of } = start(styled!);
      shell.send(empty);
      await settle(150);
      expect(ink(of('vars').at(-1)?.vars)?.value).toBe('red');
      document.documentElement.setAttribute('data-wzl-mode', 'dark');
      await settle(150);
      document.documentElement.removeAttribute('data-wzl-mode');
      modes.remove();
      expect(ink(of('vars').at(-1)?.vars)?.value).toBe('white');
    });

    it('removes its override style when stopped', async () => {
      const { shell } = start(styled!);
      shell.send(empty);
      shell.send({ type: 'vars.set', name: '--fg-t-ink', value: 'blue' });
      await flush();
      for (const fn of cleanups.splice(0)) act(() => fn());
      expect(document.head.querySelector('style[data-fg-overrides]')).toBeNull();
    });
  });
});
