import { MULTI_RESIZE_TARGET_ID, type ChromeState } from '@weasel-js/core';

/** `(id) => whether the view draws that selection target now`, from one read of the view: false for a node folded into
 *  a container drawn as one item, and for the synthetic multi id when every member is. The resize handles, the rotate
 *  ring and its badge all ask this, for paint and for a press, so none is live where nothing shows. */
export function drawnTargets(state: Pick<ChromeState, 'drawnNow' | 'selection'> | null): (id: string) => boolean {
  const drawnAs = state?.drawnNow?.();
  if (!drawnAs) return () => true;
  return (id) => (id === MULTI_RESIZE_TARGET_ID ? state!.selection.some((m) => drawnAs(m) !== null) : drawnAs(id) !== null);
}
