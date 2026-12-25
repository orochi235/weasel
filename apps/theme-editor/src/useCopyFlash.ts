import { copyText } from '@weasel-js/react';
import { useCallback } from 'react';
import { useFlash } from './useFlash';

/** How the last copy of `key` went: copied, refused by the browser, or nothing shown. */
export type CopyOutcome = 'copied' | 'failed' | undefined;

/**
 * Copy text to the clipboard and show, for `ms`, how it went for the thing copied, which `key` names. A refused
 * copy is shown as plainly as one that landed, and replaces an earlier success: a button still saying Copied while
 * a new attempt failed would claim the clipboard holds what it does not.
 */
export function useCopyFlash(ms: number): { outcome: (key: string) => CopyOutcome; copy: (key: string, text: string) => void } {
  const [last, flash] = useFlash<{ readonly key: string; readonly ok: boolean } | null>(null, ms);
  const copy = useCallback((key: string, text: string) => void copyText(text).then((ok) => flash({ key, ok })), [flash]);
  const outcome = (key: string): CopyOutcome => (last?.key === key ? (last.ok ? 'copied' : 'failed') : undefined);
  return { outcome, copy };
}
