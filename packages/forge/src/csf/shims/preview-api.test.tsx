import { act, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { LoadedStory, StoryContext } from '../../story/types';
import { ArgsContext, type ArgsScope, createLocalsHolder } from '../argsContext';
import { ConfigWritesContext, createConfigWrites } from '../configWrites';
import { loadCsfModule } from '../loadCsfModule';
import { useArgs } from './preview-api';

describe('useArgs with values that cannot cross the port', () => {
  type Args = Record<string, unknown>;
  const original = () => 'original';

  /**
   * A frame whose setConfig clones like a MessagePort, with decorators applied innermost first. The
   * config update lands synchronously, or in a later macrotask when `async` is set, as it does
   * across a real port.
   */
  function mount(story: LoadedStory, persisted: Args = story.config.defaults() as Args, { async = false } = {}) {
    const sent: [string, unknown][] = [];
    const port = { config: persisted };
    let setHost: (next: Args) => void = () => {};
    const writes = createConfigWrites();
    function Host(): ReactNode {
      const [{ config, taken }, setAll] = useState({ config: persisted, taken: 0 });
      port.config = config;
      setHost = (next) => setAll((prev) => ({ ...prev, config: next }));
      useLayoutEffect(() => writes.take(taken), [taken]);
      const ctx: StoryContext = {
        config,
        setConfig: writes.counted((key, value) => {
          const copy = structuredClone(value);
          sent.push([key, value]);
          const apply = () => setAll((prev) => ({ config: { ...prev.config, [key]: copy }, taken: prev.taken + 1 }));
          if (async) setTimeout(apply, 0);
          else apply();
        }),
        state: null,
        setState: () => {},
        globals: {},
        title: story.title,
        name: story.name,
      };
      let inner: () => ReactNode = () => story.render(ctx);
      for (const decorate of story.decorators) {
        const wrapped = inner;
        inner = () => decorate(wrapped, ctx);
      }
      return <ConfigWritesContext.Provider value={writes}>{inner()}</ConfigWritesContext.Provider>;
    }
    const { unmount } = render(<Host />);
    /** Writes the whole config from the host side, as a snapshot load or Reset trial does. */
    const replace = (next: Args) => act(() => setHost(next));
    return { sent, port, unmount, replace };
  }

  const load = (annotations: Args) =>
    loadCsfModule(
      { default: { title: 'ui/Button', args: { n: 1, label: 'x', onClick: original } }, A: annotations },
      'Auto',
    )[0] as LoadedStory;

  it('retains the latest nonempty report from the standalone mounts still present', () => {
    const holder = createLocalsHolder();
    const first = {};
    const second = {};
    const a = { label: { value: 'first', over: '', awaits: null } };
    const b = { label: { value: 'second', over: '', awaits: null } };
    const onChange = vi.fn();
    holder.subscribe(null, onChange);
    holder.report(null, first, a);
    holder.report(null, second, {});
    expect(holder.current(null)).toBe(a);
    expect(onChange).toHaveBeenCalledTimes(1);
    holder.report(null, second, b);
    expect(holder.current(null)).toBe(b);
    holder.drop(null, second);
    expect(holder.current(null)).toBe(a);
    holder.drop(null, first);
    expect(holder.current(null)).toEqual({});
  });

  it('sends cloneable values and keeps the rest in the frame', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return <p>{String(captured[0].n)}</p>;
        },
      }),
    );
    const next = () => 'next';
    act(() => captured?.[1]({ onClick: next, n: 2 }));
    expect(sent).toEqual([['n', 2]]);
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(captured?.[0]).toMatchObject({ n: 2, onClick: next });
  });

  it('keeps an update to a key forge owns in the frame, as the workshop drops it', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return <p>{String(captured[0].$globals)}</p>;
        },
      }),
    );
    act(() => captured?.[1]({ $globals: 'mine' }));
    expect(sent).toEqual([]);
    expect(screen.getByText('mine')).toBeInTheDocument();
  });

  it('gives an arg named for a key forge owns no control, and renders the story with it', () => {
    const owned = { $globals: 'mine', $playhead: 3 };
    for (const annotations of [{ args: owned }, { argTypes: { $globals: { control: 'text' }, $playhead: { control: 'number' } } }]) {
      const { config } = load({ ...annotations, render: () => null });
      expect(Object.keys(config.nodes)).toEqual(['n', 'label']);
      expect(config.defaults()).toEqual({ n: 1, label: 'x' });
    }
    mount(load({ args: owned, render: (args: Args) => <p>{`${args.$globals} ${args.$playhead}`}</p> }));
    expect(screen.getByText('mine 3')).toBeInTheDocument();
  });

  it("hands play the args the render sees, frame-local ones included", async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    let played: Args | undefined;
    const story = load({
      render: function Read() {
        captured = useArgs();
        return null;
      },
      play: ({ args }: { args: Args }) => {
        played = args;
      },
    });
    const { port } = mount(story);
    const next = () => 'next';
    act(() => captured?.[1]({ onClick: next, label: undefined }));
    await story.play?.({ canvasElement: document.body, config: port.config, globals: {} } as never);
    expect(played?.onClick).toBe(next);
    expect(played && Object.hasOwn(played, 'label')).toBe(false);
  });

  it("answers an argTypes if from the args the render sees, and says when that answer moves", () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load({
      args: { icon: 'star' },
      argTypes: { label: { control: 'text', if: { arg: 'icon', exists: true } } },
      render: function Read() {
        captured = useArgs();
        return null;
      },
    });
    const stale = vi.fn();
    const off = story.answers?.subscribe(null, stale);
    const { port } = mount(story);
    const shown = () => (story.config.nodes.label as { options: { showIf: (c: Args) => boolean } }).options.showIf(port.config);
    expect(shown()).toBe(true);
    act(() => captured?.[1]({ icon: undefined }));
    expect(stale).toHaveBeenCalledTimes(1);
    expect(shown()).toBe(false);
    off?.();
  });

  it('renders a choice of non-string options with the option itself, and sends an update as its string form', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = loadCsfModule(
      {
        default: { title: 'ui/Size', args: { size: 12 }, argTypes: { size: { control: 'select', options: [8, 12, 16] } } },
        A: {
          render: function Read() {
            captured = useArgs();
            return <p>{typeof captured[0].size}:{String(captured[0].size)}</p>;
          },
        },
      },
      'Auto',
    )[0] as LoadedStory;
    const { sent, replace } = mount(story);
    expect(screen.getByText('number:12')).toBeInTheDocument();
    act(() => captured?.[1]({ size: 16 }));
    expect(sent).toEqual([['size', '16']]);
    expect(screen.getByText('number:16')).toBeInTheDocument();
    replace({ size: '8' });
    expect(screen.getByText('number:8')).toBeInTheDocument();
  });

  it.each([[1, '1'], [null, 'null']] as const)('keeps the string form of %s distinct from its choice', (option, text) => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const [story] = loadCsfModule({
      default: { args: { mode: text }, argTypes: { mode: { control: 'select', options: [option, 'star'] } } },
      A: { render: function Read() { captured = useArgs(); return null; } },
    }, 'Auto');
    const { replace } = mount(story!);
    expect(captured?.[0].mode).toBe(text);
    replace({ mode: String(option) });
    expect(captured?.[0].mode).toBe(option);
    act(() => captured?.[1]({ mode: text }));
    expect(captured?.[0].mode).toBe(text);
  });

  it('can select null and undefined over a frame-local default and reset to it', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const icon = <span />;
    const [story] = loadCsfModule({
      default: { args: { icon }, argTypes: { icon: { control: 'select', options: [null, undefined, 'star'] } } },
      A: { render: function Read() { captured = useArgs(); return null; } },
    }, 'Auto');
    const { sent, replace } = mount(story!);
    expect(captured?.[0].icon).toBe(icon);
    replace({ icon: 'null' });
    expect(captured?.[0].icon).toBeNull();
    act(() => captured?.[1]({ icon: undefined }));
    expect(sent).toContainEqual(['icon', 'undefined']);
    expect(captured?.[0].icon).toBeUndefined();
    act(() => captured?.[2](['icon']));
    expect(captured?.[0].icon).toBe(icon);
  });

  it('keeps literal dotted and empty arg names local', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const [story] = loadCsfModule({
      default: { args: { 'border.width': 1, '': 'default', n: 2 } },
      A: { render: function Read() { captured = useArgs(); return null; } },
    }, 'Auto');
    const { sent } = mount(story!);
    expect(captured?.[0]).toEqual({ 'border.width': 1, '': 'default', n: 2 });
    act(() => captured?.[1]({ 'border.width': 3, '': 'next' }));
    expect(sent).toEqual([]);
    expect(captured?.[0]).toEqual({ 'border.width': 3, '': 'next', n: 2 });
  });

  it('clears an arg updated to undefined, rather than putting the story’s own back', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return <p>label:{String(captured[0].label)}</p>;
        },
      }),
    );
    act(() => captured?.[1]({ label: undefined }));
    expect(sent).toEqual([]);
    expect(screen.getByText('label:undefined')).toBeInTheDocument();
    expect(captured && Object.hasOwn(captured[0], 'label')).toBe(false);
    act(() => captured?.[2](['label']));
    expect(screen.getByText('label:x')).toBeInTheDocument();
  });

  it('resets frame-local values back to the original args', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return null;
        },
      }),
    );
    act(() => captured?.[1]({ onClick: () => 'next', extra: () => 'extra', n: 2 }));
    act(() => captured?.[2]());
    expect(captured?.[0]).toEqual({ n: 1, label: 'x', onClick: original });
    expect(sent).toContainEqual(['n', 1]);
  });

  it('resets a sent value over an unsendable original, and the original survives a reload', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load({
      render: function Read() {
        captured = useArgs();
        return null;
      },
    });
    const first = mount(story);
    act(() => captured?.[1]({ onClick: 'a string' }));
    expect(first.sent).toEqual([['onClick', 'a string']]);
    first.sent.length = 0;
    act(() => captured?.[2](['onClick']));
    expect(first.sent).toEqual([['onClick', undefined]]);
    expect(captured?.[0].onClick).toBe(original);
    first.unmount();

    captured = undefined as typeof captured;
    expect(first.port.config).toEqual({ n: 1, label: 'x', onClick: undefined });
    mount(story, first.port.config);
    expect(captured?.[0].onClick).toBe(original);
  });

  it('leaves a reset key with no original arg out of the args', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = loadCsfModule(
      {
        default: { title: 'ui/Button', args: { n: 1 }, argTypes: { showStops: { control: 'boolean' } } },
        A: {
          render: function Read() {
            captured = useArgs();
            return null;
          },
        },
      },
      'Auto',
    )[0] as LoadedStory;
    const { sent } = mount(story);
    act(() => captured?.[1]({ showStops: true, extra: 7 }));
    sent.length = 0;
    act(() => captured?.[2](['showStops', 'extra']));
    expect(sent).toEqual([
      ['showStops', undefined],
      ['extra', undefined],
    ]);
    expect(captured?.[0]).toEqual({ n: 1 });
  });

  it('keeps values the port cannot clone in the frame, and still sends the rest of the patch', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return null;
        },
      }),
    );
    const proxy = new Proxy({ a: 1 }, {});
    const withFn = Object.assign([1, 2], { fn: () => 1 });
    expect(() => act(() => captured?.[1]({ proxy, withFn, n: 2 }))).not.toThrow();
    expect(sent).toEqual([['n', 2]]);
    expect(captured?.[0]).toMatchObject({ n: 2 });
    expect(captured?.[0].proxy).toBe(proxy);
    expect(captured?.[0].withFn).toBe(withFn);
  });

  it('shows the original the moment a key with no control resets, before the port answers', async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const shown: string[] = [];
    mount(
      load({
        render: function Read() {
          captured = useArgs();
          const [args] = captured;
          shown.push(`${args.onClick === original ? 'original' : String(args.onClick)}|${String(args.extra)}`);
          return null;
        },
      }),
      undefined,
      { async: true },
    );
    act(() => captured?.[1]({ onClick: 'stale', extra: 7 }));
    await flush();
    expect(shown.at(-1)).toBe('stale|7');
    const from = shown.length;
    act(() => captured?.[2](['onClick', 'extra']));
    expect(shown.at(-1)).toBe('original|undefined');
    expect('extra' in (captured?.[0] ?? {})).toBe(false);
    await flush();
    expect(shown.slice(from)).toEqual(shown.slice(from).map(() => 'original|undefined'));
  });

  const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  it('keeps writes ordered when config echoes asynchronously', async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const next = () => 'next';
    mount(load({ render: function Read() { captured = useArgs(); return null; } }), undefined, { async: true });
    act(() => {
      captured?.[1]({ n: 2, label: 'sent' });
      captured?.[1]({ n: undefined, label: next });
    });
    await flush();
    expect(captured?.[0].n).toBeUndefined();
    expect(captured?.[0].label).toBe(next);
    act(() => {
      captured?.[1]({ label: next });
      captured?.[1]({ label: 'last' });
      captured?.[1]({ onClick: 'pending' });
      captured?.[2](['onClick']);
    });
    await flush();
    expect(captured?.[0].label).toBe('last');
    expect(captured?.[0].onClick).toBe(original);
  });

  it('waits on the last write to a key alone, until the host has taken it', async () => {
    let scope: ArgsScope | null = null;
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load({ render: function Read() { scope = useContext(ArgsContext); captured = useArgs(); return null; } });
    mount(story, undefined, { async: true });
    const first = captured!;
    const waiting = () => [...scope!.pending.entries()].map(([key, write]) => [key, write.at]);
    act(() => {
      for (let i = 0; i < 3; i += 1) first[1]({ n: 1 });
      first[2](['label']);
    });
    expect(waiting()).toEqual([['n', 3], ['label', 4]]);
    act(() => {
      for (let i = 0; i < 3; i += 1) first[1]({ n: 2 });
    });
    expect(waiting()).toEqual([['n', 7], ['label', 4]]);
    await flush();
    expect(waiting()).toEqual([]);
    // Kept from the first render, whose config held 1: this write does change the config.
    act(() => first[1]({ n: 1 }));
    expect(waiting()).toEqual([['n', 8]]);
    await flush();
    expect(waiting()).toEqual([]);
    expect(captured?.[0].n).toBe(1);
  });

  it('uses the latest trial state from callbacks retained at mount', () => {
    let first: ReturnType<typeof useArgs> | undefined;
    let captured: ReturnType<typeof useArgs> | undefined;
    let scope: ArgsScope | null = null;
    const story = load({ render: function Read() {
      captured = useArgs();
      first ??= captured;
      scope = useContext(ArgsContext);
      return null;
    } });
    const { replace, port } = mount(story);
    replace({ ...port.config, label: 'B', n: 2, extra: 7 });
    act(() => first?.[1]({ n: 2 }));
    expect.soft(scope!.pending.size).toBe(0);
    const callback = () => 'B';
    act(() => first?.[1]({ label: callback }));
    expect.soft(captured?.[0].label).toBe(callback);
    act(() => first?.[2]());
    expect.soft(port.config.extra).toBeUndefined();
    expect(captured?.[0].label).toBe('x');
  });

  it('settles an effect that writes with updateArgs in its dependencies', () => {
    const derive = () => 'derived';
    const writes = vi.fn();
    const renders = vi.fn();
    mount(load({ render: function Read() {
      const [, updateArgs] = useArgs();
      renders();
      useEffect(() => {
        writes();
        if (writes.mock.calls.length < 5) updateArgs({ label: derive });
      }, [updateArgs]);
      return null;
    } }));
    expect(writes).toHaveBeenCalledTimes(1);
    expect(renders).toHaveBeenCalledTimes(2);
  });

  it('keeps the old object until a replacement arrives and retains the replacement after remount', async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const [story] = loadCsfModule({
      default: { args: { button: { label: 'open', callback: original } } },
      A: { render: function Read() { captured = useArgs(); return null; } },
    }, 'Auto');
    const { port, unmount } = mount(story!, undefined, { async: true });
    act(() => captured?.[1]({ button: { label: 'close' } }));
    expect.soft(captured?.[0].button).toEqual({ label: 'open', callback: original });
    await flush();
    expect(captured?.[0].button).toEqual({ label: 'close' });
    unmount();
    mount(story!, port.config);
    expect(captured?.[0].button).toEqual({ label: 'close' });
  });

  it('restores panel edits against the last object the story wrote', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const [story] = loadCsfModule({
      default: { args: { button: { label: 'original', callback: original } } },
      A: { render: function Read() { captured = useArgs(); return null; } },
    }, 'Auto');
    const { replace, port } = mount(story!);
    act(() => captured?.[1]({ button: { label: 'replacement' } }));
    expect(captured?.[0].button).toEqual({ label: 'replacement' });
    replace({ button: { ...(port.config.button as Args), label: 'panel' } });
    expect(captured?.[0].button).toEqual({ label: 'panel' });
  });

  describe.each([['synchronous', false], ['async', true]])('a story that replaced an object holding a callback, on a %s host', (_name, isAsync) => {
    const replaced = async (written: Args) => {
      let captured: ReturnType<typeof useArgs> | undefined;
      const [story] = loadCsfModule({
        default: { args: { button: { label: 'open', callback: original } } },
        A: { render: function Read() { captured = useArgs(); return null; } },
      }, 'Auto');
      const { replace, port } = mount(story!, undefined, { async: isAsync });
      const write = async (button: Args) => {
        act(() => captured?.[1]({ button }));
        await flush();
      };
      await write(written);
      return { replace, port, write, button: () => captured?.[0].button, defaults: story!.config.defaults() as Args };
    };

    it('shows its own arg again once the panel resets it, and after an edit from there', async () => {
      const { replace, port, button, defaults } = await replaced({ label: 'close' });
      expect(button()).toEqual({ label: 'close' });
      replace({ button: { ...(port.config.button as Args), label: 'panel' } });
      expect(button()).toEqual({ label: 'panel' });
      replace(defaults);
      expect(button()).toEqual({ label: 'open', callback: original });
      replace({ button: { label: 'panel' } });
      expect(button()).toEqual({ label: 'panel', callback: original });
    });

    it('keeps an object it wrote that reads as the default without its callback', async () => {
      const { button, write } = await replaced({ label: 'close' });
      await write({ label: 'open' });
      expect(button()).toEqual({ label: 'open' });
    });
  });

  const label = (value: unknown) =>
    value === original ? 'original' : typeof value === 'function' ? 'fn' : String(value);

  it('shows a config load that follows a reset, for a key with an original arg', async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const shown: string[] = [];
    const story = load({
      render: function Read() {
        captured = useArgs();
        shown.push(label(captured[0].onClick));
        return null;
      },
    });
    const defaults = story.config.defaults() as Args;
    const { replace } = mount(story, undefined, { async: true });
    act(() => captured?.[1]({ onClick: 'armed' }));
    await flush();
    expect(shown.at(-1)).toBe('armed');
    const from = shown.length;
    act(() => captured?.[2](['onClick']));
    await flush();
    expect(shown.slice(from).every((entry) => entry === 'original')).toBe(true);
    replace({ ...defaults, onClick: 'other' });
    expect(shown.at(-1)).toBe('other');
    replace({ ...defaults, onClick: 'armed' });
    expect(shown.at(-1)).toBe('armed');
  });

  it('shows a config load that follows a reset, for a key with no original arg', async () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load({
      render: function Read() {
        captured = useArgs();
        return null;
      },
    });
    const defaults = story.config.defaults() as Args;
    const { replace } = mount(story, undefined, { async: true });
    act(() => captured?.[1]({ extra: 7 }));
    await flush();
    act(() => captured?.[2](['extra']));
    await flush();
    expect('extra' in (captured?.[0] ?? {})).toBe(false);
    replace({ ...defaults, extra: 9 });
    expect(captured?.[0].extra).toBe(9);
  });

  it('keeps a frame-local value only while config holds what it held when the value was set', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load({
      render: function Read() {
        captured = useArgs();
        return null;
      },
    });
    const defaults = story.config.defaults() as Args;
    const { replace } = mount(story);
    const fn2 = () => 'fn2';
    act(() => captured?.[1]({ onClick: fn2 }));
    expect(captured?.[0].onClick).toBe(fn2);
    replace({ ...defaults });
    expect(captured?.[0].onClick).toBe(fn2);
    replace({ ...defaults, onClick: 'x' });
    expect(captured?.[0].onClick).toBe('x');
    replace({ ...defaults });
    expect(captured?.[0].onClick).toBe(original);
  });

  it('keeps a class instance in the frame with its methods', () => {
    class Color {
      hex() {
        return '#fff';
      }
    }
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return null;
        },
      }),
    );
    act(() => captured?.[1]({ color: new Color() }));
    expect(sent).toEqual([]);
    expect((captured?.[0].color as Color).hex()).toBe('#fff');
  });

  it('keeps a React element in the frame and renders it', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const { sent } = mount(
      load({
        render: function Read() {
          captured = useArgs();
          return <div>{captured[0].icon as ReactNode}</div>;
        },
      }),
    );
    act(() => captured?.[1]({ icon: <b>local</b> }));
    expect(sent).toEqual([]);
    expect(screen.getByText('local').tagName).toBe('B');
  });

  it('shares frame-local values between a decorator and the story', () => {
    let fromDecorator: ReturnType<typeof useArgs> | undefined;
    let seen: Args | undefined;
    mount(
      load({
        decorators: [
          (Story: ComponentType) => {
            function Decorate() {
              fromDecorator = useArgs();
              return <Story />;
            }
            return <Decorate />;
          },
        ],
        render: (args: Args) => {
          seen = args;
          return null;
        },
      }),
    );
    const next = () => 'next';
    act(() => fromDecorator?.[1]({ onClick: next }));
    expect(seen?.onClick).toBe(next);
  });
});

describe('useArgs shim', () => {
  const load = (renderFn: (args: Record<string, unknown>) => React.ReactNode) =>
    loadCsfModule(
      {
        default: { title: 'ui/Slider', args: { thumbCount: 3, label: 'x', onInput: () => {} } },
        Playground: { args: { label: 'y' }, render: renderFn },
      },
      'Auto',
    )[0];

  it('reads the story args and writes each patched key through setConfig', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const story = load(() => {
      captured = useArgs();
      return <p>{String(captured[0].thumbCount)}</p>;
    });
    if (!story) throw new Error('no story');
    const setConfig = vi.fn();
    const ctx: StoryContext = {
      config: { thumbCount: 5, label: 'y' },
      setConfig,
      state: null,
      setState: vi.fn(),
      globals: {},
      title: story.title,
      name: story.name,
    };
    function Render() {
      return story?.render(ctx);
    }
    render(<Render />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(captured?.[0]).toEqual({ thumbCount: 5, label: 'y', onInput: expect.any(Function) });

    act(() => captured?.[1]({ thumbCount: 4, label: 'z' }));
    expect(setConfig.mock.calls).toEqual([
      ['thumbCount', 4],
      ['label', 'z'],
    ]);

    setConfig.mockClear();
    act(() => captured?.[2](['label']));
    expect(setConfig.mock.calls).toEqual([['label', 'y']]);

    setConfig.mockClear();
    act(() => captured?.[2]());
    expect(setConfig.mock.calls).toEqual([
      ['thumbCount', 3],
      ['label', 'y'],
    ]);
  });

  it('resets keys updateArgs wrote that have no config leaf', () => {
    let captured: ReturnType<typeof useArgs> | undefined;
    const [story] = loadCsfModule(
      {
        default: { title: 'ui/Keycaps', args: { label: 'x', separator: null, onInput: () => {} } },
        A: {
          render: function ReadArgs() {
            captured = useArgs();
            return null;
          },
        },
      },
      'Auto',
    );
    if (!story) throw new Error('no story');
    expect(Object.keys(story.config.nodes)).toEqual(['label']);
    const setConfig = vi.fn();
    const ctx: StoryContext = {
      config: { label: 'changed', separator: '+', extra: 7 },
      setConfig,
      state: null,
      setState: vi.fn(),
      globals: {},
      title: story.title,
      name: story.name,
    };
    function Render() {
      return story?.render(ctx);
    }
    render(<Render />);

    act(() => captured?.[2]());
    expect(setConfig.mock.calls).toEqual([
      ['label', 'x'],
      ['separator', undefined],
      ['extra', undefined],
    ]);

    setConfig.mockClear();
    act(() => captured?.[2](['extra', 'onInput']));
    expect(setConfig.mock.calls).toEqual([['extra', undefined]]);
  });

  it('throws outside a CSF story', () => {
    function Stray() {
      useArgs();
      return null;
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Stray />)).toThrow(/useArgs/);
    vi.restoreAllMocks();
  });
});
