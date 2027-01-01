/** DOM input recorder. Captures pointer and wheel events on the surface it is given (or the
 *  canvas's document), and keyboard events on the window of the surface's document, in the capture
 *  phase so we see them before any app handler can stopPropagation, a drag's Escape among them.
 *  Listeners are only attached between `start()` and `stop()`. It records input events, not scene edits. What is typed
 *  in the canvas's text editor is kept as the text the edit holds after each change, not as keys.
 */
import { documentOf, eventTaken, isEditableTarget, isNode } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import { observeSurfaceText, surfaceTextEditor, type SurfaceTextEntry } from '@weasel-js/routing';
import { dropRecordOf, keyRecordOf, keyReleases, menuRecordOf, pasteRecordOf, physicalKeyOf, pinchRecordOf, wheelRecordOf, type RecordedKey, type Target } from './eventRecords';
import { ownerOf, pasteOwnedElsewhere } from './liveInput';
import { PointerLog } from './pointerLog';
import { KEY_TYPES, PINCH_TYPES, POINTER_TYPES, type PointerType, type InputRecorder, type RecordedEvent, type Recording, type RecordingBaseline, type RecordingProfile } from './recording';

export {
  decodeModifiers, MOD_ALT, MOD_ALTGRAPH, MOD_CTRL, MOD_META, MOD_SHIFT,
  type InputRecorder, type RecordedEvent, type RecordedEventFields, type RecordedPointer, type Recording,
  type RecordedGuide, type RecordedMode, type RecordedTransformMemory, type RecordingBaseline, type RecordingProfile,
  type RecordedClipboardItem, type RecordedDrop, type RecordedPaste, type RecordedPinch, type RecordedText,
} from './recording';

const DOCUMENT_TYPES = ['pointermove', 'pointerup', 'pointercancel'] as const;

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

function writeOriginChanges(events: RecordedEvent[], previous: Recording['origin']): void {
  for (const event of events) {
    const current = event.origin;
    if (!current) continue;
    if (current.left === previous?.left && current.top === previous?.top) delete event.origin;
    previous = current;
  }
}

const viewportNow = (view?: Window | null): Recording['viewport'] => ({
  width: view?.innerWidth ?? 0,
  height: view?.innerHeight ?? 0,
});

function captureKeys(
  add: (rec: RecordedEvent) => void,
  provision: (rec: RecordedEvent, e: Event, accept: () => boolean, undo?: () => void) => void,
  settle: () => boolean,
  notify: () => void,
  beforeKey: (t: number) => void,
  now: () => number,
  classifyTarget: (target: EventTarget | null) => Target,
  canvas: () => Element | null,
  skipKey?: (e: KeyboardEvent) => boolean,
) {
  /** The physical keys whose press was recorded and not yet released: their release is recorded wherever it lands. */
  const keysDown = new Map<string, RecordedKey>();
  const listenKey = (type: 'keydown' | 'keyup') => (e: Event): void => {
    const removed = settle();
    const ke = e as KeyboardEvent;
    const physical = physicalKeyOf(ke);
    const releasing = type === 'keyup' && keysDown.delete(physical);
    const owner = releasing ? 'page' : skipKey?.(ke) ? null : ownerOf(ke, canvas());
    if (owner === null || owner === 'focus' || (owner === 'binding' && type === 'keyup')) {
      if (removed) notify();
      return;
    }
    const addedKey = type === 'keydown' && !keysDown.has(physical) ? physical : undefined;
    const rec = keyRecordOf(type, ke, now(), classifyTarget(ke.target));
    if (type === 'keydown') beforeKey(rec.t);
    if (addedKey !== undefined) keysDown.set(addedKey, rec);
    if (owner === 'binding') {
      rec.inField = true;
      provision(rec, e, () => eventTaken(e), () => {
        if (addedKey !== undefined) keysDown.delete(addedKey);
      });
    } else add(rec);
  };
  return {
    listenKey,
    clear: () => keysDown.clear(),
    releases: () => keyReleases(keysDown.values()),
  };
}

function capturePointers(
  pointers: PointerLog, canvas: () => Element | null, now: () => number, classifyTarget: (target: EventTarget | null) => Target,
) {
  const pointer = (type: PointerType) => (e: Event): void => {
    const pe = e as PointerEvent;
    if (type === 'pointermove') pointers.move(pe, now(), classifyTarget(pe.target));
    else if (type === 'pointerleave' || type === 'pointerenter') {
      if (pe.target !== canvas()) return;
      if (type === 'pointerleave') pointers.leave(pe, now());
      else pointers.enter(pe, now());
    } else pointers.press(type, pe, now(), classifyTarget(pe.target));
  };
  const documentPointer = (surface: EventTarget, doc: Document, type: (typeof DOCUMENT_TYPES)[number]) => (e: Event): void => {
    const scope = surface === doc ? canvas() : surface;
    const target = isNode(scope) && isNode(e.target) && scope.contains(e.target) ? classifyTarget(e.target) : 'document';
    pointers.documentEvent(type, e as PointerEvent, now(), target);
  };
  return { pointer, documentPointer };
}

function captureOtherInput(
  canvasElement: () => Element | null,
  now: () => number,
  classifyTarget: (target: EventTarget | null) => Target,
  add: (rec: RecordedEvent) => void,
  provision: (rec: RecordedEvent, e: Event, accept: () => boolean) => void,
) {
  const paste = (e: Event): void => {
    if (pasteOwnedElsewhere(e, canvasElement())) return;
    const rec = pasteRecordOf(e as ClipboardEvent, now(), classifyTarget(e.target));
    if (!rec) return;
    provision(rec, e, () => eventTaken(e));
  };
  const drop = (e: Event): void => {
    const canvas = canvasElement();
    if (!canvas || !isNode(e.target) || !canvas.contains(e.target)) return;
    const rec = dropRecordOf(e as DragEvent, now());
    if (rec) provision(rec, e, () => eventTaken(e));
  };
  const pinch = (type: (typeof PINCH_TYPES)[number]) => (e: Event): void => {
    const canvas = canvasElement();
    if (canvas && isNode(e.target) && canvas.contains(e.target)) add(pinchRecordOf(type, e, now(), canvas));
  };
  const wheel = (e: Event): void => {
    const wheel = e as WheelEvent;
    const rec = wheelRecordOf(wheel, now(), classifyTarget(e.target));
    if (wheel.ctrlKey) provision(rec, e, () => !eventTaken(e));
    else add(rec);
  };
  const contextmenu = (e: Event): void => add(menuRecordOf(e as MouseEvent, now(), classifyTarget(e.target)));
  return { paste, drop, pinch, wheel, contextmenu };
}

function listenInput(
  surface: EventTarget,
  doc: Document,
  handlers: ReturnType<typeof capturePointers> & ReturnType<typeof captureOtherInput>
    & { key: ReturnType<typeof captureKeys>['listenKey']; blur: (e: Event) => void; inTextEdit: (e: Event) => boolean },
): () => void {
  const win = doc.defaultView;
  // A press in the text editor places its caret; replayed on the canvas it would end the edit.
  const offText = (fn: (e: Event) => void) => (e: Event): void => { if (!handlers.inTextEdit(e)) fn(e); };
  return listen([
    ...DOCUMENT_TYPES.map((type) => ({ on: doc, type, fn: handlers.documentPointer(surface, doc, type) })),
    ...POINTER_TYPES.map((type) => ({ on: surface, type, fn: offText(handlers.pointer(type)) })),
    ...PINCH_TYPES.map((type) => ({ on: surface, type, fn: handlers.pinch(type) })),
    { on: surface, type: 'drop', fn: handlers.drop },
    { on: surface, type: 'wheel', fn: offText(handlers.wheel) },
    { on: surface, type: 'contextmenu', fn: offText(handlers.contextmenu) },
    ...KEY_TYPES.map((type) => ({ on: win ?? doc, type, fn: handlers.key(type) })),
    { on: win ?? doc, type: 'paste', fn: handlers.paste },
    ...(win ? [{ on: win, type: 'blur' as const, fn: handlers.blur }] : []),
  ]);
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
  const pending: { rec: RecordedEvent; e: Event; accept: () => boolean; undo?: () => void }[] = [];
  const settle = (all = false): boolean => {
    let removed = false;
    for (let i = pending.length - 1; i >= 0; i--) {
      const { rec, e, accept, undo } = pending[i];
      if (!all && e.eventPhase !== Event.NONE) continue;
      pending.splice(i, 1);
      if (accept()) continue;
      const at = events.indexOf(rec);
      if (at >= 0) events.splice(at, 1);
      undo?.();
      removed = true;
    }
    return removed;
  };
  const append = (rec: RecordedEvent): void => {
    if ('clientX' in rec) Object.assign(rec, originOf(opts.canvas()));
    events.push(rec);
  };
  const add = (rec: RecordedEvent): void => {
    settle();
    append(rec);
    changed.emit();
  };

  const provision = (rec: RecordedEvent, e: Event, accept: () => boolean, undo?: () => void): void => {
    pending.push({ rec, e, accept, undo });
    add(rec);
  };

  const pointers = new PointerLog(add);
  const pointer = capturePointers(pointers, opts.canvas, now, classifyTarget);
  const handleBlur = (e: Event): void => {
    if (e.target !== doc.defaultView) return;
    if (settle(true)) changed.emit();
    const t = now();
    const releases = keys.releases();
    keys.clear();
    pointers.cancelAll(t);
    for (const release of releases) {
      if (!unlisten) break;
      add({ ...release, t });
    }
  };
  const other = captureOtherInput(opts.canvas, now, classifyTarget, add, provision);
  const inTextEdit = (e: Event): boolean => {
    const canvas = opts.canvas();
    return canvas !== null && isEditableTarget(e.target) && surfaceTextEditor(canvas)?.open() != null;
  };
  const textRecord = (entry: SurfaceTextEntry): RecordedEvent => ({ type: 'text', t: now(), target: 'other', ...entry });
  /** Hear the canvas's text editor, beginning with an edit already open, whose text the baseline lacks. */
  const listenText = (): (() => void) => {
    const canvas = opts.canvas();
    const editor = canvas && surfaceTextEditor(canvas);
    const open = editor?.open();
    const content = editor?.read();
    if (open && content) append(textRecord({ node: open.node, content }));
    return observeSurfaceText(opts.canvas, (entry) => add(textRecord(entry)));
  };
  const keys = captureKeys(add, provision, settle, changed.emit, (t) => pointers.positionsBeforeKey(t).forEach(append), now, classifyTarget, opts.canvas, opts.skipKey);

  return {
    isRecording() {
      return unlisten !== null;
    },
    start(startOpts) {
      if (unlisten) return;
      events = [];
      profile = startOpts?.profile ?? 'gesture-only';
      pointers.reset(profile, startOpts?.throttleMs ?? 16);
      startedAt = new Date().toISOString();
      origin = originOf(opts.canvas());
      scene = startOpts?.snapshotScene?.() ?? null;
      const surface = opts.surface?.() ?? opts.canvas()?.ownerDocument ?? document;
      doc = documentOf(surface) ?? document;
      viewport = viewportNow(doc.defaultView);
      startTime = clock();
      const stops = [listenText(), listenInput(surface, doc, { ...pointer, ...other, key: keys.listenKey, blur: handleBlur, inTextEdit })];
      unlisten = () => { for (const stop of stops) stop(); };
      changed.emit();
    },
    stop() {
      if (!unlisten) return { version: 1, startedAt: new Date().toISOString(), viewport: viewportNow(doc.defaultView), scene: null, events: [] };
      unlisten();
      unlisten = null;
      settle(true);
      pointers.clear();
      keys.clear();
      writeOriginChanges(events, origin.origin);
      const out: Recording<TView> = { version: 1, startedAt, duration: now(), profile, viewport, ...origin, scene, events };
      scene = null;
      events = [];
      changed.emit();
      return out;
    },
    eventCount: () => events.length,
    subscribe: changed.subscribe,
  };
}
