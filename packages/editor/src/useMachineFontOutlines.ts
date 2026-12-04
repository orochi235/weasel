import { useLatest } from '@weasel-js/core';
import { disableMachineFontOutlines, enableMachineFontOutlines } from '@weasel-js/font';
import { useEffect } from 'react';

/** What `useMachineFontOutlines` follows. */
export interface MachineFontOutlinesOptions {
  /** Whether the machine's fonts draw from their real outlines, usually a preference. */
  enabled: boolean;
  /** Called when the user refuses the permission, so the switch can go back off to match. */
  onRefused?: () => void;
}

/**
 * Turns font's machine-font outlines (`enableMachineFontOutlines`) on and off with `enabled`. The switch that turns
 * it on is the user gesture the permission prompt needs; on a later load, with permission granted, `queryLocalFonts`
 * resolves without prompting again. Any failure but a refusal, such as a browser without the API, is a
 * `console.warn`.
 */
export function useMachineFontOutlines({ enabled, onRefused }: MachineFontOutlinesOptions): void {
  const latest = useLatest({ enabled, onRefused });
  useEffect(() => {
    if (!enabled) {
      disableMachineFontOutlines();
      return;
    }
    void enableMachineFontOutlines().then(() => {
      // Reading the font files takes a while; the switch may have gone off meanwhile.
      if (!latest.current.enabled) disableMachineFontOutlines();
    }, (err: unknown) => {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        latest.current.onRefused?.();
        return;
      }
      console.warn('weasel: machine-font outlines unavailable', err);
    });
  }, [enabled, latest]);
}
