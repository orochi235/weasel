import type { ConfigActionContext } from '@weasel-js/labkit/config';
import { withStoryGlobals } from '../shell/globals';
import { ConfigWritesContext, createConfigWrites } from '../csf/configWrites';
import { flushSync } from 'react-dom';
import type { createKitRoot } from '../kitIcons';
import { type FromFrame, type StoryGlobals, configKey, type ToFrame } from '../protocol/messages';
import { answerSchema, configPathFromProtocol, schemaActionAt } from '../protocol/schema';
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

/** The trial's inputs to one story, each message applied and committed synchronously in one render. */
export interface StorySession {
  init(msg: Extract<ToFrame, { type: 'init' }>): void;
  update(msg: Extract<ToFrame, { type: 'inputs' }>): void;
  /** Says how many of the story's config writes the config the session holds includes. */
  takeWrites(taken: number): void;
  /** Runs the story's action leaf at `path` against the config the session holds, once an input has rendered the story. */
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

/** Sends the answers of `story`'s schema: `follow` for a config not answered yet, `answer` for any. */
function createAnswers(story: LoadedStory, send: StorySessionOptions['send']) {
  let answeredKey: string | null = null;
  // The key is marked answered only once the answers exist: a predicate that throws leaves the next input to ask again.
  const answer = (config: unknown) => {
    const key = configKey(config);
    const answers = answerSchema(story.config, config);
    answeredKey = key;
    send({ type: 'answers', answers: { configKey: key, ...answers } });
  };
  const follow = (config: unknown) => {
    if (configKey(config) !== answeredKey) answer(config);
  };
  return { answer, follow };
}

/** Runs the action leaf at a protocol path, reporting its throw or rejection as a fault that leaves the story showing. */
function runStoryAction(
  story: LoadedStory, path: string, context: Omit<ConfigActionContext, 'path'>, send: StorySessionOptions['send'],
): void {
  const run = schemaActionAt(story.config, path);
  if (!run) return;
  const report = (error: unknown) => send({ ...fault('render', error), action: path });
  try {
    void Promise.resolve(run({ ...context, path: configPathFromProtocol(path) })).catch(report);
  } catch (error) {
    report(error);
  }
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
  /** Whether the state the trial last sent was none, as it is until a story first opens and after a reset. */
  let unseeded = false;
  let cancelAnnounce: (() => void) | undefined;
  let config: unknown;
  let state: unknown = null;
  const globals = followGlobals(story, applyGlobals);
  let resetKey = 0;
  let seq = 0;
  let threw = false;
  /** Whether some input has committed the story without a throw. */
  let shown = false;

  const answers = createAnswers(story, send);
  const writes = createConfigWrites();
  const setConfig = writes.counted((path, value) => send({ type: 'setConfig', path, value }));
  const setState = (next: unknown) => {
    state = typeof next === 'function' ? (next as (prev: unknown) => unknown)(state) : next;
    unseeded = false;
    send({ type: 'setState', state, seq });
    render();
  };

  const render = () => {
    const ctx: StoryContext = { config, setConfig, state, setState, globals: globals.current(), title: story.title, name: story.name };
    const at = seq;
    root.render(
      <ConfigWritesContext.Provider value={writes}>
        <StoryHost
          story={story}
          ctx={ctx}
          decorators={decorators}
          resetKey={resetKey}
          onError={(error) => {
            threw = true;
            send(fault('render', error, at));
          }}
        />
      </ConfigWritesContext.Provider>,
    );
    answers.follow(config);
  };

  const take = (msg: Extract<ToFrame, { type: 'init' | 'inputs' }>) => {
    if (Object.hasOwn(msg, 'config')) config = msg.config;
    if (Object.hasOwn(msg, 'state')) {
      state = msg.state;
      unseeded = state === null;
    }
    if (msg.globals) globals.receive(msg.globals);
  };

  /** Opens the story on what the trial sent, making the opening state of a trial that has none. */
  const open = () => {
    const seeds = unseeded && story.initialState !== null;
    const opening = seeds ? openingState(story, config) : state;
    globals.apply();
    initialized = true;
    if (!seeds) return;
    unseeded = false;
    state = opening;
    send({ type: 'setState', state, seq, seed: true });
  };

  // Input from the trial commits synchronously, so `rendered` and the vars report describe the story it produced. A
  // throw while applying it faults like a render would; otherwise the trial would wait on a frame that never answers.
  const input = (apply: () => void) => {
    seq += 1;
    threw = false;
    try {
      apply();
      if (!receivedInit) return;
      open();
      resetKey += 1;
      flushSync(render);
    } catch (error) {
      send(fault('render', error, seq));
      return;
    }
    if (!threw) shown = true;
    // The shell reveals the frame on `rendered`, so it waits for the fonts: one swapping in later reads as a glide.
    cancelAnnounce ??= afterPaint(document.documentElement, () => send({ type: 'rendered' }));
    onCommit();
  };

  const offStale = story.answers?.subscribe(null, () => {
    if (initialized) answers.answer(config);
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
        take(msg);
      }),
    update: (msg) => input(() => take(msg)),
    takeWrites: writes.take,
    runAction: (path) => {
      if (shown) runStoryAction(story, path, { config: config as Record<string, unknown>, setConfig }, send);
    },
  };
}
