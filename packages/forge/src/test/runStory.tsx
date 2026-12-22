import { HeldClock } from '@weasel-js/labkit';
import { clockSpecOf } from '../timeline/clockSpec';
import { withConfigValueAt } from '@weasel-js/labkit/config';
import { type RefObject, useEffect, useState } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import { createKitRoot } from '../kitIcons';
import type { StoryGlobals } from '../protocol/messages';
import { storyConfig } from '../shell/globals';
import { StoryGlobalsContext } from '../shell/StoryGlobalsContext';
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

const settle = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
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
  const [config, setConfigState] = useState<unknown>(() => story.config.defaults());
  // Seeded before the first render, as the workshop's trial is, so the story never renders with `null` state.
  const [state, setState] = useState<unknown>(() => story.initialState?.(storyConfig(config)) ?? null);
  useEffect(() => onConfig(config), [config, onConfig]);
  const ctx = {
    config,
    state,
    setConfig: (path: string, value: unknown) => setConfigState((prev: unknown) => withConfigValueAt(prev, path, value)),
    setState,
  };
  const trial = <StoryTrial story={story} setup={setup} ctx={ctx} hostRef={hostRef} onRendered={onRendered} onError={onError} />;
  const timeline = story.timeline?.(storyConfig(config), null);
  if (!timeline) return trial;
  const spec = clockSpecOf(timeline);
  return <HeldClock spec={spec} at={spec.origin ?? 0}>{trial}</HeldClock>;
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
}

/** Stops the story a timed-out test left mounted. */
let leftover: (() => unknown) | null = null;

/**
 * Renders one story in the test page the way the workshop does — its defaults and initial state, under `globals` —
 * then plays it.
 * Throws on a render the story's boundary caught, or a play function that fails.
 */
export async function runStory(
  mod: Record<string, unknown>,
  exportName: string,
  file: string,
  /** The file's index entry title. */
  title: string,
  { setup = {}, globals = {}, check, metaId }: RunStoryOptions = {},
): Promise<void> {
  leftover?.();
  let story: LoadedStory | undefined;
  try {
    story = loadStories(mod, title, setup.parameters, metaId).find((s) => s.exportName === exportName);
  } catch (error) {
    throw phased('load', error);
  }
  if (!story) throw new Error(`load fault: ${file} has no story export "${exportName}"`);

  const container = document.createElement('div');
  // The workshop gives a story's viewport to its stage, a box of that size, not to the window.
  if (story.viewport) container.style.width = `${story.viewport.width}px`;
  // Without one the stage still fills the workshop's preview: an auto height lays a filling story out 0 tall.
  container.style.height = story.viewport ? `${story.viewport.height}px` : '100vh';
  document.body.append(container);
  let root: ReturnType<typeof createKitRoot> | undefined;
  let stopped = false;
  let markRendered: () => void = () => {};
  const rendered = new Promise<void>((resolve) => {
    markRendered = resolve;
  });
  /** Returns what unmounting threw, having released everything else regardless. */
  const cleanup = (): { error: unknown } | null => {
    if (leftover === cleanup) leftover = null;
    stopped = true;
    markRendered();
    let thrown: { error: unknown } | null = null;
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
  leftover = cleanup;

  const hostRef: RefObject<HTMLElement | null> = { current: null };
  let config: unknown;
  let renderError: { error: unknown } | null = null;
  const fail = (error: unknown) => {
    renderError ??= { error };
    // An error the boundary could not catch leaves nothing to announce `rendered`; the check below throws instead.
    markRendered();
  };
  const checkRender = () => {
    if (renderError) throw phased('render', renderError.error);
  };

  let failure: { error: unknown } | null = null;
  try {
    try {
      await setup.prepare?.(story);
      // The next run stopped this one while it prepared: it has timed out, and its container is gone.
      if (stopped) return;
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
    } catch (error) {
      throw phased('mount', error);
    }
    await rendered;
    if (stopped) return;
    await settle();
    if (stopped) return;
    checkRender();
    const host = hostRef.current;
    if (!host) throw new Error('render fault: the story host never mounted');
    if (story.play) {
      try {
        await story.play({ canvasElement: host, config, globals });
      } catch (error) {
        throw phased('play', error);
      }
      await settle();
      checkRender();
    }
    if (check) {
      try {
        await check(host);
      } catch (error) {
        throw phased('check', error);
      }
      checkRender();
    }
  } catch (error) {
    failure = { error };
  }
  const cleanupError = cleanup();
  if (failure) throw failure.error;
  if (cleanupError) throw phased('cleanup', cleanupError.error);
}
