import type { PointerSample } from '@weasel-js/gestures';
import type { PointerInput } from './pointer';

/** The reads of the held pointers' last samples: where the longest-held one
 *  is, and each sent again as of now through `resend`, with the modifiers as
 *  they are or as a key just changed them. */
export function heldMoves(
  /** Each held pointer's last sample, in press order. */
  last: Map<number, PointerSample>,
  resend: (s: PointerSample) => void,
): Pick<PointerInput, 'heldAt' | 'repeatHeld' | 'modifiersChanged'> {
  /** Each pointer's last sample as its turn comes: what one resend runs may have let go of the rest. */
  const eachHeld = (fn: (s: PointerSample) => void): void => {
    for (const id of [...last.keys()]) {
      const s = last.get(id);
      if (s) fn(s);
    }
  };
  return {
    modifiersChanged(e) {
      eachHeld((s) => {
        if (s.altKey === e.altKey && s.ctrlKey === e.ctrlKey && s.metaKey === e.metaKey && s.shiftKey === e.shiftKey) return;
        const next = { ...s, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, timeStamp: performance.now() };
        last.set(s.pointerId, next);
        resend(next);
      });
    },
    heldAt() {
      for (const s of last.values()) return { clientX: s.clientX, clientY: s.clientY };
      return null;
    },
    repeatHeld() {
      eachHeld((s) => { resend({ ...s, timeStamp: performance.now() }); });
    },
  };
}
