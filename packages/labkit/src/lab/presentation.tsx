import type { ClockRegistry } from '@weasel-js/clock';
import { ActionDisabledReason } from '@weasel-js/routing';
import { useCommand } from '@weasel-js/routing/react';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
} from 'react';
import { useStore } from 'zustand/react';
import { TrialRootContext } from '../clock/contexts';
import { trialClockDeclarations } from '../clock/trialDeclarations';
import type { LabStore } from '../state/store';
import { useSurfaceOptional } from '../surface/useSurfaceTile';
import { bareOf } from './bare';
import { labBodyOf } from './labBody';
import { TRIAL_ATTR } from './owningTrial';
import { usePageMargin } from './pageShell';
import { type PresentationMessageOptions, usePresentationMessages } from './presentationMessages';
import { type Still, stillOf, useStill } from './still';

/** A lab's presentation mode: one trial, without the lab's chrome or its own. */
export interface Presentation {
  active: boolean;
  /** Present the focused trial. Escape returns to the workspace. Does nothing
   *  while no trial is focused. */
  enter(): void;
  exit(): void;
}

interface PresentationContextValue extends Presentation {
  /** The trial being presented, while one is. */
  trialId: string | null;
  /** Whether there is a workspace to go back to: the lab was asked to present since it mounted. */
  returns: boolean;
  /** A presented trial's play controls, when it shows them. */
  transport: PresentedTransportOptions | null;
  /** Whether a lab held still has been painted; `null` for any other lab. */
  still: 'pending' | 'ready' | null;
  /** Whether the lab's document is framed, so presenting hands it back to its embedder. */
  framed: boolean;
  /** Whether the lab started presenting, as an embed does. Fixed for the lab's life. */
  embed: boolean;
  /** The color a bare embed's URL put behind the lab, while it presents. */
  bg: string | null;
}

/** How a lab starts: presenting or not, held still or not, and on what color. */
export interface PresentationStart {
  presenting: boolean;
  still: Still | null;
  /** A bare embed's `bg`. */
  bg: string | null;
}

/** How `<Lab present still>` and the page's URL say a lab starts. A still is
 *  a presentation, asked for or not, and so is a bare embed (`?bare`). */
export function presentationStart(
  present: boolean | undefined,
  still: boolean | number | undefined,
  search = typeof location === 'undefined' ? '' : location.search,
): PresentationStart {
  const bare = bareOf(search);
  const held = stillOf(still, search) ?? bare?.still ?? null;
  return {
    presenting:
      present === true ||
      held !== null ||
      bare !== null ||
      new URLSearchParams(search).has('present'),
    still: held,
    bg: bare?.bg ?? null,
  };
}

/** The class of a lab's root, which says how it is presenting. */
export function labClassName({ active, still, framed }: PresentationContextValue): string {
  if (!active) return 'lk-lab';
  const present = framed ? 'lk-lab lk-lab--present lk-lab--framed' : 'lk-lab lk-lab--present';
  if (still === null) return present;
  return `${present} lk-lab--still${still === 'ready' ? ' lk-lab--still-ready' : ''}`;
}

const NEVER = () => () => {};

/** Whether the window `labBody` is rendered into, or this script's before it mounts, is in a frame;
 *  `false` while rendering on a server. */
function useFramed(labBody: HTMLElement | null): boolean {
  return useSyncExternalStore(
    NEVER,
    () => {
      const view = labBody?.ownerDocument.defaultView ?? window;
      return view.self !== view.top;
    },
    () => false,
  );
}

/** How a presented trial shows its play controls. */
export interface PresentedTransportOptions {
  /** Below this width, in CSS pixels, the presented box hides them. They stay
   *  mounted, so their keys and replay still run. Default 480. */
  minWidth?: number;
  /** How a speed reads, as `<TrialTransport formatRate>`. */
  formatRate?: (rate: number) => string;
}

export const PresentationContext = createContext<PresentationContextValue | null>(null);

const NO_OPTIONS: PresentationMessageOptions = {};

/** A lab's presentation mode, for its context: started at mount when `start`
 *  says so, presenting the focused trial while active. A still shows no play
 *  controls and answers no messages. `focusedNow` reads the focused trial when
 *  called, for an `enter` made in the same handler as the change that focused it. */
export function useLabPresentation(
  start: PresentationStart,
  focusedTrialId: string | null,
  focusedNow: () => string | null,
  labBody: HTMLElement | null,
  clocks: ClockRegistry,
  store: LabStore,
  options: {
    transport: boolean | PresentedTransportOptions;
    messages: boolean | PresentationMessageOptions;
  },
): PresentationContextValue {
  const transport = start.still ? false : options.transport;
  const minWidth =
    transport === false ? null : transport === true ? 480 : (transport.minWidth ?? 480);
  const formatRate = typeof transport === 'object' ? transport.formatRate : undefined;
  // `mount` when the lab started presenting, `enter` when asked to since.
  const [presentedBy, setPresentedBy] = useState<'mount' | 'enter' | null>(
    start.presenting ? 'mount' : null,
  );
  const presenting = presentedBy !== null;

  const framed = useFramed(labBody);
  usePageMargin(labBody, presenting && framed);
  // A trial whose instrument the lab lacks never mounts a clock setup, and declares nothing to wait for.
  const playable = useStore(store, (s) => {
    const record = s.trials.find((t) => t.id === focusedTrialId);
    return !!record && !!s.instruments?.some((i) => i.name === record.instrumentName);
  });
  const declarations = trialClockDeclarations(store);
  const declares = useSyncExternalStore(
    declarations.subscribe,
    () => {
      if (focusedTrialId === null) return false;
      // A trial not mounted yet has not said: it may yet declare a clock, so a host waits for it rather than hearing
      // `clock: false`. One resolving to no clock under its config declares none, and is not waited for.
      return declarations.get(focusedTrialId)?.kind !== 'none';
    },
    () => true,
  );
  const clocked = playable && declares;
  // A trial whose instrument the lab lacks shows no body to wait for.
  const still = useStill(start.still, clocks, labBody, store, playable ? focusedTrialId : null);
  usePresentationMessages(
    presenting && !start.still && options.messages !== false,
    labBody?.ownerDocument.defaultView ?? null,
    clocks,
    focusedTrialId,
    clocked,
    typeof options.messages === 'object' ? options.messages : NO_OPTIONS,
  );

  return useMemo(
    () => ({
      active: presenting,
      enter: () => {
        if (focusedNow() !== null) setPresentedBy((by) => by ?? 'enter');
      },
      exit: () => setPresentedBy(null),
      trialId: presenting ? focusedTrialId : null,
      returns: presentedBy === 'enter',
      transport: minWidth === null ? null : { minWidth, ...(formatRate ? { formatRate } : {}) },
      still,
      framed,
      embed: start.presenting,
      bg: presenting ? start.bg : null,
    }),
    [
      presenting,
      presentedBy,
      focusedTrialId,
      focusedNow,
      minWidth,
      formatRate,
      still,
      framed,
      start.presenting,
      start.bg,
    ],
  );
}

/** The id of the action that leaves a presentation the lab was asked into, bound to Escape. */
export const EXIT_PRESENTATION_ID = 'lab.presentation.exit';

/** Registers {@link EXIT_PRESENTATION_ID} on the lab's actions registry: Escape returns to the workspace, and
 *  passes on while there is none to return to. */
export function PresentationCommands({ presentation }: { presentation: PresentationContextValue }) {
  useCommand(EXIT_PRESENTATION_ID, 'Exit presentation', presentation.exit, {
    keys: { spec: { kind: 'key', key: 'Escape' }, opts: { id: `${EXIT_PRESENTATION_ID}.key` } },
    enabled: () => (presentation.returns ? true : ActionDisabledReason.NotApplicable),
  });
  return null;
}

/** The presentation mode of the `<Lab>` around the caller. */
export function usePresentation(): Presentation {
  const value = useContext(PresentationContext);
  if (!value) throw new Error('[labkit] usePresentation() must be called inside <Lab>');
  return value;
}

/** Whether the trial `trialId` is the one its lab is presenting. */
export function useIsPresented(trialId: string): boolean {
  return useContext(PresentationContext)?.trialId === trialId;
}

/** How the trial `trialId` shows its play controls, while it is presented
 *  with them. */
export function usePresentedTransport(trialId: string): PresentedTransportOptions | null {
  const value = useContext(PresentationContext);
  return value?.trialId === trialId ? value.transport : null;
}

/** Whether the trial `trialId` is the one its lab is presenting, and a ref for
 *  its root: while presented, the lab's shared surface is scoped to it, so the
 *  tiles hidden behind it stop painting. The ref also publishes the root as
 *  the trial's, which its clock registers as the element showing it. `onStage`
 *  is for a `<PresentedStageShown>` in the trial's stage. */
export function usePresentedTrial(trialId: string): {
  presented: boolean;
  ref: (el: HTMLElement | null) => void;
  onStage: () => void;
} {
  const presented = useIsPresented(trialId);
  const surface = useSurfaceOptional();
  const [el, setEl] = useState<HTMLElement | null>(null);
  const rootRef = useContext(TrialRootContext);
  const ref = useCallback(
    (node: HTMLElement | null) => {
      setEl(node);
      if (rootRef) rootRef.current = node;
    },
    [rootRef],
  );
  useLayoutEffect(() => {
    if (!presented || !el || !surface) return;
    surface.scope(el);
    return () => surface.scope(null);
  }, [presented, el, surface]);
  // Every commit: a tile the grid re-creates around the trial comes back unmarked.
  useLayoutEffect(() => (presented && el ? markPresentedPath(el) : undefined));
  const [, onStage] = useReducer((n: number) => n + 1, 0);
  return { presented, ref, onStage };
}

/** Rendered in a trial's stage. The split around the stage can commit it after the trial's own last commit, which
 *  then marked no path to it and left it hidden: this commits the trial again, before paint. */
export function PresentedStageShown({
  presented,
  onStage,
}: {
  presented: boolean;
  onStage: () => void;
}): null {
  useLayoutEffect(() => {
    if (presented) onStage();
  }, [presented, onStage]);
  return null;
}

const PATH_ATTR = 'data-lk-present-path';
const PRESENTING_ATTR = 'data-lk-presenting';

/**
 * Marks the path presentation styles keep, for the presented trial `trial`: its lab's body, every element from that
 * body down to the trial, and every element from the trial down to its own stage. Selectors alone cannot say "this
 * lab's presented trial" once a trial's stage holds a lab of its own. Returns the unmarking.
 */
export function markPresentedPath(trial: HTMLElement): () => void {
  const body = trial.parentElement ? labBodyOf(trial.parentElement) : null;
  const stage = [...trial.querySelectorAll<HTMLElement>('.lk-trial__stage')].find(
    (s) => s.parentElement?.closest(`[${TRIAL_ATTR}]`) === trial,
  );
  const marked: HTMLElement[] = [];
  const mark = (from: HTMLElement | null | undefined, to: HTMLElement): void => {
    for (let at = from; at && at !== to; at = at.parentElement) {
      at.setAttribute(PATH_ATTR, '');
      marked.push(at);
    }
  };
  if (body) {
    mark(trial.parentElement, body);
    body.setAttribute(PRESENTING_ATTR, '');
  }
  if (stage) mark(stage.parentElement, trial);
  return () => {
    for (const at of marked) at.removeAttribute(PATH_ATTR);
    body?.removeAttribute(PRESENTING_ATTR);
  };
}
