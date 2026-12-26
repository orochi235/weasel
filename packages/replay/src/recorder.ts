/** DOM input recorder. Captures pointer and wheel events on the surface it is given (or the
 *  canvas's document), and keyboard events on the window of the surface's document, in the capture
 *  phase so we see them before any app handler can stopPropagation, a drag's Escape among them.
 *  Listeners are only attached between `start()` and `stop()`. It records input events, not scene edits.
 */
import { eventTaken, isNode } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import { keyRecordOf, keyReleases, menuRecordOf, pasteRecordOf, physicalKeyOf, wheelRecordOf, type RecordedKey, type Target } from './eventRecords';
import { ownerOf, pasteOwnedElsewhere } from './liveInput';
import { PointerLog } from './pointerLog';
import { KEY_TYPES, POINTER_TYPES, type PointerType, type InputRecorder, type RecordedEvent, type Recording, type RecordingBaseline, type RecordingProfile } from './recording';

export {
  decodeModifiers, MOD_ALT, MOD_ALTGRAPH, MOD_CTRL, MOD_META, MOD_SHIFT,
  type InputRecorder, type RecordedEvent, type RecordedEventFields, type RecordedPointer, type Recording,
  type RecordedGuide, type RecordedMode, type RecordedTransformMemory, type RecordingBaseline, type RecordingProfile,
  type RecordedClipboardItem, type RecordedPaste,
} from './recording';

const DOCUMENT_TYPES = ['pointermove', 'pointerup', 'pointercancel'] as const;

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

/** Where `canvas`'s top-left corner is in its window, or nothing for no canvas. */
const originOf = (canvas: Element | null): Pick<Recording, 'origin'> => {
  if (!canvas) return {};
  const { left, top } = canvas.getBoundingClientRect();
  return { origin: { left, top } };
};

function captureOrigin(rec: RecordedEvent, canvas: () => Element | null, previous: Recording['origin']): Recording['origin'] {
  if (rec.type === 'keydown' || rec.type === 'keyup' || rec.type === 'paste') return previous;
  const current = originOf(canvas()).origin;
  if (!current || (current.left === previous?.left && current.top === previous?.top)) return previous;
  rec.origin = current;
  return current;
}

const viewportNow = (view?: Window | null): Recording['viewport'] => ({
  width: view?.innerWidth ?? 0,
  height: view?.innerHeight ?? 0,
});

/** Chords typed in a text field, recorded before the dispatcher decides on them: each stays if a binding handled
 *  it and is handed to `drop` otherwise. */
function createFieldChords(drop: (rec: RecordedEvent, addedKey: string | undefined) => void) {
  const undecided: Array<{ rec: RecordedEvent; e: KeyboardEvent; addedKey: string | undefined }> = [];
  return {
    add(rec: RecordedEvent, e: KeyboardEvent, addedKey: string | undefined): void { undecided.push({ rec, e, addedKey }); },
    /** Settles each chord whose dispatch has ended, or with `all` every one. */
    decide(all: boolean): void {
      for (let i = undecided.length - 1; i >= 0; i--) {
        const { rec, e, addedKey } = undecided[i];
        if (!all && e.eventPhase !== Event.NONE) continue;
        undecided.splice(i, 1);
        if (!eventTaken(e)) drop(rec, addedKey);
      }
    },
  };
}

function captureKeys(
  add: (rec: RecordedEvent) => void,
  drop: (rec: RecordedEvent) => void,
  now: () => number,
  classifyTarget: (target: EventTarget | null) => Target,
  canvas: () => Element | null,
  skipKey?: (e: KeyboardEvent) => boolean,
) {
  /** The physical keys whose press was recorded and not yet released: their release is recorded wherever it lands. */
  const keysDown = new Map<string, RecordedKey>();
  const chords = createFieldChords((rec, addedKey) => {
    drop(rec);
    if (addedKey !== undefined) keysDown.delete(addedKey);
  });
  const listenKey = (type: 'keydown' | 'keyup') => (e: Event): void => {
    chords.decide(false);
    const ke = e as KeyboardEvent;
    const physical = physicalKeyOf(ke);
    const releasing = type === 'keyup' && keysDown.delete(physical);
    const owner = releasing ? 'page' : skipKey?.(ke) ? null : ownerOf(ke, canvas());
    if (owner === null || owner === 'focus' || (owner === 'binding' && type === 'keyup')) return;
    const addedKey = type === 'keydown' && !keysDown.has(physical) ? physical : undefined;
    const rec = keyRecordOf(type, ke, now(), classifyTarget(ke.target));
    if (addedKey !== undefined) keysDown.set(addedKey, rec);
    if (owner === 'binding') chords.add(rec, ke, addedKey);
    add(rec);
  };
  return {
    listenKey,
    decide: chords.decide,
    clear: () => keysDown.clear(),
    releases: () => keyReleases(keysDown.values()),
  };
}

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
  let origin: Pick<Recording, 'origin'> = {};
  let lastOrigin: Recording['origin'];
  /** The document of the surface recorded, which may be a frame's. */
  let doc: Document = document;

  const classifyTarget = (target: EventTarget | null): Target => {
    const c = opts.canvas();
    if (c && target === c) return 'canvas';
    if (target === doc) return 'document';
    return 'other';
  };
  const now = (): number => clock() - startTime;
  const changed = createEmitter();
  /** Pastes recorded before the dispatcher decides on them: each stays if a binding took it, its default prevented,
   *  so a recording never keeps clipboard content the canvas did not use. */
  const pastes: { rec: RecordedEvent; e: Event }[] = [];
  const decidePastes = (all: boolean): void => {
    for (let i = pastes.length - 1; i >= 0; i--) {
      const { rec, e } = pastes[i];
      if (!all && e.eventPhase !== Event.NONE) continue;
      pastes.splice(i, 1);
      if (e.defaultPrevented) continue;
      const at = events.indexOf(rec);
      if (at >= 0) events.splice(at, 1);
      changed.emit();
    }
  };
  const add = (rec: RecordedEvent): void => {
    keys.decide(false);
    decidePastes(false);
    lastOrigin = captureOrigin(rec, opts.canvas, lastOrigin);
    events.push(rec);
    changed.emit();
  };

  const pointers = new PointerLog(add);
  const handlePointer = (type: PointerType) => (e: Event): void => {
    const pe = e as PointerEvent;
    if (type === 'pointermove') pointers.move(pe, now(), classifyTarget(pe.target));
    else if (type === 'pointerleave') {
      if (pe.target === opts.canvas()) pointers.leave(pe, now());
    } else pointers.press(type, pe, now(), classifyTarget(pe.target));
  };
  const handleDocumentPointer = (type: 'pointermove' | 'pointerup' | 'pointercancel') => (e: Event): void => {
    pointers.documentEvent(type, e as PointerEvent, now(), classifyTarget(e.target));
  };
  const handleBlur = (e: Event): void => {
    if (e.target !== doc.defaultView) return;
    keys.decide(true);
    decidePastes(true);
    const t = now();
    const releases = keys.releases();
    keys.clear();
    pointers.cancelAll(t);
    for (const release of releases) {
      if (!unlisten) break;
      add({ ...release, t });
    }
  };
  const handlePaste = (e: Event): void => {
    if (pasteOwnedElsewhere(e, opts.canvas())) return;
    const rec = pasteRecordOf(e as ClipboardEvent, now(), classifyTarget(e.target));
    if (!rec) return;
    add(rec);
    pastes.push({ rec, e });
  };
  const handleWheel = (e: Event): void => {
    add(wheelRecordOf(e as WheelEvent, now(), classifyTarget(e.target)));
  };
  const keys = captureKeys(add, (rec) => {
    const at = events.indexOf(rec);
    if (at >= 0) events.splice(at, 1);
  }, now, classifyTarget, opts.canvas, opts.skipKey);

  return {
    isRecording() {
      return unlisten !== null;
    },
    start(startOpts) {
      if (unlisten) return;
      events = [];
      pastes.length = 0;
      profile = startOpts?.profile ?? 'gesture-only';
      pointers.reset(profile, startOpts?.throttleMs ?? 16);
      startedAt = new Date().toISOString();
      origin = originOf(opts.canvas());
      lastOrigin = origin.origin;
      scene = startOpts?.snapshotScene?.() ?? null;
      const surface = opts.surface?.() ?? opts.canvas()?.ownerDocument ?? document;
      doc = documentOf(surface);
      viewport = viewportNow(doc.defaultView);
      startTime = clock();
      unlisten = listen([
        ...POINTER_TYPES.map((type) => ({ on: surface, type, fn: handlePointer(type) })),
        { on: surface, type: 'wheel', fn: handleWheel },
        { on: surface, type: 'contextmenu', fn: (e) => add(menuRecordOf(e as MouseEvent, now(), classifyTarget(e.target))) },
        ...(surface === doc ? [] : DOCUMENT_TYPES.map((type) => ({ on: doc, type, fn: handleDocumentPointer(type) }))),
        ...KEY_TYPES.map((type) => ({ on: doc.defaultView ?? doc, type, fn: keys.listenKey(type) })),
        { on: doc.defaultView ?? doc, type: 'paste', fn: handlePaste },
        ...(doc.defaultView ? [{ on: doc.defaultView, type: 'blur' as const, fn: handleBlur }] : []),
      ]);
      changed.emit();
    },
    stop() {
      if (!unlisten) return { version: 1, startedAt: new Date().toISOString(), viewport: viewportNow(doc.defaultView), scene: null, events: [] };
      unlisten();
      unlisten = null;
      keys.decide(true);
      decidePastes(true);
      pointers.clear();
      keys.clear();
      const out: Recording<TView> = { version: 1, startedAt, profile, viewport, ...origin, scene, events };
      scene = null;
      events = [];
      changed.emit();
      return out;
    },
    eventCount: () => events.length,
    subscribe: changed.subscribe,
  };
}
