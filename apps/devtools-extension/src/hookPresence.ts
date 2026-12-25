/**
 * Whether the inspected page has a weasel hook, watched across navigations.
 * An app installs its hook when its first canvas mounts, which can be well
 * after load, and a frame holding one can go without the page navigating, so
 * the check keeps repeating.
 */
import type { ExtensionApi } from './browserApi';
import { after } from '@weasel-js/registry';
import { probeRequest } from './envelope';

export interface PresenceOptions {
  /** Answer the probe in the inspected page. Rejects where it could not look, which is no answer either way. */
  probe(): Promise<boolean>;
  /** Hear each navigation of the inspected page. Returns the unsubscribe. */
  onNavigated(listener: () => void): () => void;
  /** Delays between checks after a navigation, in ms. Once they run out the page reads as absent, and
   *  the check repeats at the last delay. An empty list throws. */
  delays?: readonly number[];
}

const DEFAULT_DELAYS = [0, 250, 500, 1000, 2000, 4000];

/**
 * Report `present` on every change of answer, starting with the first. Returns the stop, which may be called from
 * `report`. The check keeps repeating at the last delay after a hook turns up, so a frame whose hook goes without
 * the page navigating, such as an iframe removed, reads as absent again. Once present, only a probe that answered
 * that no frame has a hook counts as absence: one that could not look leaves the answer as it was.
 */
export function watchHookPresence(opts: PresenceOptions, report: (present: boolean) => void): () => void {
  const delays = opts.delays ?? DEFAULT_DELAYS;
  if (delays.length === 0) throw new RangeError('weasel devtools: watchHookPresence needs at least one delay');
  const lastStep = delays.length - 1;
  let generation = 0;
  let last: boolean | null = null;
  let cancelPoll = (): void => {};

  const tell = (present: boolean): void => {
    if (present === last) return;
    last = present;
    report(present);
  };
  const poll = (gen: number, step: number): void => {
    cancelPoll = after(delays[step], () => {
      opts.probe().then((present): boolean | null => present, () => null).then((present) => {
        if (gen !== generation) return;
        if (present === true) tell(true);
        else if (last === true) {
          if (present === false) tell(false);
        } else if (step >= lastStep) tell(false);
        // `report` may have stopped the watch, or a navigation restarted it.
        if (gen !== generation) return;
        poll(gen, last === true ? lastStep : Math.min(step + 1, lastStep));
      });
    });
  };
  const restart = (): void => {
    const gen = ++generation;
    cancelPoll();
    // The old page and its hook are gone; the panel drops its view before the new page answers. An
    // answer of absent stands until the new page turns out to have a hook, so it is not told twice.
    if (last) tell(false);
    if (gen !== generation) return;
    poll(gen, 0);
  };

  const off = opts.onNavigated(restart);
  restart();
  return () => {
    generation++;
    cancelPoll();
    off();
  };
}

/** {@link watchHookPresence}'s inputs in a devtools page. The background probes every frame of the tab, since
 *  `inspectedWindow.eval` reaches only one frame and weasel may run in an iframe alone. */
export function inspectedPresence(api: ExtensionApi): PresenceOptions {
  const tabId = api.devtools!.inspectedWindow.tabId;
  return {
    probe: () => api.runtime.sendMessage(probeRequest(tabId)).then((present) => {
      if (typeof present !== 'boolean') throw new Error('weasel devtools: the background could not probe the tab');
      return present;
    }),
    onNavigated(listener) {
      const onNavigated = api.devtools!.network.onNavigated;
      onNavigated.addListener(listener);
      return () => onNavigated.removeListener(listener);
    },
  };
}
