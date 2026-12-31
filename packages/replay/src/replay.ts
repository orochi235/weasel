/** Input replay.
 *
 *  Walks a `Recording`, synthesizing native PointerEvent / WheelEvent /
 *  KeyboardEvent objects and dispatching them at the right target.
 *
 *  Modes:
 *   - `realtime` dispatches each event at its recorded `t` after the start.
 *   - `flush` fires as fast as the event loop allows, with a single rAF
 *     yield between events so React effects and the canvas's rAF-scheduled
 *     paints get a chance to run before the next input lands. Each event's
 *     `timeStamp` keeps its recorded spacing, so what a recognizer measures
 *     between two inputs (a double-click's window) is what was recorded.
 */

import { canLongPress, DOUBLE_CLICK_MAX_MS, LONG_PRESS_MS, markReplayedInput } from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';
import { beginSurfaceReplay, takeSurfaceKeys } from '@weasel-js/routing';
import { moveEndsPress } from './moveSampler';
import { keyReleases, physicalKeyOf, type RecordedKey } from './eventRecords';
import { buildDropEvent, buildPasteEvent } from './replayTransfer';
import { ReplayHover } from './replayHover';
import { replayPointerIds } from './replayPointerIds';
import { holdLiveInput } from './liveInput';
import { decodeModifiers, type RecordedPinch, type Recording, type RecordedEvent } from './recorder';

/** Options for {@link replayRecording}: where events land, how they are paced, and how to stop. */
export interface ReplayOptions {
  /** Where to dispatch canvas-targeted events. Events recorded with
   *  `target: 'other'` also fall back to this element. */
  canvas: Element;
  /** Pacing. Defaults to `'realtime'`. */
  mode?: 'realtime' | 'flush';
  /** Runs once before the first event fires. Awaited if it returns a Promise, until `signal` aborts.
   *  Typical use: restore the recording's bundled scene snapshot. */
  beforeFirstEvent?: () => Promise<void> | void;
  /** Per-event progress callback — fired just before dispatch. */
  onEvent?: (e: RecordedEvent, i: number) => void;
  /** Ends the replay: no event is dispatched once it aborts, and a wait in progress is cut short. */
  signal?: AbortSignal;
}

/** Wait a frame, or until `signal` aborts: a hidden tab runs no frames. */
function rafTick(signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const raf = typeof requestAnimationFrame === 'function';
    const done = () => {
      if (raf) cancelAnimationFrame(handle);
      else clearTimeout(handle);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const handle: number = raf ? requestAnimationFrame(done) : (setTimeout(done, 0) as unknown as number);
    signal?.addEventListener('abort', done);
  });
}

/** Wait `ms`, or until `signal` aborts. */
function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { cancel(); signal?.removeEventListener('abort', done); resolve(); };
    const cancel = after(ms, done);
    signal?.addEventListener('abort', done);
  });
}

/** Wait for `work`, or until `signal` aborts: the host's preparation is a wait like any other. */
function untilAborted(work: Promise<void> | void, signal: AbortSignal | undefined): Promise<void> {
  if (!signal || work === undefined) return Promise.resolve(work);
  return new Promise((resolve, reject) => {
    const done = () => { signal.removeEventListener('abort', done); resolve(); };
    signal.addEventListener('abort', done);
    work.then(done, (err: unknown) => { signal.removeEventListener('abort', done); reject(err); });
    if (signal.aborted) done();
  });
}

/** How far the canvas has moved in its window since the recording was made. */
interface Shift { dx: number; dy: number }

/** The canvas's move since `rec` was recorded: none for a recording that does not say where it was. */
function shiftOf(origin: Recording['origin'], canvas: Element): Shift {
  if (!origin) return { dx: 0, dy: 0 };
  const { left, top } = canvas.getBoundingClientRect();
  return { dx: left - origin.left, dy: top - origin.top };
}

/** `rec`'s position, moved with the canvas. */
function clientOf(rec: Extract<RecordedEvent, { clientX: number }>, shift: Shift): { clientX: number; clientY: number } {
  return { clientX: rec.clientX + shift.dx, clientY: rec.clientY + shift.dy };
}

function dispatchRecorded(rec: RecordedEvent, canvas: Element, target: EventTarget, native: Event): void {
  if (rec.type !== 'keydown' || !rec.inField) {
    target.dispatchEvent(native);
    return;
  }
  const field = canvas.ownerDocument.createElement('input');
  field.hidden = true;
  canvas.ownerDocument.body.append(field);
  try {
    field.dispatchEvent(native);
  } finally {
    field.remove();
  }
}

function pickTarget(rec: RecordedEvent, canvas: Element, native: Event, press: RecordedEvent | undefined): EventTarget {
  if (rec.type === 'drop' || rec.type === 'gesturestart' || rec.type === 'gesturechange' || rec.type === 'gestureend') return canvas;
  if (rec.target === 'document') return canvas.ownerDocument;
  if (press && native instanceof PointerEvent && (rec.type === 'pointermove' || rec.type === 'pointerup' || rec.type === 'pointercancel')) {
    const { left, top, right, bottom, width, height } = canvas.getBoundingClientRect();
    const { clientX, clientY } = native;
    if (width > 0 && height > 0 && (clientX < left || clientX >= right || clientY < top || clientY >= bottom)) {
      return canvas.ownerDocument;
    }
  }
  return canvas;
}

/**
 * A recorded move leaves out the fields its press already carries; `press` supplies them.
 * `primary` is whether the event's pointer is its type's primary one.
 */
function buildPointerEvent(rec: Extract<RecordedEvent, { clientX: number }>, press: RecordedEvent | undefined, primary: boolean, shift: Shift, pointerId: number): PointerEvent {
  const boundary = rec.type === 'pointerenter' || rec.type === 'pointerleave';
  const from = rec.type === 'pointermove' && press ? press : rec;
  return new PointerEvent(rec.type, {
    bubbles: !boundary,
    cancelable: !boundary,
    composed: !boundary,
    ...clientOf(rec, shift),
    // A move changes no button unless it says which: -1, as a live one reports.
    button: rec.button ?? (rec.type === 'pointermove' ? -1 : 0),
    buttons: rec.buttons ?? from.buttons ?? 0,
    ...decodeModifiers(rec),
    pointerType: from.pointerType ?? 'mouse',
    pointerId,
    isPrimary: primary,
    ...(rec.pressure === undefined ? {} : { pressure: rec.pressure }),
    ...(rec.tiltX === undefined ? {} : { tiltX: rec.tiltX }),
    ...(rec.tiltY === undefined ? {} : { tiltY: rec.tiltY }),
    ...(rec.twist === undefined ? {} : { twist: rec.twist }),
  });
}

/** The presses held at each point of a replay, by pointer, in the order they went down, each with whether its pointer
 *  was primary. */
class HeldPresses {
  private readonly byId = new Map<number, { press: Extract<RecordedEvent, { clientX: number }>; primary: boolean }>();

  /** The press a pointer event belongs to: its own pointer's, or for a move that names
   *  none, the latest held. */
  of(rec: RecordedEvent): RecordedEvent | undefined {
    if (rec.pointerId !== undefined) return this.byId.get(rec.pointerId)?.press;
    return rec.type === 'pointermove' ? [...this.byId.values()].at(-1)?.press : this.byId.get(1)?.press;
  }

  /** Whether `rec`'s pointer is primary: as its press recorded it, through its release. A press that does not say
   *  (a recording made before presses kept it) is primary when no other pointer of its type is held. */
  isPrimary(rec: RecordedEvent, press: RecordedEvent | undefined): boolean {
    const id = rec.pointerId ?? press?.pointerId ?? 1;
    const held = rec.type === 'pointerdown' ? undefined : this.byId.get(id);
    if (held) return held.primary;
    if (rec.isPrimary !== undefined) return rec.isPrimary;
    const type = rec.pointerType ?? 'mouse';
    for (const [other, { press: down }] of this.byId) if (other !== id && (down.pointerType ?? 'mouse') === type) return false;
    return true;
  }

  /** Track `rec`, once its event has been built. */
  track(rec: RecordedEvent, origin: Recording['origin']): void {
    const press = this.of(rec);
    const id = rec.pointerId ?? press?.pointerId ?? 1;
    if (rec.type === 'pointerdown') {
      const primary = this.isPrimary(rec, undefined);
      this.byId.delete(id);
      this.byId.set(id, { press: { ...rec, origin }, primary });
    } else if (rec.type === 'pointerup' || rec.type === 'pointercancel' ||
      (rec.type === 'pointermove' && moveEndsPress(press?.buttons, rec.buttons))) this.byId.delete(id);
  }

  /** Whether a touch or pen press is held, which a recognizer may be timing toward a long-press. */
  holdsLongPressable(): boolean {
    for (const { press } of this.byId.values()) if (canLongPress(press.pointerType ?? 'mouse')) return true;
    return false;
  }

  /** A `pointercancel` for each press still held, in the order they went down. */
  cancels(): RecordedEvent[] {
    return [...this.byId.values()].map(({ press }) => ({ ...press, type: 'pointercancel' as const, buttons: 0 }));
  }
}

/** The keys a replay holds down, by physical key. */
class HeldKeys {
  private readonly byKey = new Map<string, RecordedKey>();

  track(rec: RecordedEvent): void {
    const physical = physicalKeyOf(rec);
    if (rec.type === 'keydown') this.byKey.set(physical, rec);
    else if (rec.type === 'keyup') this.byKey.delete(physical);
  }

  /** A `keyup` for each key still down. */
  releases(): RecordedEvent[] {
    return keyReleases(this.byKey.values());
  }
}

function buildWheelEvent(rec: Extract<RecordedEvent, { clientX: number }>, shift: Shift): WheelEvent {
  return new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    composed: true,
    ...clientOf(rec, shift),
    deltaX: rec.deltaX ?? 0,
    deltaY: rec.deltaY ?? 0,
    deltaMode: rec.deltaMode ?? 0,
    ...decodeModifiers(rec),
  });
}

function buildKeyboardEvent(rec: Extract<RecordedEvent, { key: string }>): KeyboardEvent {
  return new KeyboardEvent(rec.type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    key: rec.key,
    code: rec.code ?? '',
    repeat: rec.repeat ?? false,
    ...decodeModifiers(rec),
  });
}

function buildEvent(rec: RecordedEvent, held: HeldPresses, shift: Shift, idOf: (id: number) => number): Event {
  switch (rec.type) {
    case 'pointerdown':
    case 'pointermove':
    case 'pointerup':
    case 'pointercancel':
    case 'pointerenter':
    case 'pointerleave': {
      const press = held.of(rec);
      return buildPointerEvent(rec, press, held.isPrimary(rec, press), shift, idOf(rec.pointerId ?? press?.pointerId ?? 1));
    }
    case 'contextmenu': {
      const init = {
        bubbles: true, cancelable: true, composed: true, ...clientOf(rec, shift),
        button: rec.button, buttons: rec.buttons, ...decodeModifiers(rec),
      };
      const { pointerId, pointerType } = rec;
      return pointerId !== undefined && pointerType !== undefined
        ? new PointerEvent('contextmenu', { ...init, pointerId: pointerId < 0 || pointerType === '' ? pointerId : idOf(pointerId), pointerType })
        : new MouseEvent('contextmenu', init);
    }
    case 'wheel':
      return buildWheelEvent(rec, shift);
    case 'keydown':
    case 'keyup':
      return buildKeyboardEvent(rec);
    case 'paste':
      return buildPasteEvent(rec.items);
    case 'drop':
      return buildDropEvent(rec, clientOf(rec, shift));
    case 'gesturestart':
    case 'gesturechange':
    case 'gestureend':
      return Object.assign(new Event(rec.type, { bubbles: true, cancelable: true, composed: true }), {
        ...clientOf(rec, shift), ...decodeModifiers(rec), scale: rec.scale, rotation: rec.rotation,
      });
  }
}

/** The longest idle gap a flush replay keeps when a recording is longer than the page has been open: past any
 *  double-click window or long-press hold, so a gap shortened to it still reads as a pause. */
const IDLE_GAP_MS = 2 * Math.max(DOUBLE_CLICK_MAX_MS, LONG_PRESS_MS);

/** Each event's time in a flush replay, from the first: as recorded, unless that spans `budget` ms or more, when each
 *  gap longer than {@link IDLE_GAP_MS} is shortened to it. */
export function flushTimes(events: readonly Pick<RecordedEvent, 't'>[], budget: number): number[] {
  const first = events[0]?.t ?? 0;
  const recorded = events.map((ev) => ev.t - first);
  if ((recorded.at(-1) ?? 0) < budget) return recorded;
  const out: number[] = [];
  for (let i = 0; i < events.length; i++) {
    out.push(i === 0 ? 0 : out[i - 1] + Math.min(events[i].t - events[i - 1].t, IDLE_GAP_MS));
  }
  return out;
}

/** Give `native` the `timeStamp` `stamp`, in place of the moment it was built. */
function stampEvent(native: Event, stamp: number): void {
  Object.defineProperty(native, 'timeStamp', { value: stamp, configurable: true });
}

/** Dispatch `rec`'s events in order, at recorded pace or as fast as frames allow. Resolves after the last
 *  event, or as soon as `opts.signal` aborts, having cancelled every press and released every key it still held.
 *  From before `beforeFirstEvent` until then, live input aimed at the canvas is held off it ({@link holdLiveInput}),
 *  so the replay plays over its own baseline. */
export async function replayRecording(rec: Recording, opts: ReplayOptions): Promise<void> {
  const { signal } = opts;
  if (signal?.aborted) return;
  /** The presses of the gestures in flight, so their moves replay held rather than as hovers. */
  const held = new HeldPresses();
  const releaseSurface = beginSurfaceReplay(opts.canvas);
  try {
    const release = holdLiveInput(opts.canvas);
    try {
      await play(rec, opts, held);
    } finally {
      release();
    }
  } finally {
    releaseSurface();
  }
}

async function play(rec: Recording, opts: ReplayOptions, held: HeldPresses): Promise<void> {
  const mode = opts.mode ?? 'realtime';
  const { signal } = opts;
  if (opts.beforeFirstEvent) {
    await untilAborted(opts.beforeFirstEvent(), signal);
    if (signal?.aborted) return;
  }
  let origin = rec.origin;
  const keys = new HeldKeys();
  const hover = new ReplayHover(opts.canvas);
  const idOf = replayPointerIds();
  let pinch: RecordedPinch | undefined;
  const fire = (ev: RecordedEvent, eventOrigin: Recording['origin'], stamp?: number): void => {
    const shift = shiftOf('clientX' in ev ? eventOrigin : undefined, opts.canvas);
    const native = buildEvent(ev, held, shift, idOf);
    markReplayedInput(native, opts.canvas);
    if (stamp !== undefined) stampEvent(native, stamp);
    const target = pickTarget(ev, opts.canvas, native, held.of(ev));
    held.track(ev, eventOrigin);
    keys.track(ev);
    if (ev.type === 'gesturestart' || ev.type === 'gesturechange') pinch = { ...ev, origin: eventOrigin };
    if (ev.type === 'gestureend') pinch = undefined;
    hover.track(native, target);
    if (ev.type === 'pointerenter' && native instanceof PointerEvent) {
      const over = new PointerEvent('pointerover', { ...decodeModifiers(ev), bubbles: true, composed: true,
        pointerId: native.pointerId, pointerType: native.pointerType, isPrimary: native.isPrimary,
        clientX: native.clientX, clientY: native.clientY, buttons: native.buttons });
      if (stamp !== undefined) stampEvent(over, stamp);
      markReplayedInput(over, opts.canvas);
      target.dispatchEvent(over);
    }
    if (ev.type === 'keydown' || ev.type === 'keyup' || ev.type === 'paste') takeSurfaceKeys(opts.canvas);
    dispatchRecorded(ev, opts.canvas, target, native);
  };
  // A flush replay stamps each event at its recorded spacing, ending now, so every stamp is in the past, where a
  // recognizer reads it. A recording longer than the page has been open has its idle gaps shortened, and waits out
  // whatever is still too long.
  let times: number[] = [];
  if (mode === 'flush') {
    times = flushTimes(rec.events, performance.now() - 1);
    await sleep((times.at(-1) ?? 0) + 1 - performance.now(), signal);
    if (signal?.aborted) return;
  }
  // Each wait runs to its event's recorded time from the start, so time spent in handlers does not pile up.
  const start = performance.now();
  const stampOf = (i: number, t: number): number =>
    mode === 'flush' ? start - times.at(-1)! + times[i] : Math.min(start + t, performance.now());
  let holdStart: { wall: number; recorded: number } | undefined;
  try {
    for (let i = 0; i < rec.events.length; i++) {
      const ev = rec.events[i];
      if (mode === 'realtime') await sleep(start + ev.t - performance.now(), signal);
      else if (holdStart) await sleep(holdStart.wall + ev.t - holdStart.recorded - performance.now(), signal);
      else if (i > 0) await rafTick(signal);
      if (signal?.aborted) return;
      opts.onEvent?.(ev, i);
      if (signal?.aborted) return;
      origin = ev.origin ?? origin;
      const wall = performance.now();
      fire(ev, origin, stampOf(i, ev.t));
      if (held.holdsLongPressable()) holdStart ??= { wall, recorded: ev.t };
      else holdStart = undefined;
    }
    if (rec.duration !== undefined) {
      const deadline = mode === 'realtime' ? start + rec.duration
        : holdStart && holdStart.wall + rec.duration - holdStart.recorded;
      if (deadline !== undefined) await sleep(deadline - performance.now(), signal);
    }
  } finally {
    // A replay stopped, or a recording ended, mid-gesture: let go of what it holds, or the next real press lands in it.
    for (const ev of [...held.cancels(), ...keys.releases()]) fire(ev, ev.origin);
    if (pinch) fire({ ...pinch, type: 'gestureend' }, pinch.origin);
    hover.clear();
  }
}
