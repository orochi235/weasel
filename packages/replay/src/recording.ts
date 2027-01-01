/** The recorded form of input: each event, a whole recording, and the recorder that makes one. */
import type { SurfaceTextEntry } from '@weasel-js/routing';

/** Self-contained baseline captured at `start()` time so replay can restore
 *  the scene and the camera before firing the first recorded event. `TView` is
 *  whatever the host's camera is; the recorder never reads it. */
export interface RecordingBaseline<TView = unknown> {
  version: 2;
  /** The scene in a form that survives `JSON.stringify`, such as `scene.toJSON()`
   *  through the replacer persistence uses. */
  scene: unknown;
  view: TView;
  /** The host's active tool at `start()`, for a host whose input means something different under each tool;
   *  its restore makes it active again. `null` is no active tool. Absent, a replay runs under whatever tool is
   *  active. */
  tool?: string | null;
  /** The ids selected at `start()`, which a scene's own snapshot leaves out; an empty list is an empty selection.
   *  Absent, a replay keeps whatever of the current selection its scene still holds. */
  selection?: readonly string[];
  /** Tool option values at `start()`, by owner: each a tool's id, or a group of options tools share. Each is sparse,
   *  as a store keeps it: an option missing from it read its default. Absent, a replay runs under the current ones. */
  toolOptions?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** The host's editing mode at `start()`, and the node it was entered on, for a host whose input means something
   *  different in each mode; its restore enters it again. Absent, a replay runs in whatever mode is open. */
  mode?: RecordedMode;
  /** The tool leaving `mode` makes active, `null` for none, which a host makes active before entering `mode` again so
   *  that leaving it inside the replay goes back to the same tool. Absent, leaving goes back to the tool active as the
   *  replay entered the mode. */
  returnTool?: string | null;
  /** The entered group a host's picks and inserts are scoped to, `null` for none. Absent, a replay keeps whatever the
   *  host has entered. */
  enteredGroup?: string | null;
  /** The anchors selected in the path `mode` edits, as flat indices. Absent, a replay keeps the host's. */
  anchors?: readonly number[];
  /** The symmetry group drawing goes into, `null` while symmetry is off. Absent, a replay keeps the host's. */
  symmetry?: string | null;
  /** Preference values that change what a gesture or a key does, by path, which a host holds over its user's own while
   *  the replay runs. Absent, a replay runs under the current ones. */
  prefs?: Readonly<Record<string, unknown>>;
  /** The guide lines snapping reads, which live outside the scene. Absent, a replay keeps the host's. */
  guides?: readonly RecordedGuide[];
  /** The undo stack paired with `scene`, in the host's form, so an Undo the recording holds reaches edits made before
   *  it began. Absent, a replay starts with an empty one. */
  history?: unknown;
  /** What Transform Again would repeat at `start()`, as core's `readTransformMemory` reads it, `null` for nothing, so
   *  a recorded repeat does what it did rather than whatever transform the host made since. Absent, a replay keeps
   *  the host's. */
  transformAgain?: RecordedTransformMemory | null;
}

/** What a scene remembers for Transform Again, as a recording keeps it: core's `TransformMemory`, whose transforms
 *  the recorder reads only as far as their `kind`. */
export interface RecordedTransformMemory {
  readonly transform: { readonly kind: string };
  /** The ids selected once the transform landed. */
  readonly subject: readonly string[];
  /** For a duplicate, each placement of its copies: the duplicate landing them there, and each copy's pose there. */
  readonly placements?: readonly {
    readonly transform: { readonly kind: string };
    readonly poses: readonly (readonly [string, unknown])[] | null;
  }[];
}

/** A guide line a recording began with: `axis` `'x'` is a vertical line at `x = offset`, and `span` the stretch on
 *  the other axis it is drawn over, where it has one. */
export interface RecordedGuide {
  id: string;
  axis: 'x' | 'y';
  offset: number;
  span?: { min: number; max: number };
}

/** An editing mode a recording began in: its id, and the id of the node it was entered on when it has one. */
export interface RecordedMode {
  id: string;
  target?: string;
}

/** How aggressively the recorder samples pointermove. Other event types are always captured, and so is a
 *  pointermove that presses or releases a second button mid-drag, which the browser reports in place of a press.
 *
 *  - `gesture-only` (default) — pointermove only between pointerdown and the matching
 *    pointerup/pointercancel.
 *  - `full` — every pointermove, including idle drift. Use for replaying hover behaviors.
 *  - `events-only` — no other pointermove; loses gesture trajectory. */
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
/** AltGr held, in `RecordedEvent.m`: the event's `getModifierState('AltGraph')`. Recordings made before it was
 *  kept never set it. */
export const MOD_ALTGRAPH = 16;

export const POINTER_TYPES = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerenter', 'pointerleave'] as const;
export const KEY_TYPES = ['keydown', 'keyup'] as const;
export const MOUSE_TYPES = ['wheel', 'contextmenu'] as const;
export const PINCH_TYPES = ['gesturestart', 'gesturechange', 'gestureend'] as const;
export const CLIPBOARD_TYPES = ['paste', 'drop'] as const;

export type PointerType = RecordedPointer['type'];

/** What every `RecordedEvent` may carry, whatever its `type`. */
export interface RecordedEventFields {
  /** Milliseconds since `start()`. Monotonic; first event is near 0. */
  t: number;
  clientX?: number;
  clientY?: number;
  /** The canvas corner when it changed since the previous positioned event. */
  origin?: Recording['origin'];
  button?: number;
  buttons?: number;
  key?: string;
  /** `KeyboardEvent.code`, the physical key; a binding may match it where `key` differs (Option+0 on macOS). */
  code?: string;
  /** Set on an auto-repeated keydown; omitted otherwise. */
  repeat?: boolean;
  /** A shortcut taken by a binding while typed in an editable field. */
  inField?: boolean;
  scale?: number;
  rotation?: number;
  deltaX?: number;
  deltaY?: number;
  /** A wheel's `WheelEvent.deltaMode` (1 lines, 2 pages); omitted for pixels. */
  deltaMode?: number;
  /** Modifier bitmask: `MOD_ALT | MOD_CTRL | MOD_META | MOD_SHIFT | MOD_ALTGRAPH`. Omitted when no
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
  /** `false` on a press, release or cancel whose pointer was not its type's primary one, as a second finger is; omitted
   *  when it was. Replay gives a pointer's moves its press's. */
  isPrimary?: boolean;
  /** A pen's `pressure`, `tiltX`, `tiltY` and `twist`, on its presses and moves; omitted for other pointers. */
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  twist?: number;
  /** EventTargets aren't serializable, so the target is classified: the canvas element, the
   *  document, or "other" (replay falls back to the canvas). */
  target: 'canvas' | 'document' | 'other';
}

/** One flavor of a recorded paste's clipboard: a string under its type, as `DataTransfer.getData` gave it, or a pasted
 *  file. A recording in memory holds the file itself; `serializeRecording` writes its bytes into the file and
 *  `deserializeRecording` makes it a `File` again. */
export type RecordedClipboardItem =
  | { kind: 'string'; type: string; data: string }
  | { kind: 'file'; type: string; name: string; file: Blob };

/** A pointer event in a recording, with the client position it fired at. */
export type RecordedPointer = RecordedEventFields & { type: (typeof POINTER_TYPES)[number]; clientX: number; clientY: number };

/** A paste the canvas's dispatcher took, with the clipboard's flavors as they were during it. */
export type RecordedPaste = RecordedEventFields & { type: 'paste'; items: readonly RecordedClipboardItem[] };

/** A drop the canvas took, with its position and transferred items. */
export type RecordedDrop = RecordedEventFields & {
  type: 'drop'; clientX: number; clientY: number; items: readonly RecordedClipboardItem[];
};

/** A step of a trackpad pinch, with its position and the scale and rotation the browser reported. */
export type RecordedPinch = RecordedEventFields & {
  type: (typeof PINCH_TYPES)[number]; clientX: number; clientY: number; scale: number; rotation: number;
};

/** What came of typing in the canvas's text editor: the whole of what the edit of `node` held after a change, as its
 *  `content`, or how the edit ended, as its `end`. Kept in place of the keys, so text from an input method, a paste, or
 *  a styling control replays as well. */
export type RecordedText = RecordedEventFields & { type: 'text' } & SurfaceTextEntry;

/** Positioned events require client coordinates. Keyboard events require the key reported by the browser, and a
 *  paste its clipboard's items, and text the node it was typed in. */
export type RecordedEvent = RecordedEventFields & (
  | RecordedPointer
  | { type: (typeof MOUSE_TYPES)[number]; clientX: number; clientY: number }
  | { type: (typeof KEY_TYPES)[number]; key: string }
  | RecordedPaste
  | RecordedDrop
  | RecordedPinch
  | RecordedText
);

/** A `RecordedEvent`'s modifier state as the flags the DOM event constructors expect.
 *  Falls back to the deprecated boolean fields so legacy recordings still replay. */
export function decodeModifiers(rec: Pick<RecordedEvent, 'm' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  modifierAltGraph: boolean;
} {
  if (typeof rec.m === 'number') {
    return {
      altKey: (rec.m & MOD_ALT) !== 0,
      ctrlKey: (rec.m & MOD_CTRL) !== 0,
      metaKey: (rec.m & MOD_META) !== 0,
      shiftKey: (rec.m & MOD_SHIFT) !== 0,
      modifierAltGraph: (rec.m & MOD_ALTGRAPH) !== 0,
    };
  }
  return {
    altKey: !!rec.altKey,
    ctrlKey: !!rec.ctrlKey,
    metaKey: !!rec.metaKey,
    shiftKey: !!rec.shiftKey,
    modifierAltGraph: false,
  };
}

/** A finished recording: the baseline to restore, then the events to fire, as `InputRecorder.stop` returns it. */
export interface Recording<TView = unknown> {
  version: 1;
  /** ISO timestamp; useful when looking at a saved file. Not used by replay. */
  startedAt: string;
  /** Milliseconds from recording start to stop, when available. */
  duration?: number;
  /** Profile this recording was captured with. Metadata only: replay treats them all
   *  identically. */
  profile?: RecordingProfile;
  /** Viewport size at record time. Kept for a reader of the file; replay does not read it. */
  viewport: { width: number; height: number };
  /** Where the canvas's top-left corner was at recording start, in client pixels. An event's origin
   *  takes effect for that event and the following events, until another origin appears. */
  origin?: { left: number; top: number };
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
  /** How many events the recording in flight holds so far; 0 when none is. A chord typed in a text field counts until
   *  the next event shows that no binding took it. */
  eventCount(): number;
  /** Calls `listener` when `eventCount` changes and when a recording starts or stops. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}
