import { AUTO, f } from '@weasel-js/labkit/config';
import { createElement, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import type { IconTable } from '@weasel-js/icons';
import { useIconGlyph } from '@weasel-js/icons/react';
import * as playhead from '../timeline/Playhead.stories';
import { runStory } from './runStory';

const FILE = '/repo/x.stories.tsx';
const AUTO_TITLE = 'Auto';

/** The element runStory mounted into: the story host's ancestor that is a child of the body. */
function outermost(el: HTMLElement): HTMLElement {
  let box = el;
  while (box.parentElement && box.parentElement !== document.body) box = box.parentElement;
  return box;
}

function boom(): never {
  throw new Error('button missing');
}

/** A story writing its own config on mount: the trial has to re-render it, and play has to see the write. */
function Renamer({ label, setConfig }: { label: string; setConfig: (path: string, value: unknown) => void }) {
  useEffect(() => {
    if (label !== 'renamed') setConfig('label', 'renamed');
  }, [label, setConfig]);
  return createElement('button', { type: 'button' }, label);
}

/** Says which of `names` the icon registry above it holds. */
function Glyphs({ names }: { names: readonly string[] }) {
  const [kit, own] = [useIconGlyph(names[0]), useIconGlyph(names[1])];
  return createElement('p', null, `${kit !== undefined} ${own !== undefined}`);
}

const mod = {
  default: meta({ title: 'Test/Run' }),
  Plain: story({ render: () => null }),
  Glyphs: story({ render: () => createElement(Glyphs, { names: ['ui:page', 'own:dot'] }) }),
  Seen: story({
    config: f.schema({ label: f.string('hello') }),
    render: ({ config, setConfig }) => createElement(Renamer, { label: config.label, setConfig }),
    play: async ({ canvasElement, config }) => {
      if (!canvasElement.matches('.fg-story[data-fg-host]')) throw new Error(`canvasElement is ${canvasElement.className}`);
      if (!canvasElement.isConnected) throw new Error('canvasElement is not in the document');
      const button = canvasElement.querySelector('button');
      if (button?.textContent !== 'renamed') throw new Error(`button reads "${button?.textContent}"`);
      if (config.label !== 'renamed') throw new Error(`config.label is "${config.label}"`);
    },
  }),
  Sized: story({
    viewport: { width: 960, height: 640 },
    render: () => null,
    play: async ({ canvasElement }) => {
      const box = outermost(canvasElement);
      if (box.style.width !== '960px' || box.style.height !== '640px') {
        throw new Error(`the story's box is ${box.style.width} by ${box.style.height}`);
      }
    },
  }),
  Unsized: story({
    render: () => null,
    play: async ({ canvasElement }) => {
      const box = outermost(canvasElement);
      if (box.style.width || box.style.height !== '100vh') throw new Error(`the story's box is ${box.style.width} by ${box.style.height}`);
    },
  }),
  Moded: story({
    render: ({ globals }) => createElement('p', null, String(globals.mode)),
    play: async ({ canvasElement, globals }) => {
      if (globals.mode !== 'dark') throw new Error(`play saw mode ${String(globals.mode)}`);
      if (canvasElement.textContent !== 'dark') throw new Error(`the story rendered "${canvasElement.textContent}"`);
    },
  }),
  Throwing: story({
    render: () => {
      throw new Error('render broke');
    },
  }),
  Failing: story({
    render: () => null,
    play: async () => boom(),
  }),
  Stateful: story({
    config: f.schema({ step: f.number(2) }),
    initialState: ({ step }) => ({ n: step }),
    render: ({ state }) => createElement('p', null, String(state.n)),
    play: async ({ canvasElement }) => {
      if (canvasElement.textContent !== '2') throw new Error(`the story rendered "${canvasElement.textContent}"`);
    },
  }),
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('runStory', () => {
  it('runs a timeline story at the start of its declared span', async () => {
    await runStory(playhead, 'LeadInOnce', '/repo/Playhead.stories.tsx', AUTO_TITLE, {
      check: (host) => expect(host.textContent).toContain('Lead-in: 1.00s to go'),
    });
  });
  it('runs a story that renders and has no play', async () => {
    await expect(runStory(mod, 'Plain', FILE, AUTO_TITLE)).resolves.toBeUndefined();
    expect(document.body.children).toHaveLength(0);
  });

  it("draws the story's icons from the kit's tables and the setup's, as the workshop does", async () => {
    const own: IconTable = { namespace: 'own', owner: 'test', icons: { dot: { body: '<circle cx="10" cy="10" r="4"/>', group: 'test', tags: [] } } };
    const read = async (setup: { icons?: readonly IconTable[] }) => {
      let text: string | null = null;
      await runStory(mod, 'Glyphs', FILE, AUTO_TITLE, { setup, check: (host) => { text = host.textContent; } });
      return text;
    };
    expect(await read({})).toBe('true false');
    expect(await read({ icons: [own] })).toBe('true true');
  });

  it('renders the story in the page, and plays it against its host with the config it wrote', async () => {
    await expect(runStory(mod, 'Seen', FILE, AUTO_TITLE)).resolves.toBeUndefined();
    expect(document.body.children).toHaveLength(0);
  });

  it("gives a story with a viewport a box of that size, as the workshop's stage does", async () => {
    await expect(runStory(mod, 'Sized', FILE, AUTO_TITLE)).resolves.toBeUndefined();
  });

  it("gives a story with no viewport the page's height and no width, even after a sized one", async () => {
    await runStory(mod, 'Sized', FILE, AUTO_TITLE);
    await expect(runStory(mod, 'Unsized', FILE, AUTO_TITLE)).resolves.toBeUndefined();
  });

  it("loads a CSF story under the setup's project parameters", async () => {
    const csf = {
      default: { title: 'Test/Csf' },
      Parametered: {
        render: (_args: unknown, { parameters }: { parameters: Record<string, unknown> }) => {
          if (parameters.project !== true) throw new Error('no project parameters');
          return null;
        },
      },
    };
    await expect(runStory(csf, 'Parametered', FILE, AUTO_TITLE, { setup: { parameters: { project: true } } })).resolves.toBeUndefined();
  });

  it("themes the story's host by the story's own globals over the toolbar's, as a frame does", async () => {
    const csf = { default: { title: 'Test/Csf' }, Dark: { globals: { mode: 'dark' }, render: () => null } };
    const applyGlobals = vi.fn();
    await runStory(csf, 'Dark', FILE, AUTO_TITLE, { setup: { applyGlobals }, globals: { mode: 'light', density: 'compact' } });
    expect(applyGlobals).toHaveBeenCalled();
    expect(applyGlobals.mock.calls.at(-1)![0]).toEqual({ mode: 'dark', density: 'compact' });
  });

  it('names the load phase when the file has no such export', async () => {
    await expect(runStory(mod, 'Missing', FILE, AUTO_TITLE)).rejects.toThrow(
      `load fault: ${FILE} has no story export "Missing"`,
    );
  });

  it('refuses an isolated story, mounting nothing', async () => {
    const isolated = { ...mod, Alone: story({ isolate: 'measures the window', render: () => null }) };
    const prepare = vi.fn();
    await expect(runStory(isolated, 'Alone', FILE, AUTO_TITLE, { setup: { prepare } })).rejects.toThrow(/^load fault: "Alone" .*: measures the window$/);
    expect(prepare).not.toHaveBeenCalled();
  });

  it('names the load phase when the module cannot be loaded as stories', async () => {
    const broken = Object.defineProperty({ default: { title: 'Test/Broken' } }, 'Plain', {
      enumerable: true,
      get: () => {
        throw new Error('export blew up');
      },
    });
    await expect(runStory(broken, 'Plain', FILE, AUTO_TITLE)).rejects.toThrow('load fault: export blew up');
  });

  it("names the mount phase when the setup's prepare fails", async () => {
    const prepare = async () => {
      throw new Error('font missing');
    };
    await expect(runStory(mod, 'Plain', FILE, AUTO_TITLE, { setup: { prepare } })).rejects.toThrow('mount fault: font missing');
    expect(document.body.children).toHaveLength(0);
  });

  it('names the render phase when the story throws while rendering', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(runStory(mod, 'Throwing', FILE, AUTO_TITLE)).rejects.toThrow('render fault: render broke');
    } finally {
      spy.mockRestore();
    }
    expect(document.body.children).toHaveLength(0);
  });

  it('carries the play function’s stack when play fails', async () => {
    const error = await runStory(mod, 'Failing', FILE, AUTO_TITLE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('play fault: button missing');
    expect((error as Error).stack).toContain('boom');
    expect(document.body.children).toHaveLength(0);
  });

  it("renders a story with its initial state from the first render, as the workshop's trial does", async () => {
    await expect(runStory(mod, 'Stateful', FILE, AUTO_TITLE)).resolves.toBeUndefined();
  });

  it('renders and plays the story under the globals it is given', async () => {
    await expect(runStory(mod, 'Moded', FILE, AUTO_TITLE, { globals: { mode: 'dark' } })).resolves.toBeUndefined();
  });

  it('runs check on the host after play, before unmounting, and names the check phase when it throws', async () => {
    const seen: string[] = [];
    const check = (host: HTMLElement) => {
      seen.push(`${host.isConnected} ${host.querySelector('button')?.textContent}`);
    };
    await runStory(mod, 'Seen', FILE, AUTO_TITLE, { check });
    expect(seen).toEqual(['true renamed']);
    const failing = () => {
      throw new Error('3 violations');
    };
    await expect(runStory(mod, 'Plain', FILE, AUTO_TITLE, { check: failing })).rejects.toThrow('check fault: 3 violations');
    expect(document.body.children).toHaveLength(0);
  });
});

it('opens a story with resolved initial Auto settings and follows writes to their dependencies', async () => {
  const config = f.schema({
    width: f.number(640),
    gap: f.number(12).auto((c) => Number(c.width) / 64 + 1).initial(AUTO),
  });
  const initialState = vi.fn(({ gap }: { gap: number }) => gap);
  const timeline = vi.fn(({ gap }: { gap: number }) => ({ duration: gap * 100 }));
  const Auto = story({
    config,
    initialState,
    timeline,
    render: ({ config, state, setConfig }) => createElement('button', {
      onClick: () => setConfig('width', 1280),
    }, `${state}/${config.gap}`),
    play: async ({ config, canvasElement }) => {
      expect(config.gap).toBe(11);
      canvasElement.querySelector('button')?.click();
    },
  });
  await runStory({ ...mod, Auto }, 'Auto', FILE, AUTO_TITLE, {
    check: (host) => expect(host.textContent).toBe('11/21'),
  });
  expect(initialState).toHaveBeenCalledOnce();
  expect(timeline).toHaveBeenCalledWith(expect.objectContaining({ gap: 11 }));
  expect(timeline).toHaveBeenLastCalledWith(expect.objectContaining({ gap: 21 }));
});

it('runs a null-returning initializer once even in a hidden document', async () => {
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const initialState = vi.fn(() => null);
  try {
    const Null = story({
      initialState,
      render: () => createElement('p', null, 'opened'),
      play: ({ canvasElement }) => expect(canvasElement.textContent).toBe('opened'),
    });
    await runStory({ ...mod, Null }, 'Null', FILE, AUTO_TITLE, {
      check: (host) => expect(host.textContent).toBe('opened'),
    });
    expect(initialState).toHaveBeenCalledOnce();
  } finally {
    hidden.mockRestore();
  }
});

it('keeps the story host mounted when a config write starts its timeline', async () => {
  let playHost: HTMLElement | undefined;
  const Timeline = story({
    config: f.schema({ timeline: f.boolean(false) }),
    timeline: ({ timeline }) => timeline ? { duration: 1000 } : null!,
    render: ({ config, setConfig }) => createElement('button', {
      onClick: () => setConfig('timeline', true),
    }, String(config.timeline)),
    play: async ({ canvasElement }) => {
      playHost = canvasElement;
      playHost.querySelector('button')?.click();
    },
  });
  await runStory({ ...mod, Timeline }, 'Timeline', FILE, AUTO_TITLE, {
    check: (host) => {
      expect(host).toBe(playHost);
      expect(host.isConnected).toBe(true);
      expect(host.textContent).toBe('true');
    },
  });
});
