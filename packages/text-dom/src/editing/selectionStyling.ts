/** The styling commands an edit takes from shortcuts and chrome: a patch over the selection, or a toggle of one flag. */
import { useCallback, useRef } from 'react';
import {
  applyStyleToRange, clearScriptOverRange, rangeWeight, setFlagOverRange, styleAtRange, styleHasFlag,
  unboldOverRange, unboldPatch,
  type FlagKey, type RangeRuns, type RangeStyle, type RunStylePatch, type SetFlagResult, type StyledRun, type TextStyle,
} from '@weasel-js/text';
import { deepEqual } from '@weasel-js/registry';
import { armedOver, armPatch, withArmed } from '../textEntry/armedStyle';
import { domToRuns, type OverlayRunBase } from '../domText/domRuns';
import { isPlainText, savedBy, type EditDraft, type EditSavers } from '../textEntry/overlayDraft';
import type { OverlayHistory } from '../textEntry/overlayHistory';
import { readSelectionOffsets, restoreOverlayFocus, writeRunsPreservingSelection } from '../domText/overlaySelection';
import { styleAtCaret } from './publishedRange';
import { runStyleAt } from '../textEntry/runSplice';
import type { StyleToggle, TextEditSelection, UseTextEditOptions } from '../textEditTypes';

/**
 * The patch that toggles `toggle` against the styling in `current`: if it is
 * already carried, clear it; otherwise set it — so a mixed range turns fully
 * on. `nodeStyle` is read as well as `current`: a node flag renders on every
 * run whether or not the runs carry it, so the runs alone would read Cmd+B
 * inside a `fontWeight: 700` node as "not bold" and *add* bold. `runs`, the
 * runs `current` was read from, lets a range of differing bold weights read bold.
 */
export function patchForToggle(
  current: RangeStyle,
  toggle: StyleToggle,
  nodeStyle: TextStyle,
  runs?: RangeRuns,
): RunStylePatch {
  if (toggle === 'super' || toggle === 'sub') {
    const shown = current.script === undefined ? nodeStyle.script : current.script;
    return { script: shown === toggle ? undefined : toggle };
  }
  if (toggle === 'italic') {
    // A run's own `italic` (`false` included) wins over the node's; `undefined` leaves the node's showing.
    const node = styleHasFlag(nodeStyle, 'italic');
    const on = current.italic === undefined ? node : current.italic === true;
    return { italic: !on === node ? undefined : !on };
  }
  const on = toggle === 'bold'
    ? rangeWeight(current, nodeStyle, runs).bold === true
    : current[toggle] === true || styleHasFlag(nodeStyle, toggle);
  return { [toggle]: !on };
}

/** `patch` without its `bold`. */
function withoutBold(patch: RunStylePatch): RunStylePatch {
  const { bold: _bold, ...rest } = patch;
  return rest;
}

/** The keys `patch` takes off that `nodeStyle` sets and a run cannot: a flag lowered, other than bold and italic, and a
 *  script taken off, since a run has no value for "no script". */
function nodeKeysUnset(patch: RunStylePatch, nodeStyle: TextStyle): (FlagKey | 'script')[] {
  const flags = (Object.keys(patch) as FlagKey[]).filter((key) =>
    key !== 'bold' && key !== 'italic' && patch[key] === false && styleHasFlag(nodeStyle, key));
  const script = Object.hasOwn(patch, 'script') && patch.script === undefined && nodeStyle.script !== undefined;
  return script ? [...flags, 'script'] : flags;
}

/**
 * The rewrite that lowers `key`, which the node's `style` sets, over `range`, or `null` where `opts` cannot save all of
 * it. It writes the node style, and the runs wherever it raises `key` outside `range` or takes a run's own off inside.
 * At a caret in text it is only for what is typed next, which takes a run of its own.
 */
function nodeRewrite(
  opts: EditSavers,
  runs: readonly StyledRun[],
  style: TextStyle,
  range: TextEditSelection,
  key: FlagKey | 'script',
): SetFlagResult | null {
  const saved = savedBy(opts);
  if (!saved.style) return null;
  const next = key !== 'script'
    ? setFlagOverRange(runs, style, range.start, range.end, key, false)
    : clearScriptOverRange(runs, style, range.start, range.end);
  if (saved.runs) return next;
  const before = applyStyleToRange(runs, 0, 0, {});
  if (range.start === range.end && before.length > 0) return null;
  return deepEqual(next.runs, before, { undefinedAsAbsent: true }) ? next : null;
}

/** What the styling commands read and write of the edit they style. */
export interface SelectionStylingHost {
  readonly openOverlay: () => HTMLDivElement | null;
  readonly editingIdRef: { readonly current: string | null };
  readonly optsRef: { readonly current: EditSavers & Pick<UseTextEditOptions, 'isPlain'> };
  /** The open edit's draft, whose caret holder a rewrite reads the runs without. */
  readonly draftRef: { readonly current: Pick<EditDraft, 'holder'> | null };
  readonly historyRef: { readonly current: OverlayHistory | null };
  /** The editing node's style: the one the edit holds, else the node's own. */
  readonly styleOf: (id: string) => TextStyle | undefined;
  /** Hold `style` as the node's and dress the overlay in it, returning the resolved style. */
  readonly restyleNode: (overlay: HTMLDivElement, id: string, style: TextStyle | null) => OverlayRunBase;
  readonly baseRef: { readonly current: OverlayRunBase };
  readonly sendDraft: (overlay: HTMLElement) => void;
  /** The style armed for the next character at the caret `at`: none when it was armed at another caret. */
  readonly pendingAt: (at: number) => RunStylePatch;
  readonly armPending: (next: RunStylePatch, at: number) => void;
  readonly selectionRef: { readonly current: TextEditSelection | null };
  readonly publishRange: (overlay: HTMLElement, range: TextEditSelection) => void;
}

/** `applyStyleToSelection` and `toggleStyle` for the edit `host` describes. */
export function useSelectionStyling(host: SelectionStylingHost) {
  const {
    openOverlay, editingIdRef, optsRef, draftRef, historyRef, styleOf, restyleNode, baseRef, sendDraft,
    pendingAt, armPending, selectionRef, publishRange,
  } = host;
  // The open overlay scroller's `focus`, which keeps a clipped box's scroll.
  const focusRef = useRef<(() => void) | null>(null);
  /** Apply `patch` to the selection; whether it rewrote the overlay, which then has a draft to send. */
  const applyStyle = useCallback(function applyStyle(patch: RunStylePatch): boolean {
    const overlay = openOverlay();
    if (!overlay) return false;
    // An empty patch would still round-trip the runs through
    // `applyStyleToRange`, whose normalization applies to the whole array.
    if (Object.keys(patch).length === 0) return false;
    // Fall back to the last range that WAS in the overlay: the caller may be
    // a control that took focus (and with it the DOM selection) to be clicked.
    const range = readSelectionOffsets(overlay) ?? selectionRef.current;
    if (!range) return false;

    // Lowering a flag the node itself sets is not expressible additively, so
    // it takes the rewrite in `setFlagOverRange`: clear the node flag, raise
    // it outside the range. It reaches existing text even from a collapsed caret.
    const id = editingIdRef.current;
    const holder = draftRef.current?.holder;
    const runs = domToRuns(overlay);
    const own = holder?.trim(runs) ?? runs;
    const rewrite = (next: readonly StyledRun[], base: OverlayRunBase): void => {
      writeRunsPreservingSelection(overlay, next, range, base);
      holder?.wrote(overlay, null);
    };
    const unbolding = patch.bold === false && !('fontWeight' in patch);
    const nodeStyle = (id !== null ? styleOf(id) : undefined) ?? {};
    for (const key of id === null ? [] : nodeKeysUnset(patch, nodeStyle)) {
      const r = nodeRewrite(optsRef.current, own, nodeStyle, range, key);
      const rest = { ...patch };
      delete rest[key];
      // Lowering what the node sets is declined where the rewrite cannot be saved; the rest of the patch still applies.
      if (r === null) {
        patch = rest;
        continue;
      }
      const resolved = restyleNode(overlay, id!, r.style);
      rewrite(r.runs, resolved);
      publishRange(overlay, range);
      // The rewrite raised the key on every existing run, so a caret sitting
      // at the end of one is now *inside* that span and the next character
      // would be absorbed by it. Arming the key off makes `beforeinput` open
      // a fresh span instead.
      if (range.start === range.end) {
        armPending({ ...pendingAt(range.start), [key]: key !== 'script' ? false : undefined }, range.start);
      }
      restoreOverlayFocus(overlay, range, focusRef.current);
      // Whatever else the patch carried still applies on its own terms.
      if (Object.keys(rest).length > 0) applyStyle(rest);
      return true;
    }
    if (Object.keys(patch).length === 0) return false;

    // A collapsed caret has no run to restyle, so the styling is armed for
    // the next character instead of silently doing nothing.
    if (range.start === range.end) {
      const caret = runStyleAt(runs, range.start);
      const pending = pendingAt(range.start);
      // Bold armed here comes back off to the weight it was armed over.
      const weighed = pending.bold === true ? caret : withArmed(caret, pending);
      const armed = unbolding ? { ...patch, ...unboldPatch(nodeStyle, weighed) } : patch;
      armPending(armPatch(caret, pending, armed), range.start);
      restoreOverlayFocus(overlay, range, focusRef.current);
      return false;
    }

    const next = unbolding
      ? unboldOverRange(applyStyleToRange(own, range.start, range.end, withoutBold(patch)),
        nodeStyle, range.start, range.end)
      : applyStyleToRange(own, range.start, range.end, patch);
    rewrite(next, baseRef.current);
    restoreOverlayFocus(overlay, range, focusRef.current);
    // Republish from the range we just styled, not from the DOM selection:
    // when the patch came from chrome the selection is in that control.
    publishRange(overlay, range);
    return true;
  }, [publishRange, armPending, editingIdRef, optsRef, draftRef, styleOf, restyleNode, pendingAt, selectionRef, baseRef, openOverlay]);

  /** `applyStyle`, as one step of the edit's undo; one that only armed a style still ends the typing step before it.
   *  Plain text takes none. The draft goes out once the step is recorded: the host may carry the history off with it. */
  const applyStyleToSelection = useCallback((patch: RunStylePatch) => {
    const overlay = openOverlay();
    const id = editingIdRef.current;
    if (!overlay || id === null || isPlainText(optsRef.current, id)) return;
    historyRef.current?.before('other');
    const rewrote = applyStyle(patch);
    historyRef.current?.after();
    historyRef.current?.seal();
    if (rewrote) sendDraft(overlay);
  }, [applyStyle, historyRef, editingIdRef, optsRef, openOverlay, sendDraft]);

  const toggleStyle = useCallback((toggle: StyleToggle) => {
    const overlay = openOverlay();
    if (!overlay) return;
    const range = readSelectionOffsets(overlay) ?? selectionRef.current;
    if (!range) return;
    const runs = domToRuns(overlay);
    const id = editingIdRef.current;
    const nodeStyle = (id !== null ? styleOf(id) : undefined) ?? {};
    // At a collapsed caret the styling in play is what the caret sits in plus
    // whatever is already armed, so pressing Cmd+B twice disarms rather than
    // arming a second time.
    const collapsed = range.start === range.end;
    const caret = collapsed ? styleAtCaret(runs, range.start) : undefined;
    const current = caret
      ? armedOver(caret, pendingAt(range.start))
      : styleAtRange(runs, range.start, range.end, { style: nodeStyle });
    const over = collapsed ? undefined : { runs, start: range.start, end: range.end };
    const patch = patchForToggle(current, toggle, nodeStyle, over);
    const weight = caret?.fontWeight;
    if (patch.bold === true && caret && typeof weight === 'number' && rangeWeight(caret, nodeStyle).bold === true) {
      applyStyleToSelection({ bold: caret.bold === true, fontWeight: weight });
    } else {
      applyStyleToSelection(patch);
    }
  }, [applyStyleToSelection, editingIdRef, styleOf, pendingAt, selectionRef, openOverlay]);

  return { applyStyleToSelection, toggleStyle, focusRef };
}
