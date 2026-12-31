import { useLatest } from '@weasel-js/react';
import { holdMachineFontOutlines } from '@weasel-js/font';
import { useEffect } from 'react';

/** What `useMachineFontOutlines` follows. */
export interface MachineFontOutlinesOptions {
  /** Whether the machine's fonts draw from their real outlines, usually a preference. */
  enabled: boolean;
  /** Called when the user refuses the permission, so the switch can go back off to match. */
  onRefused?: () => void;
}

/**
 * Holds machine-font outlines while `enabled`. The switch that turns
 * it on is the user gesture the permission prompt needs; on a later load, with permission granted, `queryLocalFonts`
 * resolves without prompting again. Any failure but a refusal, such as a browser without the API, is a
 * `console.warn`. A refusal is reported only for the latest switch-on.
 */
export function useMachineFontOutlines({ enabled, onRefused }: MachineFontOutlinesOptions): void {
  const latest = useLatest(onRefused);
  useEffect(() => {
    if (!enabled) return;
    let replaced = false;
    let release: (() => void) | undefined;
    void holdMachineFontOutlines().then((held) => {
      if (replaced) held.release();
      else release = held.release;
    }, (err: unknown) => {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        // A switch-off since leaves the switch off already, and a switch-on since answers for itself.
        if (!replaced) latest.current?.();
        return;
      }
      console.warn('weasel: machine-font outlines unavailable', err);
    });
    return () => {
      replaced = true;
      release?.();
    };
  }, [enabled, latest]);
}
