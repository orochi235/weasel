/** Animation frames that `actSettled` can hold: one standing wrapper per frame clock, all sharing one phase. */
import { act } from '@testing-library/react';

type Request = typeof globalThis.requestAnimationFrame;
type Cancel = typeof globalThis.cancelAnimationFrame;

/** A requested frame; its callback is dropped once run or canceled. */
interface Frame {
  id?: number;
  callback: FrameRequestCallback | null;
}

/** A wrapped request function and the frames it has out. */
interface Clock {
  readonly request: Request;
  readonly pending: Map<number, Frame>;
  /** Every handle it has returned, those of frames run or canceled included. */
  readonly issued: Set<number>;
  /** This clock's wrapped cancellers, by the function each wraps. */
  readonly cancels: WeakMap<Cancel, Cancel>;
}

/** A frame that came due during a hold, at `time`. */
interface HeldFrame {
  readonly clock: Clock;
  readonly frame: Frame;
  readonly time: number;
}

let holding = false;
let settling = false;
const due: HeldFrame[] = [];

/** Every clock, by the function it wraps and by its wrapper. */
const clocks = new WeakMap<Request, Clock>();
/** What each wrapped canceller belongs to and wraps. */
const cancellers = new WeakMap<Cancel, { clock: Clock; base: Cancel }>();

function run({ pending }: Clock, frame: Frame, time: number): void {
  const { callback, id } = frame;
  frame.callback = null;
  if (id !== undefined && pending.get(id) === frame) pending.delete(id);
  callback?.(time);
}

// The wrappers are proxies so that a test can still read a mock it stubbed the global with, through the global.

function clockOf(base: Request): Clock {
  const known = clocks.get(base);
  if (known) return known;
  const pending = new Map<number, Frame>();
  const request = new Proxy(base, {
    apply(_base, _this, [callback]: [FrameRequestCallback]) {
      const frame: Frame = { callback };
      const id = base.call(globalThis as never, (time) => {
        if (holding) due.push({ clock, frame, time });
        else run(clock, frame, time);
      });
      frame.id = id;
      clock.issued.add(id);
      if (frame.callback) pending.set(id, frame);
      return id;
    },
  });
  const clock: Clock = { request, pending, issued: new Set(), cancels: new WeakMap() };
  clocks.set(base, clock);
  clocks.set(request, clock);
  return clock;
}

/** `base` wrapped to drop `clock`'s frames. Where `base` cancels for another clock, as over a stub of the request alone,
 *  it hears only of handles `clock` never returned: the two number their frames apart, so a shared number is not its. */
function cancelOf(clock: Clock, base: Cancel): Cancel {
  const known = clock.cancels.get(base);
  if (known) return known;
  const foreign = (cancellers.get(base)?.clock ?? clock) !== clock;
  const cancel = new Proxy(base, {
    apply(_base, _this, [id]: [number]) {
      const frame = clock.pending.get(id);
      if (frame) frame.callback = null;
      clock.pending.delete(id);
      if (!foreign || !clock.issued.has(id)) base.call(globalThis as never, id);
    },
  });
  clock.cancels.set(base, cancel);
  cancellers.set(cancel, { clock, base });
  return cancel;
}

/** The canceller the native frames' wrapper stands on the global with. */
let standingCancel: Cancel | undefined;

/** Wraps the frame functions on the global, where they are not yet, and leaves them there. False where it has none. */
function wrapGlobals(): boolean {
  const scope = globalThis as { requestAnimationFrame?: Request; cancelAnimationFrame?: Cancel };
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = scope;
  if (typeof request !== 'function' || typeof cancel !== 'function') return false;
  const clock = clockOf(request);
  const made = cancellers.get(cancel);
  if (request === clock.request && made?.clock === clock) return true;
  // A canceller made for a stub's clock that has since gone is unwrapped, so wrappers never pile up. The standing one
  // is kept beneath a stub's: a stub of the request alone still cancels through it.
  const base = made && cancel !== standingCancel ? made.base : cancel;
  scope.requestAnimationFrame = clock.request;
  scope.cancelAnimationFrame = cancellers.get(base)?.clock === clock ? base : cancelOf(clock, base);
  return true;
}

if (wrapGlobals()) standingCancel = globalThis.cancelAnimationFrame;

/**
 * Starts a settle, wrapping any stub now on the global: frames run as usual until `hold`, then wait for `release`,
 * which runs them. Both do nothing inside another settle, or once this one is released.
 */
export function settleFrames(): { hold(): void; release(): void } {
  if (settling || !wrapGlobals()) return { hold() {}, release() {} };
  settling = true;
  let live = true;
  return {
    hold: () => { if (live) holding = true; },
    release: () => {
      if (!live) return;
      live = false;
      holding = false;
      settling = false;
      runHeld(due.splice(0));
    },
  };
}

/** Runs every held frame in one sync `act`, then throws what any of them threw. */
function runHeld(held: readonly HeldFrame[]): void {
  if (held.length === 0) return;
  const errors: unknown[] = [];
  act(() => {
    for (const { clock, frame, time } of held) {
      try {
        run(clock, frame, time);
      } catch (error) {
        errors.push(error);
      }
    }
  });
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Held animation frames failed');
}
