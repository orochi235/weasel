import { withStoryGlobals } from '../shell/globals';
import { flushSync } from 'react-dom';
import type { createKitRoot } from '../kitIcons';
import { type FromFrame, type StoryGlobals, configKey, type ToFrame } from '../protocol/messages';
import { answerSchema, schemaActionAt } from '../protocol/schema';
import { openingState } from '../story/openingState';
import type { Decorator, LoadedStory, StoryContext } from '../story/types';
import { afterPaint } from './afterPaint';
import { fault } from './fault';
import { StoryHost } from './StoryHost';

/** What a story session renders with: the story, where it renders, and how it reaches the shell. */
export interface StorySessionOptions {
  story: LoadedStory;
  root: ReturnType<typeof createKitRoot>;
  decorators: readonly Decorator[];
  send: (msg: FromFrame) => void;
  /** Applies the globals the trial sent to the document. */
  applyGlobals: (globals: StoryGlobals) => void;
  /** Called after each input has committed its render. */
  onCommit: () => void;
}

/** The trial's inputs to one story, each applied and committed synchronously. */
export interface StorySession {
  init(msg: Extract<ToFrame, { type: 'init' }>): void;
  setConfig(config: unknown): void;
  setState(state: unknown): void;
  setGlobals(globals: StoryGlobals): void;
  /** Runs the story's action leaf at `path` against the config the session holds. */
  runAction(path: string): void;
  dispose(): void;
}

/** The globals a story renders under, its own over the trial's. `apply` puts them on the document and the story's answers
 *  unless they are there already, so globals that failed to apply are tried again by the next input. */
function followGlobals(story: LoadedStory, applyGlobals: (globals: StoryGlobals) => void) {
  let globals: StoryGlobals = {};
  let applied = false;
  return {
    current: () => globals,
    receive(next: StoryGlobals) {
      globals = withStoryGlobals(next, story.globals);
      applied = false;
    },
    apply() {
      if (applied) return;
      applyGlobals(globals);
      story.answers?.setGlobals?.(null, globals);
      applied = true;
    },
  };
}

/** Holds one story's config, state and globals, and renders it each time the trial changes one. */
export function createStorySession({
  story,
  root,
  decorators,
  send,
  applyGlobals,
  onCommit,
}: StorySessionOptions): StorySession {
  let receivedInit = false;
  let initialized = false;
  let cancelAnnounce: (() => void) | undefined;
  let config: unknown;
  let state: unknown = null;
  const globals = followGlobals(story, applyGlobals);
  let answeredKey: string | null = null;
  let resetKey = 0;
  let seq = 0;

  const setConfig = (path: string, value: unknown) => send({ type: 'setConfig', path, value });
  const setState = (next: unknown) => {
    state = typeof next === 'function' ? (next as (prev: unknown) => unknown)(state) : next;
    send({ type: 'setState', state });
    render();
  };

  const render = () => {
    const ctx: StoryContext = { config, setConfig, state, setState, globals: globals.current(), title: story.title, name: story.name };
    const at = seq;
    root.render(
      <StoryHost
        story={story}
        ctx={ctx}
        decorators={decorators}
        resetKey={resetKey}
        onError={(error) => send(fault('render', error, at))}
      />,
    );
    if (configKey(config) !== answeredKey) answer();
  };

  // The key is marked answered only once the answers exist: a predicate that throws leaves the next input to ask again.
  const answer = () => {
    const key = configKey(config);
    const answers = answerSchema(story.config, config);
    answeredKey = key;
    send({ type: 'answers', answers: { configKey: key, ...answers } });
  };

  const initialize = () => {
    const needsState = state === null && story.initialState !== null;
    const initialState = needsState ? openingState(story, config) : state;
    globals.apply();
    state = initialState;
    initialized = true;
    if (needsState) send({ type: 'setState', state });
  };

  // Input from the trial commits synchronously, so `rendered` and the vars report describe the story it produced. A
  // throw while applying it faults like a render would; otherwise the trial would wait on a frame that never answers.
  const input = (apply: () => void) => {
    seq += 1;
    try {
      apply();
      if (!receivedInit) return;
      if (!initialized) initialize();
      else globals.apply();
      resetKey += 1;
      flushSync(render);
    } catch (error) {
      send(fault('render', error, seq));
      return;
    }
    // The shell reveals the frame on `rendered`, so it waits for the fonts: one swapping in later reads as a glide.
    cancelAnnounce ??= afterPaint(document.documentElement, () => send({ type: 'rendered' }));
    onCommit();
  };

  const offStale = story.answers?.subscribe(null, () => {
    if (initialized) answer();
  });

  return {
    dispose: () => {
      cancelAnnounce?.();
      offStale?.();
      story.answers?.setGlobals?.(null, undefined);
    },
    init: (msg) =>
      input(() => {
        receivedInit = true;
        initialized = false;
        config = msg.config;
        globals.receive(msg.globals);
        state = msg.state;
      }),
    setConfig: (next) =>
      input(() => {
        config = next;
      }),
    setState: (next) =>
      input(() => {
        state = next;
      }),
    setGlobals: (next) =>
      input(() => globals.receive(next)),
    runAction: (path) => {
      if (!initialized) return;
      const run = schemaActionAt(story.config, path);
      if (!run) return;
      try {
        void Promise.resolve(run({ path, config: config as Record<string, unknown>, setConfig })).catch((error: unknown) =>
          send(fault('render', error)),
        );
      } catch (error) {
        send(fault('render', error));
      }
    },
  };
}
