import { getOwn, isPlainObject } from '@weasel-js/registry';
import {
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { useScaleStage, type FitScale, type FitScaleOptions } from './fitScale';
import { forgetRoom, outgrewRoom, roomSize, lineChanged, overflowsAlong, prepareRoom, releaseRoom, settleSpent, type FitAxis, type FitRoom } from './fitRoom';
import { useCommittedElement, useLatest, watchResize } from '@weasel-js/react';

/**
 * A label's forms, longest first: the canonical name, then each shorter form a
 * surface may fall back to. `name` stays the control's accessible name whichever
 * form is shown.
 */
export function labelForms(name: ReactNode, short?: readonly ReactNode[]): readonly ReactNode[] {
  const head = name === undefined || name === null || name === '' ? [] : [name];
  return short === undefined ? head : [...head, ...short];
}

/** What a {@link FitScope} tells the labels inside it. */
export interface FitScopeValue {
  /** How many forms down every label in the scope steps. */
  readonly step: number;
  /** Counts a label holding these forms toward the scope; returns its release. */
  readonly register: (forms: readonly ReactNode[]) => () => void;
  /** The scale stage of the nearest scope that runs one, or null. */
  readonly scale?: FitScale | null;
  /** Whether the scope has no shorter form left to step to: every label is at its last form, or it holds none with
   *  more than one. A host that does something else with what still does not fit, as a bar folding cells into a menu,
   *  waits for this. */
  readonly last?: boolean;
}

const FitContext = createContext<FitScopeValue | null>(null);

/** Hands a {@link useFitScope} result to the {@link FitLabel}s beneath it; null hands them none, so labels under a
 *  scope that belong to something else, such as a popover a bar opens, fit on their own. */
export function FitScope({ value, children }: { value: FitScopeValue | null; children?: ReactNode }) {
  return <FitContext.Provider value={value}>{children}</FitContext.Provider>;
}

/** While `on`, labels inside show their first forms but still count toward the enclosing scope, which so fits the same
 *  labels as before: for what a scope's owner draws elsewhere for a while, as a bar's folded cells in its More menu. */
export function FitShelf({ on, children }: { on: boolean; children: ReactNode }) {
  const outer = useContext(FitContext);
  const shelved = useMemo(() => (outer === null ? null : { step: 0, register: outer.register }), [outer]);
  return <FitContext.Provider value={on ? shelved : outer}>{children}</FitContext.Provider>;
}

/** Calls `onLoad` with `el` each time a web font finishes loading in its document. */
function useFontLoads(el: HTMLElement | null, onLoad: (el: HTMLElement) => void): void {
  useLayoutEffect(() => {
    const fonts: FontFaceSet | undefined = el?.ownerDocument.fonts;
    if (!el || typeof fonts?.addEventListener !== 'function') return;
    const loaded = (): void => onLoad(el);
    fonts.addEventListener('loadingdone', loaded);
    return () => fonts.removeEventListener('loadingdone', loaded);
  }, [el, onLoad]);
}

/** The forms of the labels in a scope, and what each registers with, which `outer`'s scope hears too. */
function useLabelForms(outer: FitScopeValue['register'] | undefined): { labels: readonly (readonly ReactNode[])[]; register: FitScopeValue['register'] } {
  const [labels, setLabels] = useState<readonly (readonly ReactNode[])[]>([]);
  const counted = useRef(new Map<symbol, readonly ReactNode[]>());
  const register = useCallback(
    (forms: readonly ReactNode[]) => {
      const id = Symbol('fit-label');
      const recount = (): void => setLabels([...counted.current.values()]);
      counted.current.set(id, forms);
      recount();
      const releaseOuter = outer?.(forms);
      return () => {
        counted.current.delete(id);
        recount();
        releaseOuter?.();
      };
    },
    [outer],
  );
  return { labels, register };
}

function sameLabelForms(a: readonly (readonly ReactNode[])[], b: readonly (readonly ReactNode[])[]): boolean {
  if (a.length !== b.length) return false;
  const remaining = [...b];
  for (const forms of a) {
    const match = remaining.findIndex((other) => sameContent(forms, other, 1));
    if (match < 0) return false;
    remaining.splice(match, 1);
  }
  return true;
}

/**
 * Steps a scope's labels again whenever its element is resized. Only the element is observed: its parent can be
 * resized by any observer deeper in the page, which turns watching it into a ResizeObserver loop. A step leaves the
 * element's box as it was, since its CSS holds the box to its room. Marking it spent can move it, and so can measuring
 * it again once it joins or leaves a flex line, so those wait for `recheck`'s render, outside the observer's delivery.
 */
function useRoomObserver(
  el: HTMLElement | null,
  axis: FitAxis,
  depth: number,
  roomRef: RefObject<FitRoom>,
  shouldStep: () => boolean,
  recheck: () => void,
  waits: () => boolean,
  setOwn: (next: number | ((s: number) => number)) => void,
  overflows: RefObject<(el: HTMLElement) => boolean>,
): void {
  useLayoutEffect(() => {
    if (!el || depth < 1) return;
    const room = roomRef.current;
    return watchResize(el, () => {
      if (lineChanged(el, room, axis) && !waits()) {
        recheck();
        return;
      }
      const at = room.steppedAt;
      if (depth >= 2 && at !== null && outgrewRoom(el, at, axis) && !waits()) {
        room.steppedAt = null;
        flushSync(() => setOwn(0));
      } else if (depth >= 2 && shouldStep()) {
        flushSync(() => setOwn((s) => s + 1));
      }
      if (!room.measured || room.spentAt !== null || overflows.current(el)) recheck();
    });
  }, [el, axis, depth, roomRef, shouldStep, recheck, waits, setOwn, overflows]);
}

/**
 * Fits the {@link FitLabel}s under `ref` to the room they are given.
 *
 * Every label steps down together, one form at a time, until `ref`'s element
 * no longer overflows or no label has a shorter form left. Each label takes its
 * form at the step, or its last where it has fewer. The element growing past
 * the size it had when a step was taken starts again from the full forms, and
 * so does a web font finishing loading.
 *
 * The room runs along the element's inline axis, or with `axis: 'block'` along
 * its block axis, as a column's does.
 *
 * Only the element is measured, never its parent, so its box has to take the
 * shape of its room whatever forms it shows: it fills the room, or it is
 * clamped to it. While it holds labels the element carries `data-fit-room`, and
 * `--fit-natural` holds its size at the full forms, for the component's
 * CSS to keep a box sized to its content at that size within its room as the
 * labels shorten: `min-inline-size: min(var(--fit-natural, 0px), 100%)`
 * beside `max-inline-size: 100%`. On a flex line, where that floor would take
 * a sibling's room, `data-fit-room` is `'shared'`, for a box that shrinks to ask
 * for the size with `flex-basis: var(--fit-natural)` instead, or `'grown'` where
 * the line sizes the box by a `flex-grow` or `flex-basis` of its own.
 *
 * A scope nested in another steps at least as far as the outer one, so a
 * control inside a strip shortens along with the strip.
 *
 * Once every label is at its last form and the element still overflows, it
 * carries `data-fit-spent`, for a layout to give it more room, until it grows
 * past its size with that room along the fit axis, or along either axis with a custom overflow predicate.
 *
 * Given `scale`, the scope also runs a scale stage: members that
 * join it through {@link useFitScale} each fit a form to their own room by
 * measurement, and every one sharing the scope's scale prints at the smallest
 * any of them needs, floored at `scale.min`, published on the element as
 * `scale.property`. A nested scope without one passes its outer scope's on.
 *
 * `overflows` says whether the element's content overflows it, for content its box does not hold, such as items laid
 * along a curve. Pass a stable function that changes when its fit criteria change. Default: its scroll size past its client size.
 *
 * Any change to what the element holds refits from the full forms. `moves` names a change that only moves content
 * within it, which changes no label's length: a batch of mutations it answers true for every one of refits nothing,
 * and given it, a label that remounts with the forms it had refits nothing either.
 *
 * While `still`, no label lengthens: what would refit from the full forms waits until it is over, though labels go on
 * shortening. For a host with something open that a refit would move.
 */
export function useFitScope(
  ref: RefObject<HTMLElement | null>,
  { scale: scaleOptions, overflows: overflowsOption, moves: movesOption, still = false, axis = 'inline' }: {
    scale?: FitScaleOptions;
    overflows?: (el: HTMLElement) => boolean;
    moves?: (record: MutationRecord) => boolean;
    still?: boolean;
    axis?: FitAxis;
  } = {},
): FitScopeValue {
  const both = overflowsOption !== undefined;
  const overflows = useLatest(overflowsOption ?? ((el: HTMLElement) => overflowsAlong(el, axis)));
  const moves = useLatest(movesOption);
  const quiet = useRef({ still, owed: false });
  useLayoutEffect(() => {
    quiet.current.still = still;
  }, [still]);
  /** Whether a refit has to wait, which then runs once `still` is over. */
  const waits = useCallback((): boolean => {
    if (quiet.current.still) quiet.current.owed = true;
    return quiet.current.still;
  }, []);
  const outer = useContext(FitContext);
  const el = useCommittedElement(ref);
  const scale = useScaleStage(el, scaleOptions) ?? outer?.scale ?? null;
  const [own, setOwn] = useState(0);
  const { labels, register } = useLabelForms(outer?.register);
  const [check, setCheck] = useState(0);
  const recheck = useCallback(() => setCheck((c) => c + 1), []);
  const roomRef = useRef<FitRoom>({ steppedAt: null, spentAt: null, measured: false });
  const step = Math.max(own, outer?.step ?? 0);

  // A host the scope lets go of, by unmounting or by a new element under its ref, keeps none of its marks.
  useLayoutEffect(() => {
    if (!el) return;
    const room = roomRef.current;
    return () => releaseRoom(el, room);
  }, [el]);

  const depth = labels.reduce((max, d) => Math.max(max, d.length), 0);
  const ownRef = useRef(own);
  useLayoutEffect(() => {
    ownRef.current = own;
  }, [own]);
  /** Whether the element overflows and a label has a shorter form left; records the room if so. */
  const shouldStep = useCallback((): boolean => {
    if (!el || ownRef.current >= depth - 1 || !overflows.current(el)) return false;
    roomRef.current.steppedAt = roomSize(el, axis, both);
    // Stepped while `still`, it may have counted lengths of an earlier step.
    waits();
    return true;
  }, [el, axis, both, depth, overflows, waits]);

  const mutations = useRef<MutationObserver | null>(null);
  const fittedFor = useRef({ labels, el: null as HTMLElement | null, own, step, axis, predicate: overflowsOption });
  useLayoutEffect(() => {
    const room = roomRef.current;
    const previous = fittedFor.current;
    fittedFor.current = { labels, el, own, step, axis, predicate: overflowsOption };
    if (previous.step !== step) mutations.current?.takeRecords();
    // An inline predicate can change identity when this effect commits its own step.
    const changedPredicate = previous.axis !== axis || (previous.own === own && previous.predicate !== overflowsOption);
    // Given `moves`, a label remounted elsewhere in the scope, as a bar's cell moving into its lane, which leaves and
    // rejoins in one commit, is the same label when its forms match.
    const changedLabels = previous.labels !== labels && !(moves.current !== undefined && sameLabelForms(previous.labels, labels));
    const changedLine = el !== null && lineChanged(el, room, axis);
    if (previous.el !== el || ((changedLabels || changedPredicate || changedLine) && !waits())) {
      forgetRoom(el, room);
      if (own !== 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- measures layout
        setOwn(0);
        return;
      }
    }
    if (!el) return;
    // The full forms are the ones shown, an outer scope's step included.
    prepareRoom(el, room, depth, step === 0, axis);
    if (shouldStep()) setOwn(own + 1);
    else settleSpent(el, room, depth > 0 && own >= depth - 1, overflows.current, axis, both);
  }, [el, axis, both, depth, labels, own, step, check, shouldStep, overflows, overflowsOption, moves, waits]);

  // Labels set in a fallback font may have stepped further than the face that loads needs, with no change in
  // the room to say so.
  const refit = useCallback(
    (el: HTMLElement): void => {
      if (waits()) return;
      forgetRoom(el, roomRef.current);
      setOwn(0);
      setCheck((c) => c + 1);
    },
    [waits],
  );
  useFontLoads(el, refit);
  useLayoutEffect(() => {
    if (still || !el || !quiet.current.owed) return;
    quiet.current.owed = false;
    refit(el);
  }, [still, el, refit]);

  useLayoutEffect(() => {
    if (!el || depth < 1) return;
    const observer = new MutationObserver((records) => {
      const moved = moves.current;
      if (moved && records.every(moved)) return;
      flushSync(() => refit(el));
    });
    observer.observe(el, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['hidden', 'class'],
    });
    mutations.current = observer;
    return () => {
      observer.disconnect();
      mutations.current = null;
    };
  }, [el, depth, refit, moves]);

  useRoomObserver(el, axis, depth, roomRef, shouldStep, recheck, waits, setOwn, overflows);

  const last = depth < 2 || step >= depth - 1;
  return useMemo(() => ({ step, register, scale, last }), [step, register, scale, last]);
}

/** The scale stage of the nearest {@link FitScope} that runs one, or null. */
export function useFitScale(): FitScale | null {
  return useContext(FitContext)?.scale ?? null;
}

function sameProps(a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>, plainDepth: number): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => Object.hasOwn(b, key) && sameContent(getOwn(a, key), getOwn(b, key), plainDepth));
}

function sameContent(a: unknown, b: unknown, plainDepth: number): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length
      && a.every((item, index) => sameContent(item, b.at(index), plainDepth));
  }
  if (isValidElement<Record<string, unknown>>(a) || isValidElement<Record<string, unknown>>(b)) {
    return isValidElement<Record<string, unknown>>(a) && isValidElement<Record<string, unknown>>(b) && a.type === b.type && a.key === b.key
      && sameProps(a.props, b.props, 1);
  }
  if (isPlainObject(a) || isPlainObject(b)) {
    return isPlainObject(a) && isPlainObject(b) && (plainDepth === 0 || sameProps(a, b, plainDepth - 1));
  }
  return (typeof a === 'function' && typeof b === 'function')
    || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object');
}

/**
 * One label that shortens to fit: the form at the enclosing {@link FitScope}'s
 * step, or its last where it has fewer. Outside any scope it shows the first.
 * Use a new key to refit changes hidden in component state, callbacks, or class instances.
 */
export function FitLabel({ forms }: { forms: readonly ReactNode[] }) {
  const scope = useContext(FitContext);
  const register = scope?.register;
  const depth = forms.length;
  const active = useRef<{ forms: readonly ReactNode[]; register: typeof register; release?: () => void } | null>(null);
  useLayoutEffect(() => {
    const previous = active.current;
    if (previous?.register === register && sameContent(previous?.forms, forms, 1)) return;
    previous?.release?.();
    active.current = { forms, register, release: register?.(forms) };
  });
  useLayoutEffect(() => () => {
    active.current?.release?.();
    active.current = null;
  }, []);
  const step = scope?.step ?? 0;
  return <>{forms[Math.min(step, depth - 1)]}</>;
}
