import { subscribeRefusals, type Refusal } from '@weasel-js/routing';
import { reasonLabel } from '../ActionBar/reasonLabels';
import type { ToastQueue } from './queue';

/** The id every refusal toast shares, so a second keystroke replaces the first rather than stacking. */
export const REFUSAL_TOAST_ID = 'wzl-refusal';

interface Teller {
  queueOf: () => ToastQueue;
  enabled: boolean;
}

const tellers: Teller[] = [];
let unsubscribe: (() => void) | null = null;

function tell({ action, reason }: Refusal): void {
  for (let i = tellers.length - 1; i >= 0; i--) {
    const hold = tellers[i]!;
    if (!hold.enabled) continue;
    hold.queueOf().add('info', action.label, { description: reasonLabel(reason), id: REFUSAL_TOAST_ID });
    return;
  }
}

function syncSubscription(): void {
  if (tellers.some((hold) => hold.enabled)) {
    unsubscribe ??= subscribeRefusals(tell);
  } else {
    unsubscribe?.();
    unsubscribe = null;
  }
}

/** Register once per mount so queue and eligibility changes keep the region's place in mount order. */
export function holdRefusals(queueOf: () => ToastQueue) {
  const hold: Teller = { queueOf, enabled: false };
  tellers.push(hold);
  return {
    setEnabled(enabled: boolean) {
      hold.enabled = enabled;
      syncSubscription();
    },
    release() {
      const at = tellers.indexOf(hold);
      if (at >= 0) tellers.splice(at, 1);
      syncSubscription();
    },
  };
}
