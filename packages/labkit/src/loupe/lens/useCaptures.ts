import { useLatest, useStableByContent } from '@weasel-js/react';
import { after, sameList } from '@weasel-js/registry';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { LENS_REST_MS } from './lensTypes';
import { useCaptureDelay } from './useCaptureDelay';

export interface Captures {
  /** Whether there is a source to capture from. */
  enabled: boolean;
  /** Calls its listener whenever the source may show something new for the same request. */
  subscribe: (listener: () => void) => () => void;
  /** Takes a capture and shows it, unless `live` says by then that another request has replaced its own. */
  capture: (live: () => boolean) => Promise<void>;
  /** Called with the message of what `capture` rejected with, while its request stands. */
  failed: (message: string) => void;
}

export const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Takes a lens view's captures, for the request `asked` holds the fields of: at once the first time, and once a changed
 * request has come to rest after that, dropping a capture still on its way for the last one. A source that publishes
 * only marks what is shown stale: the capture on its way lands, and the next starts {@link LENS_REST_MS} later, so a
 * source publishing every frame keeps the view following it.
 */
export function useCaptures(
  { enabled, subscribe, capture, failed }: Captures,
  asked: readonly unknown[],
): void {
  const delay = useCaptureDelay();
  const request = useStableByContent(asked, sameList);
  const latest = useLatest({ capture, failed });
  const stale = useRef<(() => void) | null>(null);
  useEffect(() => subscribe(() => stale.current?.()), [subscribe]);
  // biome-ignore lint/correctness/useExhaustiveDependencies(request): a changed request is what asks for a new capture; `capture` reads its fields itself
  useLayoutEffect(() => {
    if (!enabled) return;
    let live = true;
    let cancel: (() => void) | null = null;
    let running = false;
    let again = false;
    const wait = (ms: number) => {
      cancel = after(ms, () => void run());
    };
    const run = async () => {
      cancel = null;
      running = true;
      try {
        await latest.current.capture(() => live);
      } catch (err) {
        if (live) latest.current.failed(messageOf(err));
      }
      running = false;
      if (live && again) wait(LENS_REST_MS);
      again = false;
    };
    stale.current = () => {
      if (running) again = true;
      else if (cancel === null) wait(LENS_REST_MS);
    };
    wait(delay());
    return () => {
      live = false;
      stale.current = null;
      cancel?.();
    };
  }, [enabled, delay, latest, request]);
}
