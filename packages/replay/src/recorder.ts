/** DOM input recorder. Captures pointer and wheel events on the surface it is given (or the
 *  canvas's document), and keyboard events on the window of the surface's document, in the capture
 *  phase so we see them before any app handler can stopPropagation, a drag's Escape among them.
 *  Listeners are only attached between `start()` and `stop()`. It records input events, not scene edits.
 */
import { focusedControlOwnsKey, isEditableTarget, isElement, isNode } from '@weasel-js/gestures';
import { keyRecordOf, moveRecordOf, pressRecordOf, wheelRecordOf, type Target } from './eventRecords';
import { MoveSampler } from './moveSampler';
import type { InputRecorder, RecordedEvent, Recording, RecordingBaseline, RecordingProfile } from './recording';

export {
  decodeModifiers, MOD_ALT, MOD_CTRL, MOD_META, MOD_SHIFT,
  type InputRecorder, type RecordedEvent, type Recording, type RecordingBaseline, type RecordingProfile,
} from './recording';

const POINTER_TYPES = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const KEY_TYPES = ['keydown', 'keyup'] as const;

/** Whether `e` belongs to what it was typed on rather than to the page, by the rules the gesture
 *  dispatcher uses to ignore it: a text field, a menu, or a control the key activates. */
function ownedByFocus(e: KeyboardEvent): boolean {
  if (isEditableTarget(e.target) || focusedControlOwnsKey(e)) return true;
  return isElement(e.target) && e.target.closest('[role="menu"]') !== null;
}

/** The document `surface` belongs to: itself, or the one owning it. */
function documentOf(surface: EventTarget): Document {
  if (!isNode(surface)) return document;
  return surface.nodeType === Node.DOCUMENT_NODE ? (surface as Document) : (surface.ownerDocument ?? document);
}

interface CaptureBinding {
  on: EventTarget;
  type: RecordedEvent['type'] | 'blur';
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

/** An input recorder hearing pointer and wheel input on `opts.surface` (or the canvas's document) and keys on that document's window. */
export function createInputRecorder<TView = unknown>(opts: {
  /** The element recorded events are classified against as `target: 'canvas'`. */
  canvas: () => Element | null;
  /** Where pointer and wheel input is heard. Defaults to the canvas's document; given the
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
  /** The document of the surface recorded, which may be a frame's. */
  let doc: Document = document;

  const classifyTarget = (target: EventTarget | null): Target => {
    const c = opts.canvas();
    if (c && target === c) return 'canvas';
    if (target === doc) return 'document';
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
      events.push(moveRecordOf(pe, t, classifyTarget(pe.target), { latest: moves.latest(), held: moves.held.has(pe.pointerId), chord }));
      return;
    }
    recordPress(pressRecordOf(type, pe, now(), classifyTarget(pe.target)));
  };
  /** The recorded press of each pointer still held. */
  const presses = new Map<number, RecordedEvent>();
  const recordPress = (rec: RecordedEvent): void => {
    const id = rec.pointerId ?? 1;
    moves.track(rec.type, id, rec.buttons ?? 0);
    if (rec.type === 'pointerdown') presses.set(id, rec);
    else presses.delete(id);
    events.push(rec);
  };
  // As a live drag cancels when its window loses focus, so replay ends the gesture there rather than at a later release.
  const handleBlur = (e: Event): void => {
    if (e.target !== doc.defaultView) return;
    const t = now();
    for (const press of [...presses.values()]) recordPress({ ...press, type: 'pointercancel', t, buttons: 0 });
  };
  const handleWheel = (e: Event): void => {
    events.push(wheelRecordOf(e as WheelEvent, now(), classifyTarget(e.target)));
  };
  /** The physical keys whose press was recorded and not yet released: their release is recorded wherever it lands. */
  const keysDown = new Set<string>();
  const handleKey = (type: 'keydown' | 'keyup') => (e: Event): void => {
    const ke = e as KeyboardEvent;
    const physical = ke.code || ke.key;
    const releasing = type === 'keyup' && keysDown.delete(physical);
    if (!releasing && (opts.skipKey?.(ke) || ownedByFocus(ke))) return;
    if (type === 'keydown') keysDown.add(physical);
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
      const surface = opts.surface?.() ?? opts.canvas()?.ownerDocument ?? document;
      doc = documentOf(surface);
      startTime = clock();
      unlisten = listen([
        ...POINTER_TYPES.map((type) => ({ on: surface, type, fn: handlePointer(type) })),
        { on: surface, type: 'wheel', fn: handleWheel },
        ...KEY_TYPES.map((type) => ({ on: doc.defaultView ?? doc, type, fn: handleKey(type) })),
        ...(doc.defaultView ? [{ on: doc.defaultView, type: 'blur' as const, fn: handleBlur }] : []),
      ]);
    },
    stop() {
      if (!unlisten) return { version: 1, startedAt: new Date().toISOString(), viewport: viewportNow(), scene: null, events: [] };
      unlisten();
      unlisten = null;
      moves.clear();
      keysDown.clear();
      presses.clear();
      const out: Recording<TView> = { version: 1, startedAt, profile, viewport, scene, events };
      scene = null;
      events = [];
      return out;
    },
  };
}
