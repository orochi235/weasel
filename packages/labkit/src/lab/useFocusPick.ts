import { useCallback, useEffect, useRef, useState } from 'react';
import type { LabStore } from '../state/store';
import { owningTrial } from './owningTrial';

/** Calls `pick` with the id of the trial input lands in, or whose undocked panel it lands in — a press, focus
 *  moving in, or focus moving into a frame — among the trials `store` owns. */
export function useFocusPick(
  labBody: HTMLElement | null,
  store: LabStore,
  pick: (trialId: string) => void,
): void {
  useEffect(() => {
    if (!labBody) return;
    const pickFrom = (node: unknown): void => {
      const owned = new Set(store.getState().trials.map((t) => t.id));
      const trial = owningTrial(node, (id) => owned.has(id));
      if (trial !== null) pick(trial);
    };
    const onInput = (event: Event): void => pickFrom(event.target);
    // Focus moving into a frame fires nothing in this document: the window
    // blurs, and the frame is the active element once it has.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const doc = labBody.ownerDocument;
    const win = doc.defaultView;
    const onBlur = (): void => {
      clearTimeout(pending);
      // Every lab on the page hears the blur: only the one holding the frame picks from it, as for a press.
      pending = setTimeout(() => {
        const active = doc.activeElement;
        if (active && labBody.contains(active)) pickFrom(active);
      }, 0);
    };
    labBody.addEventListener('pointerdown', onInput, true);
    labBody.addEventListener('focusin', onInput, true);
    win?.addEventListener('blur', onBlur);
    return () => {
      clearTimeout(pending);
      labBody.removeEventListener('pointerdown', onInput, true);
      labBody.removeEventListener('focusin', onInput, true);
      win?.removeEventListener('blur', onBlur);
    };
  }, [labBody, store, pick]);
}

/** The trial input last landed in while it is still one of `trialIds`, otherwise the first of them; `focus`, which
 *  moves it; and `focusedNow`, the same answer read when called, against the store's trials then and every `focus`
 *  made since the last render. */
export function useFocusedTrial(
  labBody: HTMLElement | null,
  store: LabStore,
  trialIds: readonly string[],
): {
  focusedTrialId: string | null;
  focus: (trialId: string) => void;
  focusedNow: () => string | null;
} {
  const [focusPick, setFocusPick] = useState<string | null>(null);
  // The pick as set, ahead of the render that shows it, so a handler that focuses and then acts reads its own focus.
  const picked = useRef<string | null>(null);
  const focus = useCallback((trialId: string) => {
    picked.current = trialId;
    setFocusPick(trialId);
  }, []);
  useFocusPick(labBody, store, focus);
  const focusedNow = useCallback(() => {
    const ids = store.getState().trials.map((t) => t.id);
    return ids.find((id) => id === picked.current) ?? ids[0] ?? null;
  }, [store]);
  const focusedTrialId = trialIds.find((id) => id === focusPick) ?? trialIds[0] ?? null;
  return { focusedTrialId, focus, focusedNow };
}
