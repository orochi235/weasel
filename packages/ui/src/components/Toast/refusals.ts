import { subscribeRefusals, type Refusal } from '@weasel-js/routing';
import { reasonLabel } from '../ActionBar/reasonLabels';
import type { ToastQueue } from './queue';

/** The id every refusal toast shares, so a second keystroke replaces the first rather than stacking. */
export const REFUSAL_TOAST_ID = 'wzl-refusal';

// The mounted regions that tell refusals, each by its own hold, the latest last: only it tells one.
const tellers: { queueOf: () => ToastQueue }[] = [];
let unsubscribe: (() => void) | null = null;

function tell({ action, reason }: Refusal): void {
  tellers.at(-1)?.queueOf().add('info', action.label, { description: reasonLabel(reason), id: REFUSAL_TOAST_ID });
}

/**
 * Have the queue `queueOf` reads tell why a command its key reached would not run, while its hold is the latest, until
 * the returned release. Folder-internal: `ToastRegion` holds here once while mounted, reading its current queue, so a
 * new queue keeps its place in mount order.
 */
export function holdRefusals(queueOf: () => ToastQueue): () => void {
  const hold = { queueOf };
  tellers.push(hold);
  unsubscribe ??= subscribeRefusals(tell);
  return () => {
    const at = tellers.indexOf(hold);
    if (at >= 0) tellers.splice(at, 1);
    if (tellers.length > 0 || !unsubscribe) return;
    unsubscribe();
    unsubscribe = null;
  };
}
