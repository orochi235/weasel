import { type RenderContext, TrialIdContext, useTrialClockHandle } from '@weasel-js/labkit';
import { useLatest } from '@weasel-js/react';
import { type RefObject, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StoryRoleContext } from '../csf/argsContext';
import { ConfigWritesContext, useConfigWrites } from '../csf/configWrites';
import type { FrameSetup } from '../frame/FrameController';
import type { StoryGlobals } from '../protocol/messages';
import type { LoadedStory } from '../story/types';
import { ClockContext } from '../timeline/context';
import { frameDecorators } from '../frame/frameDecorators';
import { useTrialGlobals } from './StoryGlobalsContext';
import { GLOBALS_KEY, storyConfig, writeStoryConfig } from './globals';
import { LiveCopies, StoryCopy } from './loupe/LiveCopies';
import { storyState } from './openingFault';
import { useRouteHold } from './routeSync';
import { StoryBody } from './StoryBody';
import { TrialHostContent } from './TrialHost';
import { useOpeningState } from './useOpeningState';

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

  // Run against the config committed when it runs, not the first render's: a deep link's knobs may still be on their
  // way in, and the trial the route owns waits for them.
  const hold = useRouteHold(useContext(TrialIdContext));
  const { pending, fault } = useOpeningState({ story, state: ctx.state, config, latest: latestRef, hold });

  // Stable, as the frame's were: a story may list them as effect dependencies.
  // The pins belong to the trial; a story cannot see them, so it cannot set them either.
  const write = useCallback((path: string, value: unknown) => {
    const { config: trialConfig, setConfig: writeTrial } = latestRef.current;
    writeStoryConfig(trialConfig, writeTrial, path, value);
  }, [latestRef]);
  const { setConfig, writes } = useConfigWrites(write);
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
  const storyFault = useRef<string | null>(null);
  const reportFault = useCallback((message: string | null) => { storyFault.current = message; }, []);
  // What the trial and its lens copies render alike; only the trial's own render reports a throw to `onError`.
  const body = {
    story,
    config,
    setConfig,
    state: storyState(ctx.state),
    setState,
    decorators,
  };
  const render = (globals: StoryGlobals) => pending ? null : (
    <StoryRoleContext.Provider value={role}>
      <ClockContext.Provider value={clock}>
        <ConfigWritesContext.Provider value={writes}>
          <StoryBody {...body} onError={reportError} onFaultChange={reportFault} globals={globals} initializationFault={fault} />
        </ConfigWritesContext.Provider>
      </ClockContext.Provider>
    </StoryRoleContext.Provider>
  );

  return (
    <>
      <TrialHostContent
        layout={story.layout}
        setup={setup}
        config={ctx.config}
        hostRef={host}
        ready={!pending}
        storyFault={storyFault}
        {...(story.globals ? { storyGlobals: story.globals } : {})}
        {...(onRendered ? { onRendered } : {})}
      >
        {render}
      </TrialHostContent>
      {!pending && !fault && <LiveCopies trialId={trialId} layout={story.layout} setup={setup} trialConfig={ctx.config} {...(story.globals ? { storyGlobals: story.globals } : {})}>
        {(globals, args) => <StoryCopy body={body} clock={clock} globals={globals} args={args} />}
      </LiveCopies>}
    </>
  );
}
