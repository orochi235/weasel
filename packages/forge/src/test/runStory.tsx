import { HeldClock } from '@weasel-js/labkit';
import { clockSpecOf } from '../timeline/clockSpec';
import { applyConfigWrite, resolveConfigSchema, startAutoPathsOf, useResolvedConfig } from '@weasel-js/labkit/config';
import { type RefObject, useEffect, useMemo, useState } from 'react';
import { afterPaint } from '../frame/afterPaint';
import type { FrameSetup } from '../frame/FrameController';
import { createKitRoot } from '../kitIcons';
import type { StoryGlobals } from '../protocol/messages';
import { storyConfig } from '../shell/globals';
import { StoryGlobalsContext } from '../shell/StoryGlobalsContext';
import { KeepStoryShown } from '../shell/storyShow';
import { StoryTrial } from '../shell/StoryTrial';
import { loadStories } from '../story/load';
import type { LoadedStory } from '../story/types';

/** Prefixes `error` with the phase it came from, keeping its stack. */
function phased(phase: string, error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const out = new Error(`${phase} fault: ${message}`, { cause: error });
  if (error instanceof Error && error.stack) out.stack = `${phase} fault: ${error.stack}`;
  return out;
}

/** Resolves once `host` has painted; never, where `signal` aborts first. */
const settle = (host: HTMLElement, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A hidden document paints at once, before React has run the updates a play left queued.
    const cancel = afterPaint(host, () => {
      timer = setTimeout(resolve, 0);
    });
    signal.addEventListener('abort', () => {
      cancel();
      clearTimeout(timer);
    }, { once: true });
  });

interface TestTrialProps {
  story: LoadedStory;
  setup: FrameSetup;
  hostRef: RefObject<HTMLElement | null>;
  /** The config in force after each commit, so `play` reads what the story last wrote. */
  onConfig: (config: unknown) => void;
  onRendered: () => void;
  onError: (error: unknown) => void;
}

/** The trial a story test runs in: its config and state, held the way a lab trial holds them. */
function TestTrial({ story, setup, hostRef, onConfig, onRendered, onError }: TestTrialProps) {
  const schema = useMemo(() => resolveConfigSchema(story.config), [story.config]);
  const [stored, setStored] = useState<{ config: unknown; autoPaths: readonly string[] }>(() => ({
    config: story.config.defaults(),
    autoPaths: startAutoPathsOf(schema),
  }));
  const { config } = useResolvedConfig(schema, stored.config, stored.autoPaths);
  const [state, setState] = useState<unknown>(null);
  useEffect(() => onConfig(storyConfig(config)), [config, onConfig]);
  const ctx = {
    config,
    state,
    setConfig: (path: string, value: unknown) => setStored((prev) => applyConfigWrite(schema, prev.config, prev.autoPaths, path, value, config)),
    setState,
  };
  const trial = <StoryTrial story={story} setup={setup} ctx={ctx} hostRef={hostRef} onRendered={onRendered} onError={onError} />;
  const timeline = story.timeline?.(storyConfig(config), null);
  return (
    <KeepStoryShown.Provider value>
      <HeldClock spec={timeline ? clockSpecOf(timeline) : null} at={0}>{trial}</HeldClock>
    </KeepStoryShown.Provider>
  );
}

/** Options for `runStory`. */
export interface RunStoryOptions {
  /** The frame config (`frameConfig`). */
  setup?: FrameSetup;
  /** The globals the story renders and plays under, as the workshop's toolbar sets them. Default none. */
  globals?: StoryGlobals;
  /** Runs on the story host once the story has rendered and played, before it unmounts; a throw fails the run. */
  check?: (host: HTMLElement) => unknown;
  /** The file's index entry `metaId`, where its meta names an `id`. */
  metaId?: string;
  /** Cancels the run and unmounts its story, including while play is pending. */
  signal?: AbortSignal;
}

/** Stops the story a timed-out test left mounted. */
let leftover: (() => void) | null = null;

/**
 * Renders one story in the test page the way the workshop does — its defaults and initial state, under `globals` —
 * then plays it.
 * Throws on a render the story's boundary caught, a play function that fails, or a story with an `isolate` reason,
 * which needs a document of its own and the test page is not one.
 * Starting another run ends this one and aborts its play's `abortSignal`, without waiting for the play: one that ignores
 * the signal and queries the whole document can still act on the next story.
 */
export async function runStory(
  mod: Record<string, unknown>,
  exportName: string,
  file: string,
  /** The file's index entry title. */
  title: string,
  { setup = {}, globals = {}, check, metaId, signal: caller }: RunStoryOptions = {},
): Promise<void> {
  caller?.throwIfAborted();
  leftover?.();
  let story: LoadedStory | undefined;
  try {
    story = loadStories(mod, title, setup.parameters, metaId).find((s) => s.exportName === exportName);
  } catch (error) {
    throw phased('load', error);
  }
  if (!story) throw new Error(`load fault: ${file} has no story export "${exportName}"`);
  if (story.isolate !== null) {
    throw new Error(`load fault: "${exportName}" in ${file} needs a document of its own, which a story test does not give it: ${story.isolate}`);
  }

  caller?.throwIfAborted();
  const container = document.createElement('div');
  // The workshop gives a story's viewport to its stage, a box of that size, not to the window.
  if (story.viewport) container.style.width = `${story.viewport.width}px`;
  // Without one the stage still fills the workshop's preview: an auto height lays a filling story out 0 tall.
  container.style.height = story.viewport ? `${story.viewport.height}px` : '100vh';
  document.body.append(container);
  let root: ReturnType<typeof createKitRoot> | undefined;
  const run = new AbortController();
  const { signal } = run;
  const interrupted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
  });
  const phase = <T,>(perform: () => T, label?: string): Promise<Awaited<T>> => {
    const work = (async () => {
      signal.throwIfAborted();
      return perform();
    })().catch((error: unknown) => {
      throw label && !(signal.aborted && error === signal.reason) ? phased(label, error) : error;
    });
    return Promise.race([interrupted, work]);
  };
  let markRendered: () => void = () => {};
  const rendered = new Promise<void>((resolve) => {
    markRendered = resolve;
  });
  /** Returns what unmounting threw, having released everything else regardless. */
  const cleanup = (): { error: unknown } | null => {
    if (leftover === supersede) leftover = null;
    caller?.removeEventListener('abort', cancel);
    let thrown: { error: unknown } | null = null;
    run.abort(new Error('the story run ended'));
    try {
      root?.unmount();
    } catch (error) {
      thrown = { error };
    } finally {
      root = undefined;
      container.remove();
    }
    return thrown;
  };
  const stop = (reason: unknown) => {
    run.abort(reason);
    cleanup();
  };
  const supersede = () => stop(new Error('another story run started'));
  const cancel = () => stop(caller?.reason);
  leftover = supersede;
  caller?.addEventListener('abort', cancel, { once: true });

  const hostRef: RefObject<HTMLElement | null> = { current: null };
  let config: unknown;
  const fail = (error: unknown) => run.abort(phased('render', error));

  let failure: { error: unknown } | null = null;
  try {
    await phase(() => setup.prepare?.(story), 'mount');
    await phase(() => {
      root = createKitRoot(container, setup.icons, { onUncaughtError: fail });
      root.render(
        <StoryGlobalsContext.Provider value={globals}>
          <TestTrial
            story={story}
            setup={setup}
            hostRef={hostRef}
            onConfig={(next) => {
              config = next;
            }}
            onRendered={markRendered}
            onError={fail}
          />
        </StoryGlobalsContext.Provider>,
      );
    }, 'mount');
    await phase(() => rendered);
    await phase(() => settle(container, signal));
    const host = hostRef.current;
    if (!host) throw new Error('render fault: the story host never mounted');
    if (story.play) {
      const play = story.play;
      await phase(() => play({ canvasElement: host, config, globals, abortSignal: signal }), 'play');
      await phase(() => settle(container, signal));
    }
    if (check) await phase(() => check(host), 'check');
  } catch (error) {
    failure = { error };
  }
  const cleanupError = cleanup();
  if (failure) throw failure.error;
  if (cleanupError) throw phased('cleanup', cleanupError.error);
}
