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

import { canLongPress, DOUBLE_CLICK_MAX_MS, LONG_PRESS_MS } from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';
import { moveEndsPress } from './moveSampler';
import { keyReleases, physicalKeyOf, type RecordedKey } from './eventRecords';
import { holdLiveInput } from './liveInput';
import { decodeModifiers, type RecordedClipboardItem, type Recording, type RecordedEvent } from './recorder';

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

function pickTarget(rec: RecordedEvent, canvas: Element): EventTarget {
  if (rec.target === 'document') return canvas.ownerDocument;
  // 'canvas' and 'other' both route to the canvas — 'other' may have come
  // from an element the recorder couldn't classify (e.g. a sidebar button),
  // but the canvas is a safe fallback since synthesized events bubble.
  return canvas;
}

/**
 * A recorded move leaves out the fields its press already carries; `press` supplies them.
 * `primary` is whether the event's pointer is its type's primary one.
 */
function buildPointerEvent(rec: Extract<RecordedEvent, { clientX: number }>, press: RecordedEvent | undefined, primary: boolean, shift: Shift): PointerEvent {
  const from = rec.type === 'pointermove' && press ? press : rec;
  return new PointerEvent(rec.type, {
    bubbles: rec.type !== 'pointerleave',
    cancelable: rec.type !== 'pointerleave',
    composed: rec.type !== 'pointerleave',
    ...clientOf(rec, shift),
    // A move changes no button unless it says which: -1, as a live one reports.
    button: rec.button ?? (rec.type === 'pointermove' ? -1 : 0),
    buttons: rec.buttons ?? from.buttons ?? 0,
    ...decodeModifiers(rec),
    pointerType: from.pointerType ?? 'mouse',
    pointerId: rec.pointerId ?? from.pointerId ?? 1,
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
    return rec.type === 'pointermove' ? [...this.byId.values()].at(-1)?.press : undefined;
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

  /** Whether the replay holds `pointerId` down. */
  holds(pointerId: number): boolean {
    return this.byId.has(pointerId);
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

/** The clipboard a replayed paste carries: a `DataTransfer` holding `items`, or where there is none (jsdom), a
 *  stand-in that answers the same reads. */
function clipboardOf(items: readonly RecordedClipboardItem[]): DataTransfer {
  const strings = items.filter((i) => i.kind === 'string');
  const files = items.flatMap((i) => (i.kind === 'file' ? [fileOf(i)] : []));
  if (typeof DataTransfer === 'function') {
    const dt = new DataTransfer();
    for (const { type, data } of strings) dt.setData(type, data);
    for (const file of files) dt.items.add(file);
    return dt;
  }
  const types = [...strings.map((s) => s.type), ...(files.length ? ['Files'] : [])];
  return {
    types, files, getData: (type: string) => strings.find((s) => s.type === type)?.data ?? '',
  } as unknown as DataTransfer;
}

/** A recorded file as a `File`, which a recording loaded from disk already holds. */
function fileOf(item: Extract<RecordedClipboardItem, { kind: 'file' }>): File {
  return item.file instanceof File ? item.file : new File([item.file], item.name, { type: item.type });
}

/** A paste carrying `items`, bubbling and cancelable as a live one is. */
function buildPasteEvent(items: readonly RecordedClipboardItem[]): Event {
  const clipboardData = clipboardOf(items);
  // Where there is no DataTransfer (jsdom), the event cannot be handed the stand-in in its init.
  if (typeof ClipboardEvent === 'function' && typeof DataTransfer === 'function') {
    const e = new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true, clipboardData });
    // A browser that ignores the init's clipboard still reads the one given.
    if (e.clipboardData === clipboardData || e.clipboardData?.types.length) return e;
    Object.defineProperty(e, 'clipboardData', { value: clipboardData, configurable: true });
    return e;
  }
  const e = new Event('paste', { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(e, 'clipboardData', { value: clipboardData, configurable: true });
  return e;
}

function buildEvent(rec: RecordedEvent, held: HeldPresses, shift: Shift): Event {
  switch (rec.type) {
    case 'pointerdown':
    case 'pointermove':
    case 'pointerup':
    case 'pointercancel':
    case 'pointerleave': {
      const press = held.of(rec);
      return buildPointerEvent(rec, press, held.isPrimary(rec, press), shift);
    }
    case 'contextmenu':
      return new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, composed: true, ...clientOf(rec, shift),
        button: rec.button, buttons: rec.buttons, ...decodeModifiers(rec),
      });
    case 'wheel':
      return buildWheelEvent(rec, shift);
    case 'keydown':
    case 'keyup':
      return buildKeyboardEvent(rec);
    case 'paste':
      return buildPasteEvent(rec.items);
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

/** End whatever live gesture and held key the canvas's window is in the middle of, as a window losing focus does: a
 *  press held as the replay starts would otherwise stay a gesture under the replayed input. */
function endLiveInput(canvas: Element): void {
  const win = canvas.ownerDocument.defaultView;
  if (win) win.dispatchEvent(new FocusEvent('blur'));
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
  const hold = holdLiveInput(opts.canvas, (id) => held.holds(id));
  try {
    endLiveInput(opts.canvas);
    await play(rec, opts, held, hold.replaying);
  } finally {
    hold.release();
  }
}

/** {@link replayRecording}'s run, with live input held, dispatching each event through `replaying`. */
async function play(
  rec: Recording, opts: ReplayOptions, held: HeldPresses, replaying: (dispatch: () => void) => void,
): Promise<void> {
  const mode = opts.mode ?? 'realtime';
  const { signal } = opts;
  if (opts.beforeFirstEvent) {
    await untilAborted(opts.beforeFirstEvent(), signal);
    if (signal?.aborted) return;
  }
  let origin = rec.origin;
  const keys = new HeldKeys();
  const fire = (ev: RecordedEvent, eventOrigin: Recording['origin'], stamp?: number): void => {
    const shift = shiftOf('clientX' in ev ? eventOrigin : undefined, opts.canvas);
    const native = buildEvent(ev, held, shift);
    if (stamp !== undefined) stampEvent(native, stamp);
    held.track(ev, eventOrigin);
    keys.track(ev);
    replaying(() => pickTarget(ev, opts.canvas).dispatchEvent(native));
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
  const stampOf = (i: number): number | undefined => (mode === 'flush' ? start - times.at(-1)! + times[i] : undefined);
  try {
    for (let i = 0; i < rec.events.length; i++) {
      const ev = rec.events[i];
      if (mode === 'realtime') await sleep(ev.t - (performance.now() - start), signal);
      // A touch or pen held toward a long-press is timed in real time, so its recorded gaps are waited out.
      else if (i > 0 && held.holdsLongPressable()) await Promise.all([rafTick(signal), sleep(times[i] - times[i - 1], signal)]);
      else if (i > 0) await rafTick(signal);
      if (signal?.aborted) return;
      opts.onEvent?.(ev, i);
      if (signal?.aborted) return;
      origin = ev.origin ?? origin;
      fire(ev, origin, stampOf(i));
    }
  } finally {
    // A replay stopped, or a recording ended, mid-gesture: let go of what it holds, or the next real press lands in it.
    for (const ev of [...held.cancels(), ...keys.releases()]) fire(ev, ev.origin);
  }
}
