/** DOM input recorder. Captures pointer and wheel events on the surface it is given
 *  (or on `document`), and keyboard events on `document`, in the capture phase so we see them
 *  before any app handler can stopPropagation. Listeners are only attached between `start()`
 *  and `stop()`. It records input events, not scene edits.
 */
import { focusedControlOwnsKey, isEditableTarget } from '@weasel-js/gestures';

/** Self-contained baseline captured at `start()` time so replay can restore
 *  the scene and the camera before firing the first recorded event. `TView` is
 *  whatever the host's camera is; the recorder never reads it. */
export interface RecordingBaseline<TView = unknown> {
  version: 2;
  /** The scene in a form that survives `JSON.stringify`, such as `scene.toJSON()`
   *  through the replacer persistence uses. */
  scene: unknown;
  view: TView;
}

/** How aggressively the recorder samples pointermove. Other event types are always captured.
 *
 *  - `gesture-only` (default) — pointermove only between pointerdown and the matching
 *    pointerup/pointercancel.
 *  - `full` — every pointermove, including idle drift. Use for replaying hover behaviors.
 *  - `events-only` — no pointermove at all; loses gesture trajectory. */
export type RecordingProfile = 'gesture-only' | 'full' | 'events-only';

/** Bitmask values used in `RecordedEvent.m`. OR together; absent / zero
 *  means no modifiers were held when the event fired. */
export const MOD_ALT = 1;
/** Ctrl held, in `RecordedEvent.m`. */
export const MOD_CTRL = 2;
/** Meta (Cmd) held, in `RecordedEvent.m`. */
export const MOD_META = 4;
/** Shift held, in `RecordedEvent.m`. */
export const MOD_SHIFT = 8;

/** One input event as recorded: its type, its time since `start()`, and the fields replay needs to fire it again. */
export interface RecordedEvent {
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'wheel' | 'keydown' | 'keyup';
  /** Milliseconds since `start()`. Monotonic; first event is near 0. */
  t: number;
  clientX?: number;
  clientY?: number;
  button?: number;
  buttons?: number;
  key?: string;
  /** `KeyboardEvent.code`, the physical key; a binding may match it where `key` differs (Option+0 on macOS). */
  code?: string;
  /** Set on an auto-repeated keydown; omitted otherwise. */
  repeat?: boolean;
  deltaX?: number;
  deltaY?: number;
  /** A wheel's `WheelEvent.deltaMode` (1 lines, 2 pages); omitted for pixels. */
  deltaMode?: number;
  /** Modifier bitmask: `MOD_ALT | MOD_CTRL | MOD_META | MOD_SHIFT`. Omitted when no
   *  modifiers were held. */
  m?: number;
  /** @deprecated Use `m` (bitmask). Retained for forward-compat with
   *  pre-bitmask recordings. */
  altKey?: boolean;
  /** @deprecated Use `m` (bitmask). */
  ctrlKey?: boolean;
  /** @deprecated Use `m` (bitmask). */
  metaKey?: boolean;
  /** @deprecated Use `m` (bitmask). */
  shiftKey?: boolean;
  pointerType?: string;
  pointerId?: number;
  /** A pen's `pressure`, `tiltX`, `tiltY` and `twist`, on its presses and moves; omitted for other pointers. */
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  twist?: number;
  /** EventTargets aren't serializable, so the target is classified: the canvas element, the
   *  document, or "other" (replay falls back to the canvas). */
  target: 'canvas' | 'document' | 'other';
}

/** A `RecordedEvent`'s modifier state as the four flags the DOM event constructors expect.
 *  Falls back to the deprecated boolean fields so legacy recordings still replay. */
export function decodeModifiers(rec: Pick<RecordedEvent, 'm' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
} {
  if (typeof rec.m === 'number') {
    return {
      altKey: (rec.m & MOD_ALT) !== 0,
      ctrlKey: (rec.m & MOD_CTRL) !== 0,
      metaKey: (rec.m & MOD_META) !== 0,
      shiftKey: (rec.m & MOD_SHIFT) !== 0,
    };
  }
  return {
    altKey: !!rec.altKey,
    ctrlKey: !!rec.ctrlKey,
    metaKey: !!rec.metaKey,
    shiftKey: !!rec.shiftKey,
  };
}

/** A finished recording: the baseline to restore, then the events to fire, as `InputRecorder.stop` returns it. */
export interface Recording<TView = unknown> {
  version: 1;
  /** ISO timestamp; useful when looking at a saved file. Not used by replay. */
  startedAt: string;
  /** Profile this recording was captured with. Metadata only: replay treats them all
   *  identically. */
  profile?: RecordingProfile;
  /** Viewport size at record time. Replay can sanity-check that coordinates
   *  are within plausible range against the current viewport. */
  viewport: { width: number; height: number };
  /** Baseline scene captured at `start()`, for replay to restore before the first event.
   *  Null if the caller didn't pass a snapshot fn. */
  scene: RecordingBaseline<TView> | null;
  events: RecordedEvent[];
}

/** Records DOM input between `start()` and `stop()`. Make one with {@link createInputRecorder}. */
export interface InputRecorder<TView = unknown> {
  start(opts?: {
    snapshotScene?: () => RecordingBaseline<TView> | null;
    /** Sampling strategy; default `'gesture-only'`. See `RecordingProfile`. */
    profile?: RecordingProfile;
    /** Minimum spacing in ms between captured pointermove events. Default 16 (≈60Hz); `0`
     *  records every move. The first pointermove inside a gesture is always captured. */
    throttleMs?: number;
  }): void;
  stop(): Recording<TView>;
  isRecording(): boolean;
}

const POINTER_TYPES = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const KEY_TYPES = ['keydown', 'keyup'] as const;

type Target = RecordedEvent['target'];

/** Whether `e` belongs to what it was typed on rather than to the page, by the rules the gesture
 *  dispatcher uses to ignore it: a text field, a menu, or a control the key activates. */
function ownedByFocus(e: KeyboardEvent): boolean {
  if (isEditableTarget(e.target) || focusedControlOwnsKey(e)) return true;
  return e.target instanceof Element && e.target.closest('[role="menu"]') !== null;
}

/** `e`'s modifiers as the `m` bitmask; an empty object when none is held, so the spread
 *  omits the field entirely (no `:0` in the JSON). */
function modifiersOf(e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): { m?: number } {
  const m =
    (e.altKey ? MOD_ALT : 0) |
    (e.ctrlKey ? MOD_CTRL : 0) |
    (e.metaKey ? MOD_META : 0) |
    (e.shiftKey ? MOD_SHIFT : 0);
  return m === 0 ? {} : { m };
}

/** A pen's stylus state, which a pressure-sensitive stroke reads; nothing for other pointers. */
function penOf(pe: PointerEvent): Pick<RecordedEvent, 'pressure' | 'tiltX' | 'tiltY' | 'twist'> {
  if (pe.pointerType !== 'pen') return {};
  return { pressure: pe.pressure, tiltX: pe.tiltX, tiltY: pe.tiltY, twist: pe.twist };
}

/** A press, release or cancel, with everything a replay needs to rebuild it. */
function pressRecordOf(type: RecordedEvent['type'], pe: PointerEvent, t: number, target: Target): RecordedEvent {
  return {
    type,
    t,
    clientX: pe.clientX,
    clientY: pe.clientY,
    button: pe.button,
    buttons: pe.buttons,
    ...modifiersOf(pe),
    pointerType: pe.pointerType,
    pointerId: pe.pointerId,
    ...penOf(pe),
    target,
  };
}

/** A move. `pointerType` doesn't change from the matching pointerdown, and `button`/`buttons`
 *  only when another button is pressed or released mid-drag, so a move carries them only then
 *  (`chord`) and replay otherwise takes them from the press. `pointerId` names that press unless
 *  it is `latest`, the latest one held, which replay assumes when it is absent. */
function moveRecordOf(pe: PointerEvent, t: number, target: Target, latest: number | undefined, chord: boolean): RecordedEvent {
  return {
    type: 'pointermove',
    t,
    clientX: pe.clientX,
    clientY: pe.clientY,
    ...(chord ? { button: pe.button, buttons: pe.buttons } : {}),
    ...modifiersOf(pe),
    ...penOf(pe),
    ...(latest !== undefined && latest !== pe.pointerId ? { pointerId: pe.pointerId } : {}),
    target,
  };
}

function wheelRecordOf(we: WheelEvent, t: number, target: Target): RecordedEvent {
  return {
    type: 'wheel',
    t,
    clientX: we.clientX,
    clientY: we.clientY,
    deltaX: we.deltaX,
    deltaY: we.deltaY,
    ...(we.deltaMode ? { deltaMode: we.deltaMode } : {}),
    ...modifiersOf(we),
    target,
  };
}

function keyRecordOf(type: 'keydown' | 'keyup', ke: KeyboardEvent, t: number, target: Target): RecordedEvent {
  return {
    type,
    t,
    key: ke.key,
    ...(ke.code ? { code: ke.code } : {}),
    ...(ke.repeat ? { repeat: true } : {}),
    ...modifiersOf(ke),
    target,
  };
}

/** Which pointer moves a recording keeps, by profile, held presses and the throttle. */
class MoveSampler {
  /** Pointers with an active pointerdown that hasn't seen its matching up/cancel yet, each with
   *  the `buttons` of its press and of its latest kept move. */
  readonly held = new Map<number, { press: number; last: number }>();
  /** `t` of each pointer's most recently kept move. A pointer with none, as after its press,
   *  has its next move let through unconditionally. */
  private readonly lastMoveT = new Map<number, number>();

  constructor(private profile: RecordingProfile = 'gesture-only', private throttleMs = 16) {}

  reset(profile: RecordingProfile, throttleMs: number): void {
    this.profile = profile;
    this.throttleMs = throttleMs;
    this.held.clear();
    this.lastMoveT.clear();
  }

  /** Whether a move of `pointerId` at `t` is kept; a kept move restarts that pointer's throttle. */
  keeps(pointerId: number, t: number): boolean {
    if (this.profile === 'events-only') return false;
    if (this.profile === 'gesture-only' && this.held.size === 0) return false;
    if (this.throttleMs > 0 && t - (this.lastMoveT.get(pointerId) ?? -Infinity) < this.throttleMs) return false;
    this.lastMoveT.set(pointerId, t);
    return true;
  }

  /** Whether a held pointer's move at `t` pressed or released a button, which is kept in every
   *  profile and past the throttle, like a press; it restarts that pointer's throttle. */
  changesButtons(pointerId: number, t: number, buttons: number): boolean {
    const hold = this.held.get(pointerId);
    if (!hold || hold.last === buttons) return false;
    hold.last = buttons;
    this.lastMoveT.set(pointerId, t);
    return true;
  }

  /** Whether a held pointer's `buttons` differ from its press's. */
  differsFromPress(pointerId: number, buttons: number): boolean {
    return (this.held.get(pointerId)?.press ?? 0) !== buttons;
  }

  /** Track a press or release. The first move of every new gesture is let through, since
   *  threshold-crossing info is the most replay-relevant move. */
  track(type: RecordedEvent['type'], pointerId: number, buttons: number): void {
    if (type === 'pointerdown') {
      this.held.set(pointerId, { press: buttons, last: buttons });
      this.lastMoveT.delete(pointerId);
    }
    if (type === 'pointerup' || type === 'pointercancel') this.held.delete(pointerId);
  }

  /** The latest pointer still held. */
  latest(): number | undefined {
    return [...this.held.keys()].at(-1);
  }
}

interface CaptureBinding {
  on: EventTarget;
  type: RecordedEvent['type'];
  fn: (e: Event) => void;
}

/** Add `bindings` in the capture phase, non-passive, so they see events before app handlers,
 *  including ones that might preventDefault. Returns the removal. */
function listen(bindings: readonly CaptureBinding[]): () => void {
  for (const { on, type, fn } of bindings) on.addEventListener(type, fn, { capture: true, passive: false });
  return () => {
    for (const { on, type, fn } of bindings) on.removeEventListener(type, fn, { capture: true } as EventListenerOptions);
  };
}

const viewportNow = (): Recording['viewport'] => ({
  width: typeof window !== 'undefined' ? window.innerWidth : 0,
  height: typeof window !== 'undefined' ? window.innerHeight : 0,
});

/** An input recorder hearing pointer and wheel input on `opts.surface` (or `document`) and keys on `document`. */
export function createInputRecorder<TView = unknown>(opts: {
  /** The element recorded events are classified against as `target: 'canvas'`. */
  canvas: () => Element | null;
  /** Where pointer and wheel input is heard. Defaults to `document`; given the
   *  canvas, a press on the app's own chrome is not part of the recording. */
  surface?: () => EventTarget | null;
  /** A key the host handles itself, such as the one that stops the recording. */
  skipKey?: (e: KeyboardEvent) => boolean;
  /** Monotonic millisecond clock; defaults to `performance.now`. Injecting one
   *  lets tests drive the pointermove throttle without racing wall time. */
  clock?: () => number;
}): InputRecorder<TView> {
  const clock = opts.clock ?? (() => performance.now());
  let unlisten: (() => void) | null = null;
  let startTime = 0;
  let events: RecordedEvent[] = [];
  let scene: RecordingBaseline<TView> | null = null;
  let startedAt = '';
  let profile: RecordingProfile = 'gesture-only';
  let viewport = { width: 0, height: 0 };
  const moves = new MoveSampler();

  const classifyTarget = (target: EventTarget | null): Target => {
    const c = opts.canvas();
    if (c && target === c) return 'canvas';
    if (target === document) return 'document';
    return 'other';
  };
  const now = (): number => clock() - startTime;

  const handlePointer = (type: RecordedEvent['type']) => (e: Event): void => {
    const pe = e as PointerEvent;
    if (type === 'pointermove') {
      const t = now();
      const changed = moves.changesButtons(pe.pointerId, t, pe.buttons);
      if (!changed && !moves.keeps(pe.pointerId, t)) return;
      const chord = changed || moves.differsFromPress(pe.pointerId, pe.buttons);
      events.push(moveRecordOf(pe, t, classifyTarget(pe.target), moves.latest(), chord));
      return;
    }
    moves.track(type, pe.pointerId, pe.buttons);
    events.push(pressRecordOf(type, pe, now(), classifyTarget(pe.target)));
  };
  const handleWheel = (e: Event): void => {
    events.push(wheelRecordOf(e as WheelEvent, now(), classifyTarget(e.target)));
  };
  const handleKey = (type: 'keydown' | 'keyup') => (e: Event): void => {
    const ke = e as KeyboardEvent;
    if (opts.skipKey?.(ke) || ownedByFocus(ke)) return;
    events.push(keyRecordOf(type, ke, now(), classifyTarget(ke.target)));
  };


  return {
    isRecording() {
      return unlisten !== null;
    },
    start(startOpts) {
      if (unlisten) return;
      events = [];
      profile = startOpts?.profile ?? 'gesture-only';
      moves.reset(profile, startOpts?.throttleMs ?? 16);
      startedAt = new Date().toISOString();
      viewport = viewportNow();
      scene = startOpts?.snapshotScene?.() ?? null;
      const surface = opts.surface?.() ?? document;
      startTime = clock();
      unlisten = listen([
        ...POINTER_TYPES.map((type) => ({ on: surface, type, fn: handlePointer(type) })),
        { on: surface, type: 'wheel', fn: handleWheel },
        ...KEY_TYPES.map((type) => ({ on: document, type, fn: handleKey(type) })),
      ]);
    },
    stop() {
      if (!unlisten) return { version: 1, startedAt: new Date().toISOString(), viewport: viewportNow(), scene: null, events: [] };
      unlisten();
      unlisten = null;
      moves.held.clear();
      const out: Recording<TView> = { version: 1, startedAt, profile, viewport, scene, events };
      scene = null;
      events = [];
      return out;
    },
  };
}
