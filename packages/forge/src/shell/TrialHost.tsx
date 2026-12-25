import { withStoryGlobals } from './globals';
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
  useMemo,
  useRef,
  useState,
} from 'react';
import { auditElement } from '../frame/a11y';
import { createA11yHighlighter } from '../frame/a11yHighlight';
import { afterPaint } from '../frame/afterPaint';
import { type CssVarsWatch, watchCssVars } from '../frame/cssVarsWatch';
import type { FrameSetup } from '../frame/FrameController';
import { useNearViewport } from '@weasel-js/react';
import { IN_VIEW_MARGIN } from './inViewMargin';
import type { A11yOutcome, StoryGlobals, StoryLayout, ToFrame } from '../protocol/messages';
import { useCssOverrides } from './cssVars/overrides';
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
 * Ends the host's own opacity transition at once, so what runs next (an audit) sees the story at full opacity. Waiting
 * it out would hang in a hidden document, where no frames run; an environment without `getAnimations` has none.
 */
function finishReveal(host: HTMLElement): void {
  for (const animation of host.getAnimations?.() ?? []) {
    if ('transitionProperty' in animation && animation.transitionProperty === 'opacity') animation.finish();
  }
}

/**
 * One story's box in the workshop document: what a frame document was, as an element. It applies the globals to
 * itself, keeps its CSS variable overrides on itself, contains fixed-position descendants and portals, reports its
 * vars and audits to the trial's frame registry, and unmounts its content while out of view unless something holds it shown.
 */
export function TrialHost({ layout, setup, config, children, hostRef, onRendered, copy, storyGlobals }: TrialHostProps) {
  const trialId = useContext(TrialIdContext);
  const frames = useContext(TrialFramesContext);
  const computed = useTrialGlobals((config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY]);
  const base = copy?.globals ?? computed;
  const globals = useMemo(
    () => withStoryGlobals(base, storyGlobals),
    [base, storyGlobals],
  );
  const [persisted] = useCssOverrides();
  const reactId = useId();
  const hostId = copy?.id ?? trialId ?? reactId;
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const inView = useNearViewport(elementRef, IN_VIEW_MARGIN);
  const { live, show } = useStoryShow(host, inView);
  const [pending, setPending] = useState(true);
  const latest = useLatest({ onRendered: copy ? undefined : onRendered, live });

  // Whether the reveal (`pending` false) has reached the DOM, and who waits for it.
  const revealed = useRef(false);
  const revealWaiters = useRef<((revealed: boolean) => void)[]>([]);
  const unmounted = useRef(false);
  const whenRevealed = useCallback((): Promise<boolean> => {
    if (unmounted.current) return Promise.resolve(false);
    if (revealed.current) {
      if (elementRef.current) finishReveal(elementRef.current);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => revealWaiters.current.push(resolve));
  }, []);

  const varsRef = useRef<CssVarsWatch | null>(null);
  const onOverridden = useCallback((names: readonly string[]) => varsRef.current?.revise(names), []);
  // The host's globals sheet sits in the document's head, outside what the vars watch observes: each write asks for a
  // scan, once per task however many writes (a globals change removes one sheet and writes the next).
  const scanQueued = useRef(false);
  const onStyled = useCallback(() => {
    if (scanQueued.current) return;
    scanQueued.current = true;
    queueMicrotask(() => {
      scanQueued.current = false;
      varsRef.current?.scan();
    });
  }, []);
  const overridesRef = useHostConditions(host, { hostId, globals, overrides: persisted, setup, onOverridden, onStyled });

  // The registry connection: the host's vars and audits, reported to the trial. A copy has none.
  useLayoutEffect(() => {
    const overrides = overridesRef.current;
    if (!host || !overrides || copy) return;
    const doc = host.ownerDocument;
    const vars = watchCssVars(doc, overrides, (report) => trialId && frames?.report(trialId, report), {
      under: host,
      root: host,
    });
    varsRef.current = vars;

    const highlighter = createA11yHighlighter(doc, host);
    // A highlight holds the story shown while it names anything, so a finding focused while the host is out of view
    // still has its element to outline. The latest request wins: one superseded while its hold is pending releases
    // that hold, and the hold it replaces is released only once the new one is taken.
    let connected = true;
    let asked = 0;
    let holding: (() => void) | null = null;
    const letGo = () => {
      holding?.();
      holding = null;
    };
    const send = (msg: ToFrame) => {
      if (msg.type !== 'a11y.highlight') return;
      const request = ++asked;
      const { targets } = msg;
      if (targets.length === 0) {
        highlighter.show([]);
        // After this task's sends: moving between findings clears and then asks again in one go, and the new hold
        // must be taken before this one goes, or the story unmounts in between.
        const cleared = holding;
        holding = null;
        if (cleared) queueMicrotask(cleared);
        return;
      }
      if (latest.current.live) highlighter.show(targets);
      void show().then((release) => {
        if (request !== asked || !connected) {
          release();
          return;
        }
        const previous = holding;
        holding = release;
        previous?.();
        highlighter.show(targets);
      });
    };
    // Held shown for its length, so an audit judges the story whether or not the host is in view. It runs once the
    // host is revealed, not merely painted: axe must see neither an inert host nor one still faded out.
    const audit = async () => {
      const release = await show();
      try {
        const stillThere = await whenRevealed();
        const outcome: A11yOutcome =
          stillThere && host.isConnected
            ? await auditElement(host, { page: false })
            : { ok: false, message: 'The story went away' };
        // Only while this connection is the trial's: an audit outlasting a story swap must not land on the next story.
        if (trialId && connected) frames?.reportA11y(trialId, outcome);
        return outcome;
      } finally {
        release();
      }
    };
    const disconnect = frames && trialId ? frames.connect(trialId, { send, audit }) : () => {};

    return () => {
      connected = false;
      asked++;
      letGo();
      disconnect();
      highlighter.dispose();
      vars.dispose();
      varsRef.current = null;
    };
    // `cssVarsScope` replaces the overrides `useHostConditions` holds, so the connection follows it to the new rule.
  }, [host, hostId, trialId, frames, copy, overridesRef, show, setup.cssVarsScope, whenRevealed, latest]);

  // Unseen while pending, so out of the tab order too: focus must not land on controls nobody can see. This is the
  // one writer of `inert`; an audit waits for the reveal rather than lifting it.
  useLayoutEffect(() => {
    host?.toggleAttribute('inert', pending);
    revealed.current = !pending;
    if (!pending && host && revealWaiters.current.length > 0) {
      finishReveal(host);
      for (const resolve of revealWaiters.current.splice(0)) resolve(true);
    }
  }, [host, pending]);
  // A caller waiting on the reveal when the host goes finds it gone rather than hanging.
  useEffect(() => {
    unmounted.current = false;
    const waiting = revealWaiters.current;
    return () => {
      unmounted.current = true;
      for (const resolve of waiting.splice(0)) resolve(false);
    };
  }, []);

  useStoryHost(trialId, copy ? null : host, show);
  // The host is hidden until its first commit has painted with its fonts, so a new trial never shows a jump.
  const announced = useRef(false);
  useEffect(() => {
    if (!host || !live || announced.current) return;
    return afterPaint(host, () => {
      announced.current = true;
      setPending(false);
      latest.current.onRendered?.();
    });
  }, [host, live, latest]);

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
