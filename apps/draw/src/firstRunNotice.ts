import { pageLocalStorage } from '@weasel-js/react';
import { toast } from '@weasel-js/ui/components/Toast';
import { sessionRecords } from './sessionRecords';

export const FIRST_RUN_KEY = 'weaseldraw:first-run-notice-v1';

const KEPT = 'Your drawing is kept in this browser only. Use Save to keep a copy as an SVG file.';
const NOT_KEPT = 'This browser is not keeping your drawing: its storage is unavailable. Use Save to keep it as an SVG file.';

/** Tells a first-time user what state the app is in and where their drawing
 *  lives. Shown once per browser; it stays up until dismissed. Runs after the session has opened, so whether the
 *  drawing is kept is known: in IndexedDB records, or else in `storage` if it can be written. */
export function showFirstRunNotice(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = pageLocalStorage()): void {
  let writable = false;
  try {
    if (storage?.getItem(FIRST_RUN_KEY) != null) return;
    if (storage) {
      storage.setItem(FIRST_RUN_KEY, '1');
      writable = true;
    }
  } catch {
    // No store to remember in: show it, since saving is the thing it warns about.
  }
  toast.info('WeaselDraw is an alpha', {
    id: 'first-run',
    description: sessionRecords() !== undefined || writable ? KEPT : NOT_KEPT,
    ttlMs: null,
  });
}
