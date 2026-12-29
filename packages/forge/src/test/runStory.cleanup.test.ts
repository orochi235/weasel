import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CsfPlayContext } from '../csf/types';
import { meta, story } from '../story/define';
import { runStory } from './runStory';

vi.mock('react-dom/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom/client')>();
  return { ...actual, createRoot: vi.fn(actual.createRoot) };
});

const FILE = '/repo/x.stories.tsx';

const mod = {
  default: meta({ title: 'Test/Cleanup' }),
  Plain: story({ render: () => null }),
  Failing: story({
    render: () => null,
    play: async () => {
      throw new Error('play broke');
    },
  }),
  Hanging: story({
    render: () => null,
    play: () => new Promise<void>(() => {}),
  }),
};

/** Mounts a real root, but makes its unmount throw after unmounting. */
async function unmountThrows() {
  const { createRoot: real } = await vi.importActual<typeof import('react-dom/client')>('react-dom/client');
  vi.mocked(createRoot).mockImplementationOnce((container, options) => {
    const root = real(container, options);
    // The root's methods live on its prototype, so a spread would lose them.
    return {
      render: (children) => root.render(children),
      unmount: () => {
        root.unmount();
        throw new Error('unmount broke');
      },
    };
  });
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('runStory faults outside the story', () => {
  it('names the mount phase when the root cannot be created', async () => {
    vi.mocked(createRoot).mockImplementationOnce(() => {
      throw new Error('no root');
    });
    await expect(runStory(mod, 'Plain', FILE, 'Auto')).rejects.toThrow('mount fault: no root');
    expect(document.body.children).toHaveLength(0);
  });

  it('reports a failing unmount when the story itself passed, having still removed the container', async () => {
    await unmountThrows();
    const error = await runStory(mod, 'Plain', FILE, 'Auto').catch((e: unknown) => e);
    expect((error as Error).message).toBe('cleanup fault: unmount broke');
    expect((error as Error).cause).toBeInstanceOf(Error);
    expect(document.body.children).toHaveLength(0);
  });

  it('throws the story’s own failure over a failing unmount', async () => {
    await unmountThrows();
    await expect(runStory(mod, 'Failing', FILE, 'Auto')).rejects.toThrow('play fault: play broke');
    expect(document.body.children).toHaveLength(0);
  });

  it('mounts nothing for a timed-out run whose prepare settles after the next run started', async () => {
    let release: () => void = () => {};
    const prepare = () =>
      new Promise<void>((resolve) => {
        release = resolve;
      });
    const stale = runStory(mod, 'Plain', FILE, 'Auto', { setup: { prepare } });
    const superseded = expect(stale).rejects.toThrow('another story run started');
    await expect(runStory(mod, 'Plain', FILE, 'Auto')).resolves.toBeUndefined();
    vi.mocked(createRoot).mockClear();
    release();
    await superseded;
    expect(createRoot).not.toHaveBeenCalled();
    expect(document.body.children).toHaveLength(0);
  });

  it('unmounts the story a timed-out run left behind when the next run starts', async () => {
    // The test runner would have timed this out and moved on. It can still
    // reject later, once the next run unmounts its host.
    runStory(mod, 'Hanging', FILE, 'Auto').catch(() => {});
    await vi.waitFor(() => expect(document.querySelector('.fg-story[data-fg-host]')).not.toBeNull());
    expect(document.body.children).toHaveLength(1);
    await expect(runStory(mod, 'Plain', FILE, 'Auto')).resolves.toBeUndefined();
    expect(document.body.children).toHaveLength(0);
  });
});

describe('a story run in a document that runs no frames', () => {
  const show = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  afterEach(() => {
    vi.restoreAllMocks();
    delete (document as { fonts?: unknown }).fonts;
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  it('settles while its document is hidden', async () => {
    Object.defineProperty(document, 'fonts', { value: Object.assign(new EventTarget(), { ready: Promise.resolve() }), configurable: true });
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    show('hidden');
    await expect(runStory(mod, 'Plain', FILE, 'Auto')).resolves.toBeUndefined();
  });

  it('settles once its own play has hidden the document', async () => {
    Object.defineProperty(document, 'fonts', { value: Object.assign(new EventTarget(), { ready: Promise.resolve() }), configurable: true });
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    const Hides = story({
      render: () => null,
      play: () => {
        frames.mockReturnValue(1);
        show('hidden');
      },
    });
    await expect(runStory({ ...mod, Hides }, 'Hides', FILE, 'Auto')).resolves.toBeUndefined();
  });
});

it('rejects a superseded play without running its check', async () => {
  let finishPlay = () => {};
  let signalPlaying = () => {};
  const playing = new Promise<void>((resolve) => { signalPlaying = resolve; });
  const Paused = story({
    render: () => null,
    play: () => new Promise<void>((resolve) => {
      finishPlay = resolve;
      signalPlaying();
    }),
  });
  const check = vi.fn();
  const first = runStory({ ...mod, Paused }, 'Paused', FILE, 'Auto', { check });
  const stopped = expect(first).rejects.toThrow('another story run started');
  await playing;
  await runStory(mod, 'Plain', FILE, 'Auto');
  finishPlay();
  await stopped;
  expect(check).not.toHaveBeenCalled();
});

it('aborts a superseded play, whose next step does not run', async () => {
  let go = () => {};
  let signalPlaying = () => {};
  const playing = new Promise<void>((resolve) => { signalPlaying = resolve; });
  const next = vi.fn();
  let ended: Promise<unknown> = Promise.resolve();
  let signal: AbortSignal | undefined;
  const csf = {
    default: { title: 'Test/Steps' },
    Slow: {
      render: () => null,
      play: ({ step, abortSignal }: CsfPlayContext) => {
        signal = abortSignal;
        const play = (async () => {
          await new Promise<void>((resolve) => {
            go = resolve;
            signalPlaying();
          });
          await step('Click', next);
        })();
        ended = play.catch((error: unknown) => error);
        return play;
      },
    },
  };
  const stopped = expect(runStory(csf, 'Slow', FILE, 'Auto')).rejects.toThrow('another story run started');
  await playing;
  expect(signal!.aborted).toBe(false);
  await runStory(mod, 'Plain', FILE, 'Auto');
  go();
  await stopped;
  expect(await ended).toBe(signal!.reason);
  expect(next).not.toHaveBeenCalled();
});

it('reports a render fault while play is still pending', async () => {
  function Breakable() {
    const [broken, breakRender] = useState(false);
    if (broken) throw new Error('broken during play');
    return createElement('button', { onClick: () => breakRender(true) }, 'Break');
  }
  const Breaks = story({
    render: () => createElement(Breakable),
    play: ({ canvasElement }) => {
      canvasElement.querySelector('button')?.click();
      return new Promise<void>(() => {});
    },
  });
  await expect(runStory({ ...mod, Breaks }, 'Breaks', FILE, 'Auto')).rejects.toThrow('render fault: broken during play');
  expect(document.body.children).toHaveLength(0);
}, 3000);

it.each(['before paint', 'during play'])('keeps the same canvas when the story goes offscreen %s', async (when) => {
  let report = (_isIntersecting: boolean) => {};
  class Intersection {
    constructor(private readonly callback: IntersectionObserverCallback) {}
    observe(target: Element) {
      if (!target.matches('.fg-story')) return;
      report = (isIntersecting) => {
        flushSync(() => this.callback(
          [{ isIntersecting, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver,
        ));
      };
    }
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Intersection);
  const fonts = Object.getOwnPropertyDescriptor(document, 'fonts');
  let releaseFonts = () => {};
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: Object.assign(new EventTarget(), { ready: new Promise<void>((resolve) => { releaseFonts = resolve; }) }),
  });
  let canvas: HTMLCanvasElement | null = null;
  const Offscreen = story({
    render: () => createElement('canvas'),
    play: ({ canvasElement }) => {
      expect(canvasElement.querySelector('canvas')).toBe(canvas);
      if (when === 'during play') {
        report(false);
        expect(canvasElement.querySelector('canvas')).toBe(canvas);
      }
    },
  });
  const result = runStory({ ...mod, Offscreen }, 'Offscreen', FILE, 'Auto');
  void result.catch(() => {});
  try {
    await vi.waitFor(() => expect(document.querySelector('canvas')).not.toBeNull());
    canvas = document.querySelector('canvas');
    if (when === 'before paint') {
      report(false);
      expect(document.querySelector('canvas')).toBe(canvas);
    }
    releaseFonts();
    await result;
  } finally {
    report(true);
    releaseFonts();
    await result.catch(() => {});
    if (fonts) Object.defineProperty(document, 'fonts', fonts);
    else delete (document as { fonts?: unknown }).fonts;
    vi.unstubAllGlobals();
  }
});

it('aborts a hanging play and unmounts when its caller cancels the run', async () => {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let playing: AbortSignal | undefined;
  const Pending = story({
    render: () => createElement('canvas'),
    play: ({ abortSignal }) => {
      playing = abortSignal;
      return new Promise<void>(() => {});
    },
  });
  const run = runStory({ ...mod, Pending }, 'Pending', FILE, 'Auto', options);
  void run.catch(() => {});
  const reason = new Error('test timed out');
  try {
    await vi.waitFor(() => expect(playing).toBeDefined());
    controller.abort(reason);
    await vi.waitFor(() => expect(playing?.reason).toBe(reason));
    await expect(run).rejects.toBe(reason);
    expect(document.querySelector('canvas')).toBeNull();
  } catch (error) {
    await runStory(mod, 'Plain', FILE, 'Auto');
    await run.catch(() => {});
    throw error;
  }
});
