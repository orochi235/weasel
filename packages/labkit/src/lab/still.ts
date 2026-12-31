import type { ClockRegistry } from '@weasel-js/clock';
import { isDev } from '@weasel-js/react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { runs, runTo } from '../clock/runTo';
import type { TrialClock, TrialClockHandle } from '../clock/trialClock';
import { trialClockDeclarations } from '../clock/trialDeclarations';
import type { LabStore } from '../state/store';
import { trialBodies } from '../trial/trialBodies';

/** A presented lab held still, for a poster to be taken of it. */
export interface Still {
  /** Where its clocks stand, in ms. Omitted, where each one opens. */
  at?: number;
}

/** The still `<Lab still>` asks for, else the one `?still` or `?still=<ms>`
 *  in the page's URL does. */
export function stillOf(
  prop: boolean | number | undefined,
  search = typeof location === 'undefined' ? '' : location.search,
): Still | null {
  if (typeof prop === 'number') return { at: prop };
  if (prop === true) return {};
  const params = new URLSearchParams(search);
  if (!params.has('still')) return null;
  return stillFor(params.get('still') ?? '');
}

/** The still a URL's `<ms>` text asks for: at that time, or where each clock opens when it is no number. */
export function stillFor(text: string): Still {
  const at = Number(text);
  return text !== '' && Number.isFinite(at) ? { at } : {};
}

function holdStill(handle: TrialClockHandle, still: Still): void {
  const { clock } = handle;
  if (clock.rate !== 0) clock.rate = 0;
  if (still.at === undefined || runs(handle)) return;
  if (clock.seekable) clock.seek(still.at);
  else if (isDev())
    console.warn(
      `[labkit] a still at ${still.at}ms leaves a clock that is not seekable where it opens; a \`step\` in its declaration runs it there`,
    );
}

/** How many frames a still waits, once its fonts have loaded, before it says
 *  it is ready: one for the clocks' sync, one for the draw the sync asks for,
 *  and one for that draw to reach the screen. */
const SETTLE_FRAMES = 3;

function afterFrames(view: Window, count: number, done: () => void): () => void {
  let id = 0;
  let left = count;
  const step = (): void => {
    if (left-- === 0) done();
    else id = view.requestAnimationFrame(step);
  };
  step();
  return () => view.cancelAnimationFrame(id);
}

/** What a still's countdown counts frames for: the presented trial's body as committed, and its clock. */
type Shown = readonly [body: object | null, clock: TrialClockHandle | null];

const NOTHING_TO_PRESENT: Shown = [null, null];

/**
 * Hold a lab still: every clock in `clocks` paused at `still.at` as it
 * registers. Answers `'ready'` once what that leaves has been painted, and
 * `'pending'` until then; `null` for a lab that is not a still.
 *
 * Painted means the fonts have loaded, trial `presented`'s body has committed, and the clock it declares, if any,
 * has registered and been held or run to `at`; then {@link SETTLE_FRAMES} frames. A new clock registering, or the
 * body going away, starts it over. A lab presenting no trial (`presented` null) is painted once its fonts are in.
 */
export function useStill(
  still: Still | null,
  clocks: ClockRegistry,
  labBody: HTMLElement | null,
  store: LabStore,
  presented: string | null,
): 'pending' | 'ready' | null {
  useLayoutEffect(() => {
    if (!still) return;
    const held = new WeakSet<TrialClock>();
    const hold = (): void => {
      for (const handle of clocks.all()) {
        const { clock } = handle;
        if (held.has(clock)) continue;
        held.add(clock);
        holdStill(handle, still);
      }
    };
    hold();
    return clocks.subscribe(hold);
  }, [still, clocks]);

  const [ready, setReady] = useState(false);
  const [ran] = useState(() => new WeakSet<TrialClock>());
  useEffect(() => {
    const view = labBody?.ownerDocument.defaultView;
    if (!still || !view) return;
    const { at } = still;
    const declarations = trialClockDeclarations(store);
    const bodies = trialBodies(store);
    // Not at registration: a clock's frame listeners attach in effects, and
    // the lab's own clock registers before any trial that plays on it mounts.
    const run = (): void => {
      if (at === undefined) return;
      for (const handle of clocks.all()) {
        if (!runs(handle) || ran.has(handle.clock)) continue;
        ran.add(handle.clock);
        runTo(handle, at);
      }
    };
    /** What is shown now, or null while something the still waits for is not. */
    const shown = (): Shown | null => {
      if (presented === null) return NOTHING_TO_PRESENT;
      const body = bodies.shown(presented);
      const declared = declarations.get(presented);
      if (!body || !declared) return null;
      if (declared.kind === 'none') return [body, null];
      const handle = clocks.get(presented);
      return handle ? [body, handle] : null;
    };
    let fonts = false;
    let counted: Shown | null = null;
    let stop = (): void => {};
    const check = (): void => {
      if (!fonts) return;
      run();
      const now = shown();
      if (now && counted && now[0] === counted[0] && now[1] === counted[1]) return;
      stop();
      stop = () => {};
      counted = now;
      setReady(false);
      if (now) stop = afterFrames(view, SETTLE_FRAMES, () => setReady(true));
    };
    const offs = [clocks.subscribe(check), declarations.subscribe(check), bodies.subscribe(check)];
    let live = true;
    void Promise.resolve(view.document.fonts?.ready).then(() => {
      if (!live) return;
      fonts = true;
      check();
    });
    return () => {
      live = false;
      for (const off of offs) off();
      stop();
    };
  }, [still, labBody, clocks, ran, store, presented]);

  if (!still) return null;
  return ready ? 'ready' : 'pending';
}
