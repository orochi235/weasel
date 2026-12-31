import { withStoryGlobals } from '../../shell/globals';
import './capture.css';
import { useLatest, useVisibleRaf } from '@weasel-js/react';
import { interstellarTheme, LabRoot } from '@weasel-js/labkit';
import { declaredAxisChoice } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';
import { OverlayPortalProvider } from '@weasel-js/ui/portal-host';
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHostConditions } from '../../shell/hostConditions';
import { type LookConfig, useLabLook } from '../../shell/labLook';
import type { StoryGlobals } from '../../protocol/messages';
import { standAt } from '../../standAt';
import type { Loaded } from '../../story/indexBundle';
import { openingState } from '../../story/openingState';
import type { ComponentGraph, LoadedStory, StoryContext } from '../../story/types';
import { holdAt } from '@weasel-js/clock';
import { ClockContext } from '../../timeline/context';
import { useOwnClock } from '../../timeline/StoryClock';
import type { CapturePayload } from '../../vite/capture/payload';
import type { FrameSetup } from '../FrameController';
import { frameDecorators } from '../frameDecorators';
import { indexEnvOf } from '../index/indexEnv';
import { IndexPage } from '../index/IndexPage';
import { StoryHost } from '../StoryHost';

/** Props for `CaptureView`. */
export interface CaptureViewProps {
  /** What the payload's id names: one story, or a component's index page. */
  subject: Loaded;
  /** The component graph an index page lists dependencies and history from. */
  graph?: ComponentGraph | null | undefined;
  payload: CapturePayload;
  setup: FrameSetup;
  /** The parts of the shell config the workshop's lab takes its look from. */
  look?: LookConfig | undefined;
  /** Called once the story has painted with its fonts, so a screenshot taken then shows it settled. */
  onRendered: () => void;
}

const HOST_ID = 'capture';
const NO_WRITE = () => {};

/** Sizes the box through custom properties, which capture.css reads. */
const boxStyle = ({ width, height }: CapturePayload['box']): CSSProperties =>
  ({ ['--fg-capture-w' as string]: `${width}px`, ['--fg-capture-h' as string]: `${height}px` }) as CSSProperties;

/**
 * Scrolls the story's scroller to where the screen's stood; a story still growing is scrolled again before the shot.
 * An isolated story scrolls its frame's document on screen, which a separate scroller stands in for here.
 */
function scrollTo(host: HTMLElement | null, scroll: CapturePayload['scroll']) {
  const scroller = host?.querySelector<HTMLElement>(':scope > :is(.fg-story__scroll, .fg-capture__scroll)');
  if (scroller) standAt(scroller, scroll);
}

/** One story at the payload's playhead, config and state, writing nowhere. */
function CapturedStory({ story, payload, globals, setup }: { story: LoadedStory; payload: CapturePayload; globals: StoryGlobals; setup: FrameSetup }) {
  const spec = useMemo(() => story.timeline?.(payload.config) ?? null, [story, payload.config]);
  const clock = useOwnClock(spec);
  // Held rather than sought, so a span the story sets once it runs can still reach the payload's time.
  const at = payload.playhead;
  useLayoutEffect(() => (clock ? holdAt(clock, at).release : undefined), [clock, at]);

  const state = useMemo(
    () => (payload.state === null ? openingState(story, payload.config) : payload.state),
    [payload.state, payload.config, story],
  );
  const ctx: StoryContext = {
    config: payload.config,
    setConfig: NO_WRITE,
    state,
    setState: NO_WRITE,
    globals,
    title: story.title,
    name: story.name,
  };
  return (
    <ClockContext.Provider value={clock}>
      <StoryHost story={story} ctx={ctx} decorators={frameDecorators(setup)} resetKey={0} onError={NO_WRITE} />
    </ClockContext.Provider>
  );
}

/**
 * One story, or a component's index page, rendered from a capture payload, still: a story's clock stands at the
 * payload's playhead and nothing plays it, and nothing it writes to its config or state goes anywhere. A story that would be in the workshop document
 * sits under a lab root themed as the lab is, as it does there; an isolated one sits in the frame document's own
 * wrapper.
 */
export function CaptureView({ subject, graph = null, payload, setup, look, onRendered }: CaptureViewProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const storyGlobals = subject.kind === 'story' ? subject.story.globals : undefined;
  // A story's own globals win over the payload's on its host, as a workshop trial's and an isolated frame's do.
  const globals = useMemo(
    () => withStoryGlobals(payload.globals, storyGlobals),
    [payload.globals, storyGlobals],
  );
  useHostConditions(host, { hostId: HOST_ID, globals, overrides: payload.overrides, setup, isolate: payload.isolate });

  const latest = useLatest({ onRendered, host, scroll: payload.scroll });
  useLayoutEffect(() => scrollTo(host, payload.scroll), [host, payload.scroll]);
  const ticks = useRef(0);
  // A capture page is never looked at, and a headless page can count as hidden.
  const raf = useVisibleRaf(
    (_now, loop) => {
      ticks.current += 1;
      if (ticks.current <= 2) scrollTo(latest.current.host, latest.current.scroll);
      // Scroll handlers and the paint they trigger run after the last write.
      if (ticks.current < 4) loop.request();
      else latest.current.onRendered();
    },
    { dangerouslyRunWhenHidden: true },
  );
  useEffect(() => {
    if (!host) return;
    ticks.current = 0;
    let canceled = false;
    const start = () => {
      if (!canceled) raf.request();
    };
    const { fonts } = host.ownerDocument;
    if (fonts) void fonts.ready.then(start, start);
    else start();
    return () => {
      canceled = true;
      raf.cancel();
    };
  }, [host, raf]);

  const content: ReactNode = !host ? null : subject.kind === 'story' ? (
    <CapturedStory story={subject.story} payload={payload} globals={globals} setup={setup} />
  ) : (
    <IndexPage
      env={indexEnvOf(subject.bundle, { graph, globals: payload.globals, decorators: frameDecorators(setup), open: NO_WRITE })}
      render={subject.bundle.render}
    />
  );

  const box = (
    <div
      ref={setHost}
      className="fg-story"
      data-fg-host={HOST_ID}
      data-fg-capture=""
      data-fg-layout={payload.layout}
      style={boxStyle(payload.box)}
    >
      {payload.isolate ? (
        <div className="fg-capture__scroll">
          <div className={`fg-frame fg-frame--${payload.layout}`}>{content}</div>
        </div>
      ) : (
        <div className="fg-story__scroll">
          {host ? (
            <OverlayPortalProvider container={host} contained>
              {content}
            </OverlayPortalProvider>
          ) : null}
        </div>
      )}
    </div>
  );
  if (payload.isolate) return box;
  return <LabLookRoot look={look} lab={payload.lab}>{box}</LabLookRoot>;
}

/** A lab root themed as the workshop's is. */
function LabLookRoot({ look, lab, children }: { look: LookConfig | undefined; lab: CapturePayload['lab']; children: ReactNode }) {
  const { theme = interstellarTheme, density } = useLabLook(look, lab.globals);
  return (
    <ThemeProvider theme={theme} selection={declaredAxisChoice(theme, { mode: lab.mode, density })}>
      <LabRoot>{children}</LabRoot>
    </ThemeProvider>
  );
}
