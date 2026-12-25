import { type RenderContext, TrialIdContext, useTrialClockHandle } from '@weasel-js/labkit';
import { useLatest } from '@weasel-js/core';
import { type RefObject, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StoryRoleContext } from '../csf/argsContext';
import type { FrameSetup } from '../frame/FrameController';
import type { StoryGlobals } from '../protocol/messages';
import { openingState } from '../story/openingState';
import type { LoadedStory } from '../story/types';
import { ClockContext } from '../timeline/context';
import { frameDecorators } from '../frame/frameDecorators';
import { useTrialGlobals } from './StoryGlobalsContext';
import { GLOBALS_KEY, storyConfig, writeStoryConfig } from './globals';
import { LiveCopies, StoryCopy } from './loupe/LiveCopies';
import { useRouteHold } from './routeSync';
import { StoryBody } from './StoryBody';
import { TrialHost } from './TrialHost';

/** Props for `StoryTrial`. */
export interface StoryTrialProps {
  story: LoadedStory;
  setup: FrameSetup;
  /** The trial's config and state; the story reads and writes them through its `StoryContext`. */
  ctx: Pick<RenderContext<unknown, unknown>, 'config' | 'state' | 'setConfig' | 'setState'>;
  hostRef?: RefObject<HTMLElement | null>;
  onRendered?: () => void;
  /** A render throw, after the boundary has shown it. */
  onError?: (error: unknown) => void;
}


/** A story rendered in the workshop document, inside a `TrialHost`, from the trial's own config and state. */
export function StoryTrial({ story, setup, ctx, hostRef, onRendered, onError }: StoryTrialProps) {
  const latestRef = useLatest(ctx);
  // Kept across a write to a key forge owns, so moving the playhead or a pin does not re-render the story.
  const [heldConfig, setHeldConfig] = useState(() => storyConfig(ctx.config));
  const config = storyConfig(ctx.config, heldConfig);
  if (config !== heldConfig) setHeldConfig(config);

  // Seeded from the config committed when it runs, not the first render's: a deep link's knobs may still be on their
  // way in, and the trial the route owns waits for them.
  const [seed] = useState(() => (ctx.state === null && story.initialState ? () => openingState(story, storyConfig(latestRef.current.config)) : null));
  const [initialization, setInitialization] = useState<
    { kind: 'pending' } | { kind: 'ready' } | { kind: 'fault'; error: unknown }
  >({ kind: seed ? 'pending' : 'ready' });
  const started = useRef(false);
  const routeHold = useRouteHold(useContext(TrialIdContext));
  useEffect(() => {
    if (!seed || started.current || routeHold) return;
    started.current = true;
    let result: { kind: 'ready' } | { kind: 'fault'; error: unknown } = { kind: 'ready' };
    let state: unknown;
    try {
      state = seed();
    } catch (error) {
      result = { kind: 'fault', error };
    }
    if (result.kind === 'ready') latestRef.current.setState(state);
    setInitialization(result);
  }, [seed, latestRef, routeHold]);

  // Stable, as the frame's were: a story may list them as effect dependencies.
  // The pins belong to the trial; a story cannot see them, so it cannot set them either.
  const setConfig = useCallback((path: string, value: unknown) => {
    const { config: trialConfig, setConfig: write } = latestRef.current;
    writeStoryConfig(trialConfig, write, path, value);
  }, [latestRef]);
  const setState = useCallback((next: unknown) => latestRef.current.setState(next), [latestRef]);

  // The story's clock is the one labkit made for its trial from the timeline the instrument declares.
  const trialId = useContext(TrialIdContext);
  const role = useMemo(() => ({ trialId }), [trialId]);
  // What the story renders under, its own declaration over the lab's and the pins: its answers are handed the same.
  const globals = useTrialGlobals((ctx.config as Record<string, unknown> | undefined)?.[GLOBALS_KEY], story.globals);
  const { answers } = story;
  useEffect(() => answers?.setGlobals?.(trialId, globals), [answers, trialId, globals]);
  useEffect(() => () => answers?.setGlobals?.(trialId, undefined), [answers, trialId]);
  const ownHost = useRef<HTMLElement | null>(null);
  const host = hostRef ?? ownHost;
  const spec = story.timeline?.(config, trialId) ?? null;
  const trialClock = useTrialClockHandle();
  const clock = spec ? trialClock : null;

  const decorators = frameDecorators(setup);
  const latestError = useLatest(onError);
  const reportError = useCallback((error: unknown) => latestError.current?.(error), [latestError]);
  // What the trial and its lens copies render alike; only the trial's own render reports a throw to `onError`.
  const body = {
    story,
    config,
    setConfig,
    state: ctx.state,
    setState,
    decorators,
  };
  const render = (globals: StoryGlobals) => initialization.kind === 'pending' ? null : (
    <StoryRoleContext.Provider value={role}>
      <ClockContext.Provider value={clock}>
        <StoryBody {...body} onError={reportError} globals={globals} initializationFault={initialization.kind === 'fault' ? initialization : undefined} />
      </ClockContext.Provider>
    </StoryRoleContext.Provider>
  );

  return (
    <>
      <TrialHost
        layout={story.layout}
        setup={setup}
        config={ctx.config}
        hostRef={host}
        {...(story.globals ? { storyGlobals: story.globals } : {})}
        {...(onRendered ? { onRendered } : {})}
      >
        {render}
      </TrialHost>
      {initialization.kind === 'ready' && <LiveCopies trialId={trialId} layout={story.layout} setup={setup} trialConfig={ctx.config} {...(story.globals ? { storyGlobals: story.globals } : {})}>
        {(globals, args) => <StoryCopy body={body} clock={clock} globals={globals} args={args} />}
      </LiveCopies>}
    </>
  );
}
