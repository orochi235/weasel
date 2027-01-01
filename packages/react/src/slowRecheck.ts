import { createEmitter, createHolds, createPart } from '@weasel-js/registry';

const RECHECK_MS = 1000;

/** The checks of a window's document, run together by one timer that stands while there are any. */
const rechecksOf = createPart((view: Window) => {
  let timer = 0;
  const checks = createEmitter();
  const tick = (): void => {
    timer = view.setTimeout(tick, RECHECK_MS);
    if (view.document.visibilityState !== 'hidden') checks.emit();
  };
  return createHolds<() => void>((check) => {
    const idle = checks.size === 0;
    const off = checks.subscribe(check);
    if (idle) timer = view.setTimeout(tick, RECHECK_MS);
    return () => {
      off();
      if (checks.size === 0) view.clearTimeout(timer);
    };
  });
});

/**
 * Calls `check` about once a second until the returned stop, for a layout move nothing reports. Every check on a
 * document shares one timer, so each costs only its own run; they run back to back, so a check should read layout and
 * leave its writes for later. None runs while the document is hidden.
 */
export function recheckSlowly(doc: Document, check: () => void): () => void {
  const view = doc.defaultView;
  return view ? rechecksOf(view).hold(check) : () => {};
}
