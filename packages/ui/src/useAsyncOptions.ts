import { useCallback, useEffect, useRef, useState } from 'react';
import { useLatestOnly, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import type { ComboBoxOption } from './components/listOption';
import type { OptionKey } from './optionKey';

/** An option list keyed to the value type its combo box commits, each option with the text its input shows. */
export type AsyncOption<T extends OptionKey> = ComboBoxOption<T>;

/** Options for {@link useAsyncOptions}. */
export type UseAsyncOptionsOptions<T extends OptionKey> = {
  /**
   * Fetches the options for a query. The signal aborts when a later keystroke
   * supersedes this call, so a `fetch` should forward it. A rejection with no
   * reason (`undefined` or `null`) is reported as an `Error`.
   */
  load: (query: string, signal: AbortSignal) => Promise<ReadonlyArray<AsyncOption<T>>>;
  /** Quiet period before a query is sent. */
  debounceMs?: number;
  /** Shorter queries are not sent, and empty the options. */
  minLength?: number;
};

/** What {@link useAsyncOptions} returns, shaped to spread into a `ComboBox`. */
export type AsyncOptionsResult<T extends OptionKey> = {
  options: ReadonlyArray<AsyncOption<T>>;
  loading: boolean;
  loadError: unknown | null;
  inputValue: string;
  onInputChange: (next: string) => void;
};

/**
 * Drives a combo box whose options come from a server: debounces the query,
 * discards responses overtaken by a later one, and reports a failed load
 * separately from an empty result.
 *
 * `options` holds the last *resolved* list and is never emptied to mean
 * "working", so the previous results stay on screen — and stay arrowable —
 * while the next request is in flight.
 */
export function useAsyncOptions<T extends OptionKey = string>({
  load,
  debounceMs = 150,
  minLength = 0,
}: UseAsyncOptionsOptions<T>): AsyncOptionsResult<T> {
  const [inputValue, setInputValue] = useState('');
  const [options, setOptions] = useState<ReadonlyArray<AsyncOption<T>>>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<unknown | null>(null);

  // Read through a ref: a consumer passing an inline arrow re-creates `load`
  // every render, and depending on it directly would refire the request.
  const loadRef = useLatest(load);

  // A liveness flag cannot do this job: two requests from adjacent keystrokes
  // are both live, so the slower one overwrites the newer result if it lands second.
  const requests = useLatestOnly();
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => {
    // A keystroke supersedes the request in flight at once, whether or not it sends one of its own.
    inFlight.current?.abort();
    inFlight.current = null;
    requests.drop();
    if (inputValue.length < minLength) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- cancels the in-flight request and resets its results
      setOptions([]);
      setLoading(false);
      setLoadError(null);
      return;
    }

    return after(debounceMs, () => {
      const mine = requests.take();
      const controller = new AbortController();
      inFlight.current = controller;
      setLoading(true);

      // A `load` that throws before it returns a promise fails like one that rejects.
      new Promise<ReadonlyArray<AsyncOption<T>>>((resolve) => resolve(loadRef.current(inputValue, controller.signal))).then(
        (next) => {
          if (controller.signal.aborted || !mine()) return;
          setOptions(next);
          setLoadError(null);
          setLoading(false);
        },
        (error: unknown) => {
          if (controller.signal.aborted || !mine()) return;
          // `null` means no error, and a combo box reads an unset `loadError` as `null` too.
          setLoadError(error ?? new Error('load failed'));
          setLoading(false);
        },
      );
    });
  }, [inputValue, debounceMs, minLength, loadRef, requests]);

  useEffect(() => () => inFlight.current?.abort(), []);

  const onInputChange = useCallback((next: string) => setInputValue(next), []);

  return { options, loading, loadError, inputValue, onInputChange };
}
