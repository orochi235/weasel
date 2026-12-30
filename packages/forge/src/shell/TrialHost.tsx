import { useLatest } from '@weasel-js/core';
import { LabBoundary, TrialIdContext } from '@weasel-js/labkit';
import { OverlayPortalProvider } from '@weasel-js/ui/portal-host';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { auditElement } from '../frame/a11y';
import { createA11yHighlighter } from '../frame/a11yHighlight';
import { afterPaint } from '../frame/afterPaint';
import { type CssVarsWatch, watchCssVars } from '../frame/cssVarsWatch';
import { THEME_TOKENS } from '../frame/themeTokens';
import type { FrameSetup } from '../frame/FrameController';
import { useNearViewport } from '@weasel-js/react';
import { IN_VIEW_MARGIN } from './inViewMargin';
import type { A11yOutcome, StoryGlobals, StoryLayout, ToFrame } from '../protocol/messages';
import { useCssOverrides } from './cssVars/useCssOverrides';
import { createHighlightHold } from './highlightHold';
import { useHostReveal } from './hostReveal';
import { GLOBALS_KEY } from './globals';
import { useHostConditions } from './hostConditions';
import { useTrialGlobals } from './StoryGlobalsContext';
import { StoryScroller } from './StoryScroller';
import { useStoryHost } from './storyHosts';
import { useStoryShow } from './storyShow';
import { TrialFramesContext } from './trialFrames';

/** Props for `TrialHost`. */
export interface TrialHostProps {
  layout: StoryLayout;
  setup: FrameSetup;
  /** The trial's config, read for its `$globals` pins. */
  config: unknown;
  /** Rendered once the host element exists, with the globals in force on it. */
  children: (globals: StoryGlobals) => ReactNode;
  /** Receives the host element, for a caller with no trial to reach it through. */
  hostRef?: RefObject<HTMLElement | null>;
  /** Called once the children's first commit has painted. */
  onRendered?: () => void;
  /** Whether the story has finished opening and its first paint can be announced. */
  ready?: boolean;
  /**
   * Makes this host a second copy of the trial's story: it takes `id` as its host id and `globals` in place of the
   * computed ones, carries `data-fg-copy`, and stays out of the frame registry, the a11y highlighter and `onRendered`.
   */
  copy?: { id: string; globals: StoryGlobals };
  /** Globals the story sets for itself, over the toolbar's, its pins, and a copy's, as a frame applies them. */
  storyGlobals?: StoryGlobals;
}

/**
 * The workshop is itself a lab; below the boundary a story sees no lab, trial or theme above it, as in a document of
 * its own. Overlays portal to the host, outside the scroller, so they stay put as it scrolls, and a modal takes the
 * host for its viewport.
 */
function StoryContent({ host, children }: { host: HTMLElement; children: ReactNode }) {
  return (
    <LabBoundary>
      <OverlayPortalProvider container={host} contained>{children}</OverlayPortalProvider>
    </LabBoundary>
  );
}

/**
 * Asks `vars` to scan, once per task however many times it is called. The host's globals sheet sits in the document's
 * head, outside what the vars watch observes, so each write of it asks; a globals change removes one sheet and writes
 * the next.
 */
function useScanSoon(vars: RefObject<CssVarsWatch | null>): () => void {
  const queued = useRef(false);
  return useCallback(() => {
    if (queued.current) return;
    queued.current = true;
    queueMicrotask(() => {
      queued.current = false;
      vars.current?.scan();
    });
  }, [vars]);
}

function auditStory(host: HTMLElement, fault: string | null): Promise<A11yOutcome> | A11yOutcome {
  return fault === null ? auditElement(host, { page: false }) : { ok: false, message: fault };
}

/**
 * One story's box in the workshop document: what a frame document was, as an element. It applies the globals to
 * itself, keeps its CSS variable overrides on itself, contains fixed-position descendants and portals, reports its
 * vars and audits to the trial's frame registry, and unmounts its content while out of view unless something holds it shown.
 */
export function TrialHost(props: TrialHostProps) {
  return <TrialHostContent {...props} />;
}

export function TrialHostContent({
  layout, setup, config, children, hostRef, onRendered, ready = true, copy, storyGlobals, storyFault,
}: TrialHostProps & { storyFault?: RefObject<string | null> }) {
  const trialId = useContext(TrialIdContext);
  const frames = useContext(TrialFramesContext);
  const globals = useTrialGlobals((config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], storyGlobals, copy?.globals);
  const persisted = useCssOverrides();
  const reactId = useId();
  const hostId = copy?.id ?? trialId ?? reactId;
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const inView = useNearViewport(elementRef, IN_VIEW_MARGIN);
  const { live, show } = useStoryShow(host, inView);
  const [pending, setPending] = useState(true);
  const latest = useLatest({ onRendered: copy ? undefined : onRendered, live });

  const whenRevealed = useHostReveal(host, pending);

  const varsRef = useRef<CssVarsWatch | null>(null);
  const onOverridden = useCallback((names: readonly string[]) => varsRef.current?.revise(names), []);
  const scanSoon = useScanSoon(varsRef);
  const overridesRef = useHostConditions(host, { hostId, globals, overrides: persisted, setup, onOverridden, onStyled: scanSoon });

  // The registry connection: the host's vars and audits, reported to the trial. A copy has none.
  useLayoutEffect(() => {
    const overrides = overridesRef.current;
    if (!host || !overrides || copy) return;
    const doc = host.ownerDocument;
    const vars = watchCssVars(doc, overrides, (report) => trialId && frames?.report(trialId, report), {
      under: host,
      root: host,
      tokens: THEME_TOKENS,
    });
    varsRef.current = vars;

    const highlighter = createA11yHighlighter(doc, host);
    let connected = true;
    const highlights = createHighlightHold(highlighter, show, () => latest.current.live);
    const send = (msg: ToFrame) => {
      if (msg.type === 'a11y.highlight') highlights.request(msg.targets);
    };
    // Held shown for its length, so an audit judges the story whether or not the host is in view. It runs once the
    // host is revealed, not merely painted: axe must see neither an inert host nor one still faded out.
    const audit = async () => {
      const release = await show();
      try {
        const stillThere = await whenRevealed();
        const outcome: A11yOutcome =
          stillThere && host.isConnected
            ? await auditStory(host, storyFault?.current ?? null)
            : { ok: false, message: 'The story went away' };
        // Only while this connection is the trial's: an audit outlasting a story swap must not land on the next story.
        if (trialId && connected) frames?.reportA11y(trialId, outcome);
        return outcome;
      } finally {
        release();
      }
    };
    const disconnect = frames && trialId ? frames.connect(trialId, { send, audit }) : () => {};
    scanSoon();

    return () => {
      connected = false;
      highlights.dispose();
      disconnect();
      highlighter.dispose();
      vars.dispose();
      varsRef.current = null;
    };
    // `cssVarsScope` replaces the overrides `useHostConditions` holds, so the connection follows it to the new rule.
  }, [host, hostId, trialId, frames, copy, overridesRef, show, setup.cssVarsScope, whenRevealed, latest, storyFault, scanSoon]);

  useStoryHost(trialId, copy ? null : host, show);
  // The host is hidden until its first commit has painted with its fonts, so a new trial never shows a jump.
  const announced = useRef(false);
  useEffect(() => {
    if (!host || !live || !ready || announced.current) return;
    return afterPaint(host, () => {
      announced.current = true;
      setPending(false);
      latest.current.onRendered?.();
    });
  }, [host, live, ready, latest]);

  return (
    <div
      ref={(el) => {
        elementRef.current = el;
        if (hostRef) hostRef.current = el;
        setHost(el);
      }}
      className="fg-story"
      data-fg-host={hostId}
      data-fg-copy={copy ? '' : undefined}
      data-fg-layout={layout}
      data-pending={pending || undefined}
    >
      <StoryScroller>{host && live ? <StoryContent host={host}>{children(globals)}</StoryContent> : null}</StoryScroller>
    </div>
  );
}
