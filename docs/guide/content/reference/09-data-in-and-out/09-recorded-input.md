---
packages: [replay]
---

# 9.9 Recorded input

`@weasel-js/replay` records the DOM input a surface receives, as pointer, wheel, key, and paste events, into a file, with a
**baseline** of the scene, the camera, and the active tool to restore first. It replays the file by building the same
DOM events again and dispatching them at the canvas, where the gesture dispatcher hears them as it hears live input.
It records input, not edits: what an edit changed is history's record ([§2.4](../02-foundations/04-history.md),
[§3.13](../03-the-scene/13-history-on-a-scene.md)).
Text typed in the canvas's text editor is the exception: it is kept as the text, and written back into the editor
([Typed text](#typed-text)).

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/replay` | The recorder, the recording format, saving and loading, replay, and the recording session. | Dependencies `@weasel-js/gestures`, `@weasel-js/icons`, `@weasel-js/registry`, and `@weasel-js/routing`. No React, no core. |
| `@weasel-js/replay/canvas` | `createRecordingContribution`, the Record and Play actions, and the `recording` dep. | `@weasel-js/core`, the package's one peer, optional, for its `SurfaceContribution` type. |
| `@weasel-js/replay/icons` | `icons`, the `IconTable` of the package's glyphs, `replay:record` and `replay:play`. | `@weasel-js/icons`. |

The root and `./canvas` use no React. The contribution `./canvas` builds goes on a `<SceneCanvas ambient>` list, and
`<SceneCanvas>` is React, as is core's root ([§1.2](../01-orientation/02-packages.md)).

Neighbors: gestures are [§5.1](../05-input/01-gestures.md), the dispatcher that replayed events reach
[§5.6](../05-input/06-the-dispatcher.md), keys [§5.9](../05-input/09-keys.md), actions
[§5.3](../05-input/03-actions.md), deps [§5.4](../05-input/04-deps-dependencies.md), and contributions
[§5.13](../05-input/13-contributions.md). Saving and loading a scene, which a baseline is made with, is
[§3.19](../03-the-scene/19-saving-and-loading.md). Canvas extension units are
[§15.1](../15-extending/01-extension-units.md); devtools [§14.1](../14-tooling/01-devtools.md), traces
[§14.2](../14-tooling/02-traces.md), and testing [§14.4](../14-tooling/04-testing.md).

## A recording

```ts
interface Recording<TView = unknown> {
  version: 1;
  startedAt: string;
  duration?: number;
  profile?: RecordingProfile;
  viewport: { width: number; height: number };
  origin?: { left: number; top: number };
  scene: RecordingBaseline<TView> | null;
  events: RecordedEvent[];
}
```

| Field | Meaning |
|---|---|
| `version` | Always `1`. |
| `startedAt` | ISO timestamp of `start()`. Replay does not read it; the session names the saved file with it. |
| `duration` | Milliseconds from start to stop. Replay keeps the trailing gap in realtime and during a long-pressable hold in flush mode. Older recordings may omit it. |
| `profile` | The profile it was recorded with ([Profiles](#profiles)). Metadata only: replay treats every profile alike. |
| `viewport` | `window.innerWidth` and `innerHeight` at `start()`, `0` where there is no window. Replay does not read it. |
| `origin` | The canvas's top-left corner in the window at `start()`, in client pixels. Absent when the recorder had no canvas, and in files saved before 2026-12-06. |
| `scene` | The baseline, or `null` when `start` was given no `snapshotScene` or it answered `null`. |
| `events` | The events in the order they fired. |

### The baseline

```ts
interface RecordingBaseline<TView = unknown> {
  version: 2;
  scene: unknown;
  view: TView;
  tool?: string | null;
  selection?: readonly string[];
  toolOptions?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  mode?: RecordedMode;
  returnTool?: string | null;
  enteredGroup?: string | null;
  anchors?: readonly number[];
  symmetry?: string | null;
  prefs?: Readonly<Record<string, unknown>>;
  guides?: readonly RecordedGuide[];
  history?: unknown;
  transformAgain?: RecordedTransformMemory | null;
}
```

| Field | Meaning |
|---|---|
| `version` | Always `2`. |
| `scene` | The scene in a form that survives `JSON.stringify`, such as `scene.toJSON()` through the replacer persistence uses. |
| `view` | The host's camera, of any shape. The recorder never reads it. |
| `tool` | The active tool's id at `start()`, `null` for none, for a host whose input means something else under each tool. Absent, a replay runs under whatever tool is active. |
| `selection` | The selected ids, which the scene's snapshot leaves out. Absent, a replay keeps what of the current selection its scene holds. |
| `toolOptions` | Tool option values by owner, each sparse. Absent, a replay runs under the current ones. |
| `mode` | The editing mode, `{ id, target? }`, and the node it was entered on. Absent, a replay runs in whatever mode is open. |
| `returnTool` | The tool leaving `mode` makes active, which a host makes active before entering the mode so leaving it inside the replay goes back to it. |
| `enteredGroup` | The entered group picks and inserts are scoped to, `null` for none. |
| `anchors` | The anchors selected in the path `mode` edits, as flat indices. |
| `symmetry` | The symmetry group drawing goes into, `null` while symmetry is off. |
| `prefs` | Preference values that change what a gesture or a key does, by path, held over the user's own while the replay runs. |
| `guides` | The guide lines snapping reads, `{ id, axis, offset, span? }` each, which live outside the scene. |
| `history` | The undo stack paired with `scene`, in the host's form, so an Undo the recording holds reaches edits made before it began. Absent, a replay starts with an empty one. |
| `transformAgain` | What Transform Again would repeat, as core's `readTransformMemory` reads it: `{ transform, subject, placements? }`, the transform, the ids it left selected, and for a duplicate each placement of its copies with their poses as `[id, pose]` pairs. `null` for nothing, which a restore puts back with `forgetTransform`; core's `writeTransformMemory` puts back the rest. Kept beside the scene, so a load leaves it as it was. Absent, a replay keeps the host's. |

Every field past `view` is optional, so a file made before a field existed still plays; an absent one means the
host's own, as the table says.

The package never restores a baseline itself. It hands it to the host: `ReplayOptions.beforeFirstEvent` when calling
`replayRecording`, `RecordingHost.restore` in a session. Loading checks only the shape above, and the host's restore
is what checks the scene and view.

### Events

Positioned events require both client coordinates, keyboard events require a key, and pastes and drops require transfer `items`.

`RecordedEvent` holds one event: its `type`, its time `t`, its `target`, and the fields replay needs to fire it
again. A field the event did not have, or that holds its default, is omitted, so a file stays small.

| Field | On | Meaning |
|---|---|---|
| `type` | all | `'pointerdown'`, `'pointermove'`, `'pointerup'`, `'pointercancel'`, `'pointerenter'`, `'pointerleave'`, `'contextmenu'`, `'wheel'`, `'keydown'`, `'keyup'`, `'paste'`, `'drop'`, `'gesturestart'`, `'gesturechange'`, `'gestureend'`, or `'text'`. |
| `t` | all | Milliseconds since `start()`, from the recorder's clock. Monotonic; the first is near 0. |
| `target` | all | `'canvas'` (the recorder's `canvas` element), `'document'` (its document), or `'other'`. A target is classified, since an `EventTarget` cannot be saved. |
| `clientX`, `clientY` | pointer, wheel, context menu, drop, pinch | Client pixels. |
| `origin` | pointer, wheel, context menu, drop, pinch | The canvas corner when it changes between positioned events. |
| `button`, `buttons` | presses; moves that change buttons | A move carries them only when its buttons differ from its press's or changed on this move. |
| `pointerType`, `pointerId` | presses; some moves | [How moves are recorded](#how-moves-are-recorded). |
| `isPrimary` | presses | `false` for a pointer that was not its type's primary one, such as a second finger; omitted when it was. |
| `pressure`, `tiltX`, `tiltY`, `twist` | a pen's presses and moves | Omitted for other pointers. |
| `deltaX`, `deltaY` | wheel | |
| `deltaMode` | wheel | `1` lines, `2` pages; omitted for pixels. |
| `key` | keys | `KeyboardEvent.key`. |
| `code` | keys | `KeyboardEvent.code`, the physical key, which a binding may match where `key` differs (Option+0 on macOS). |
| `repeat` | keys | `true` on an auto-repeated keydown. |
| `inField` | keydown | Set when a binding took the shortcut in an editable field. |
| `scale`, `rotation` | WebKit pinch | Cumulative scale and rotation in degrees. |
| `items` | paste, drop | The transfer data as it was during the event, a `RecordedClipboardItem` each: `{ kind: 'string', type, data }` for each string flavor `DataTransfer.types` listed, its text from `getData`, and `{ kind: 'file', type, name, file }` for each file, the `Blob` itself in memory. |
| `node` | text | The id of the node the text was typed in. |
| `content` | text | What the edit held after a change, whole: `{ runs, style?, selection, holder? }`. `runs` are its styled runs, `style` the node style it has rewritten, `selection` `{ start, end, backward? }` in characters, and `holder` `true` while the last line feed only holds an empty line open. |
| `end` | text | How the edit ended, `'commit'` or `'cancel'`, in place of `content`. |
| `m` | all | The modifier bitmask; omitted when none was held. |
| `altKey`, `ctrlKey`, `metaKey`, `shiftKey` | | Deprecated. Read only from recordings made before `m`. |

| Modifier bit | Value | Held when |
|---|---|---|
| `MOD_ALT` | 1 | `altKey` |
| `MOD_CTRL` | 2 | `ctrlKey` |
| `MOD_META` | 4 | `metaKey` (Cmd) |
| `MOD_SHIFT` | 8 | `shiftKey` |
| `MOD_ALTGRAPH` | 16 | `getModifierState('AltGraph')`. Recordings made before it was kept never set it. |

`decodeModifiers(rec)` answers `{ altKey, ctrlKey, metaKey, shiftKey, modifierAltGraph }`, the flags the DOM event
constructors take. It reads `m` when it is a number, and otherwise the deprecated booleans, with `modifierAltGraph`
false.

## Recording

```ts
function createInputRecorder<TView = unknown>(opts: {
  canvas: () => Element | null;
  surface?: () => EventTarget | null;
  skipKey?: (e: KeyboardEvent) => boolean;
  clock?: () => number;
}): InputRecorder<TView>
```

| Option | Default | Meaning |
|---|---|---|
| `canvas` | required | The element an event is classified against as `target: 'canvas'`, and whose corner is `origin`. |
| `surface` | The canvas's document, else `document` | Where pointer and wheel input is heard. Given the canvas itself, a press on the app's own chrome is left out. |
| `skipKey` | none | A key the host handles itself, such as the one that stops the recording. It is never recorded. |
| `clock` | `performance.now` | A monotonic millisecond clock. Injecting one lets a test drive the move throttle. |

| `InputRecorder` | Rule |
|---|---|
| `start(opts?)` | Attaches the listeners and takes the baseline. Does nothing while a recording is in flight. |
| `stop()` | Removes the listeners and returns the `Recording`. Called when not recording, it returns an empty one (`scene: null`, no events). |
| `isRecording()` | Whether listeners are attached. |
| `eventCount()` | How many events the recording in flight holds so far, 0 when none is. A chord typed in a text field counts until the next event shows that no binding took it. |
| `subscribe(listener)` | Calls `listener` when `eventCount()` changes and when a recording starts or stops. Returns the unsubscribe. |

| `start` option | Default | Meaning |
|---|---|---|
| `snapshotScene` | none | `() => RecordingBaseline | null`, called once at `start()`. A throw propagates out of `start`. |
| `profile` | `'gesture-only'` | Which pointer moves are kept ([Profiles](#profiles)). |
| `throttleMs` | `16` | Least spacing, in ms, between kept moves of one pointer. `0` keeps every move the profile allows. |

**Where it listens.** Every listener is in the capture phase and not passive, so it sees an event before an app
handler can stop it, a drag's Escape among them. Pointer and wheel events are heard on the surface. Keys and the
window's `blur` are heard on the surface's document's window, which may be a frame's. When the surface is not the
document, moves, releases, and cancels for held pointers are also heard on the document, so a release landing off a surface that did
not capture the pointer still ends its gesture. The document listener ignores pointers without a recorded press.
An event heard on both is recorded once.

A buttonless move ends a hold whose press reported buttons. Replay delivers that move as recorded.

**Pastes.** A paste is heard on the window, in the capture phase, and its clipboard copied at once, since its data
is readable only while the event runs. One whose target is an editable field, or inside a modal the canvas is not
in, is left out, as the dispatcher's paste channel leaves it, and so is one whose clipboard holds nothing. A kept
paste is dropped again once its dispatch ends unless a dispatcher binding marked it as taken, so a recording never
keeps clipboard content the canvas did not use. Canvas drops carry the position, modifiers, and transferred strings and files. WebKit pinch events
carry the focal position, modifiers, cumulative scale, and rotation. Earlier replay versions refuse recordings
with these event types.

**Focus.** Window blur records a keyup for every held key with the remaining modifiers. It records a
`pointercancel` with `buttons: 0` for each held pointer.

**Which keys are kept.** The recorder leaves out the keys the gesture dispatcher would ignore, by the same rules
(`@weasel-js/gestures`' `focusedControlOwnsKey`, `isEditableTarget`, and `fieldChord`):

| A key | Recorded |
|---|---|
| Matched by `skipKey` | Never. |
| On a control the key activates, or inside a `[role="menu"]` | No. |
| Typed in an editable field, the canvas's text editor included | No, unless it is a chord a binding may take there (Ctrl or Cmd with a key, or a function key). Such a keydown is recorded, then dropped once its dispatch ends unless a dispatcher binding handled it. Chords handled only by custom field listeners are dropped. A kept chord's keyup is recorded as the release below; any other keyup there is not. |
| Anywhere else | Yes. |
| The release of a key whose press was recorded | Always, wherever it lands. Keys are matched by `code`, else by `key` lowercased, since Shift pressed mid-hold changes the `key` a release reports. |

### Typed text

Typing in the canvas's text editor ([§6.10](../06-editing/10-text-on-a-canvas.md)) is kept as `text` events rather than
keys, whatever the profile, so text from an input method, a paste, a styling control, or an undo inside the edit is kept
the same way.

- **An edit opening, and every change after, is an event holding the whole of the edit**: its runs, styling, and
  selection. Its end is another. A caret moved with no change to the text is kept with the next change.
- **An edit already open at `start()`** is the first event, since the baseline holds its node's old text.
- **A recording holds what was typed, and so does every file saved from it.** Text typed in any other field is left out.
- While an edit is open, a press, a wheel, or a context menu inside a text field is left out where the surface is the
  document, since replayed on the canvas it would end the edit.

The recorder hears the editor through `observeSurfaceText`, and replay finds it with `surfaceTextEditor`, both from
`@weasel-js/routing`. An editor joins them with `registerSurfaceTextEditor`, as `@weasel-js/text-tools`' do for the
canvases they serve. One that does not register, such as a host's own that sits outside its canvas's container, is not recorded.

### Profiles

```ts
type RecordingProfile = 'gesture-only' | 'full' | 'events-only';
```

A profile says which pointer moves are kept. Canvas entries and the latest position before a recorded keydown are kept
in every profile. A pointer already over the canvas enters the recording on its first move. Canvas exits are kept for pointers already recorded on the canvas, and `full` keeps every canvas exit. Presses, releases, cancels, context menus, wheels, and keys are kept by every profile,
and so is a move that presses or releases a second button mid-drag, which the browser reports as a move in place of a
press. Such a move also passes the throttle.

| Profile | Pointer moves kept |
|---|---|
| `'gesture-only'` (default) | A pointer's own moves between its `pointerdown` and its `pointerup` or `pointercancel`. |
| `'full'` | Every move, hover and idle drift included. For replaying hover behaviors. |
| `'events-only'` | No others. A gesture's trajectory is lost. |

### How moves are recorded

The throttle is kept per pointer: a move is dropped when it comes less than `throttleMs` after that pointer's last
kept move. The first move after each press always passes the throttle, since it carries the crossing of the drag threshold.

A held pointer's move leaves out what its press carries. `pointerType` is omitted, and `button` and `buttons` too
unless they changed. `pointerId` is omitted when the move belongs to the latest pointer held, which replay assumes.
A move no press speaks for, such as a hovering pen's, names its `pointerId` unless it is pointer 1 with nothing
held, and its `pointerType` unless it is a mouse.

## Saving and loading

| Name | Shape | Rule |
|---|---|---|
| `serializeRecording(rec)` | `Promise<Blob>` | `JSON.stringify(rec)`, each transferred file's bytes first read into its item as base64 `data` in place of `file`, with its modification date preserved when available, gzipped where `CompressionStream` exists, as a Blob of type `'application/gzip'`; elsewhere plain JSON, type `'application/json'`. |
| `deserializeRecording(blob)` | `Promise<Recording>` | Reads a gzipped or plain JSON file, told apart by the gzip magic bytes, so files saved before gzip still load, and makes each pasted file's `data` a `File` again. Rejects a file that is not a recording, saying what it lacks. |
| `RECORDING_EXTENSION` | `'json.gz'` | The suffix of a gzipped recording, without its dot. |

`deserializeRecording` rejects when the file is gzipped and `DecompressionStream` is missing, or the file is not JSON,
not an object, lacks `version: 1`, or lacks an `events` list. It rejects on the first event, naming its position from
1, whose `type` or `target` is unknown, whose `t` is not finite, that lacks a finite position (pointer and wheel) or a
string `key` (keys), that lacks a string `node` or has not exactly one of a whole `content` and an `end` (text), that lacks an `items` list (paste) each of whose items is a string flavor with a string `type`
and `data` or a file with a string `type`, `name`, and base64 `data`, or that holds a number, string, or boolean
field of the wrong type. A version of the package from before pastes, or text, were kept refuses a file holding one. It rejects a `scene` that is
missing, or is neither `null` nor a version 2 baseline holding `scene` and `view`, or one whose `tool`, `returnTool`,
`enteredGroup` or `symmetry` is neither a string nor `null`, whose `selection` is not a list of strings, whose
`toolOptions` is not an object of objects, whose `mode` lacks a string `id` or has a `target` that is not one, whose
`anchors` are not whole numbers from 0, whose `prefs` is not an object, whose `transformAgain` is neither `null` nor a `transform` object with a
string `kind`, a `subject` list of strings, and `placements`, if it has them, each a transform and `poses` of `null` or
`[id, pose]` pairs with a string id, or whose `guides` are not each a string `id`,
an `axis` of `'x'` or `'y'`, a finite `offset`, and a `span`, if it has one, of a finite `min` and `max`. It rejects an `origin` without a finite `left` and `top`. A file whose viewport names its size `w` and `h`, as
files saved before 2026-11-17 do, is read as `width` and `height`; a missing size reads as 0.

## Replaying

```ts
function replayRecording(rec: Recording, opts: ReplayOptions): Promise<void>
```

| `ReplayOptions` | Default | Meaning |
|---|---|---|
| `canvas` | required | Where events recorded at `'canvas'` or `'other'` are dispatched. |
| `mode` | `'realtime'` | `'realtime'` dispatches each event at its recorded `t` after the start. `'flush'` dispatches one event a frame: it normally waits one animation frame between events, so React effects and the canvas's frame-scheduled paints run before the next input lands. Each event's `timeStamp` keeps its recorded spacing ([Flush and the clock](#flush-and-the-clock)). |
| `beforeFirstEvent` | none | Runs once before the first event, and is awaited if it returns a promise, until `signal` aborts. Where the host restores the baseline. |
| `onEvent` | none | `(e, i) => void`, called just before each event is dispatched. |
| `signal` | none | An `AbortSignal`. Once it aborts no further event is dispatched and a wait in progress ends. |

The promise resolves after the last event, or as soon as `signal` aborts. It resolves at once when `signal` is
already aborted, before `beforeFirstEvent` runs. A throw from `beforeFirstEvent` rejects it. In `realtime` each wait
runs to the event's time measured from the start, so time spent in handlers does not pile up. A `flush` wait falls
back to a zero-delay timer where there is no `requestAnimationFrame`, and ends when `signal` aborts, since a hidden
tab runs no frames.

### Flush and the clock

A recognizer measures the window between two inputs, a double-click's among them, from each event's `timeStamp`, and
ignores one that is ahead of `performance.now()` or not above 0. So in `flush` every event is given a `timeStamp` at
its recorded spacing, ending at the moment the replay starts: two clicks recorded 700 ms apart are 700 ms apart to the
recognizer, though they land a frame apart, and stay two clicks. When the recording spans more time than the page has
been open, each gap longer than twice the longer of `DOUBLE_CLICK_MAX_MS` and `LONG_PRESS_MS` is shortened to that, so
it still reads as a pause; if it still does not fit, the replay waits until it does before the first event. A
long-press is timed in real time rather than from stamps, so while a touch or pen press is held the replay waits out
until each event is due on the clock that started when the press was dispatched, without waiting for an animation
frame. Realtime replay stamps events at their scheduled times even when dispatch is late.

**How events reach the canvas.** Each recorded event becomes a native `PointerEvent`, `WheelEvent`,
`KeyboardEvent`, or, for a paste, a `ClipboardEvent` whose `clipboardData` is a `DataTransfer` holding its items (a
stand-in answering `types`, `files`, and `getData` where there is no `DataTransfer`), with `bubbles`, `cancelable`,
and `composed` set, dispatched at the canvas, or at its document for
`target: 'document'`. An event recorded at `'other'`, whose target was neither the canvas nor its document, goes to the
canvas and bubbles from there. The gesture dispatcher's listeners hear these events as they hear live input, so they are
recognized, matched, and routed as [§5.6](../05-input/06-the-dispatcher.md) describes.

| Built field | From |
|---|---|
| `clientX`, `clientY` | The recorded position shifted from the latest recorded canvas corner to the current corner. Until a recording supplies an origin, replay uses its recorded positions. |
| A move's `button` | Its own, else `-1`, as a live move that changes no button reports. |
| A move's `buttons`, `pointerType` | Its own, else its press's: the press of the pointer it names, or the latest held when it names none. With no press, `buttons` 0 and `'mouse'`. |
| `pointerId` | Each replay maps recorded IDs to its own IDs, including inherited and default IDs. Pointer context menus use the same mapping. Keyboard context menus keep their non-pointer identity. |
| `isPrimary` | As the pointer's press recorded it, through its release. A press that does not say is primary when no other pointer of its type is held. |
| Modifiers | `decodeModifiers`. |
| A wheel's `deltaMode` | Its own, else 0. A key's `code` and `repeat`, theirs, else `''` and `false`. |

**Typed text.** A `text` event is written into the canvas's text editor rather than dispatched. It goes to the edit the
replayed input opened, whose node may have another id where the replay made it anew, or else to one opened on the same
node. The replay waits up to half a second for the editor to show, and passes over the text of an edit that never opens.
An `end` commits or cancels the edit if the replayed input has not ended it already.

**Live input while it plays.** Before loading the baseline, playback commits a text edit open on the canvas, and ends live
pointer sessions, keys, hover, and keymaps for its own surface. Until the last cancel and release, that surface's dispatcher accepts only events
marked for it. Playback gives its canvas the keys when dispatching a recorded key or paste. A canvas can play one
recording at a time, and different canvases can play concurrently.

Window capture listeners also hold live pointer input aimed at the canvas and page input the canvas would take.
Controls, menus, fields (including their shortcuts), and modals outside the canvas keep their own input. A release
elsewhere on the page reaches a Stop button, and a window blur still reaches the rest of the page. The hold ends
when playback finishes, stops, or throws.

**Ending mid-gesture.** However the replay ends (the last event, an abort, or a throw), it then dispatches a
`pointercancel` for each press still held, in the order they went down, and a `keyup` for each key still down, so the
next real press does not land inside a replayed gesture. A text edit still open is committed.

**When the scene differs from the baseline.** Replay fires positions in client pixels, not world points: it does not
compare the scene, the camera, or the viewport with the recording's. An event lands on whatever is under that pixel
now, so a recording replays as it was made only over its own baseline. A recording with `scene: null`, or replayed
without a `beforeFirstEvent` that restores it, plays over the current scene, camera, and tool.

## A recording session

```ts
function createRecordingSession<TView = unknown>(host: RecordingHost<TView>, opts?: RecordingSessionOptions): RecordingSession
```

A session ties a recorder and replay to one attached element and to the app around it, the **host**. It records with
the element as both `canvas` and `surface`, so input on the app's chrome is left out.

| `RecordingHost` | Called |
|---|---|
| `snapshot()` | At `start()`, for the baseline. `null` records none. |
| `restore(snapshot)` | Before the first replayed event, when the file has a baseline. May return a function that puts the app back as it was before Play; the session runs it once the replay ends, finished, stopped, or failed. |
| `profile()` | At `start()`, for the `RecordingProfile`. |
| `save(blob, filename)` | When a recording stops and is serialized. |
| `pick()` | `Promise<Blob | null>`: the file to play, or `null` when the user picks none. |
| `changed()` | When `recording` or `playing` changes. |
| `failed(message, during)` | `during` is `'record'` when a recording could not start (a throw from `snapshot` among them), `'play'` when a file could not be picked, read, restored, or replayed, or its put-back failed, and `'save'` when it could not be serialized or saved. |

| `RecordingSessionOptions` | Default | Meaning |
|---|---|---|
| `recordKey` | none | The key that starts and stops a recording with no other modifiers held. The recorder leaves out that shortcut so replay cannot start another recording. |
| `filePrefix` | `'recording'` | How a saved file's name starts. |
| `throttleMs` | `16` | The recorder's `throttleMs`, for every recording the session makes; or a function of the recording's profile, asked at each start, whose `undefined` is the default. |

| `RecordingSession` | Rule |
|---|---|
| `attach(surface)` | Binds the session to `() => Element | null`. Replacing or tearing down the attachment drops its recording (calling `changed`) and stops its replay. The returned teardown does nothing after replacement. |
| `recordKey` | The configured Record key, when given. |
| `recording`, `playing` | Whether a recording, or a replay, is in flight. |
| `toggle()` | Starts a recording, or stops the one in flight, serializes it, and saves it as `<filePrefix>-<startedAt>.json.gz` (`.json` when not gzipped), the timestamp's `:` and `.` turned into `-`. Does nothing while a replay plays or with no element attached. |
| `play(mode = 'realtime')` | While a replay plays, stops it. Otherwise asks `pick` for a file, reads it, and replays it over the attached element, restoring its baseline first. Does nothing while recording, while a picker is open, or with no element attached; and plays nothing if, by the time the file arrives, a replay or recording has started or the attachment or element has changed. |

## On a canvas

```ts
function createRecordingContribution(session: RecordingSession, opts?: RecordingContributionOptions): SurfaceContribution
```

From `@weasel-js/replay/canvas`. It turns a session into one `<SceneCanvas ambient>` entry
([§5.13](../05-input/13-contributions.md)): its `attach` binds the session to the mounted canvas's `surface` element,
it sources the `recording` dep as the session, its eligibility is `{ always: true }`, and it registers two actions.

| `RecordingContributionOptions` | Default | Meaning |
|---|---|---|
| `id` | `'replay.recording'` | The contribution's id. |
| `group` | `'record'` | The action group both actions join, for a bar that draws a group. |

| Action | Id | Label | Icon | Active | Enabled | Runs |
|---|---|---|---|---|---|---|
| Record | `REPLAY_RECORD_ID`, `'replay.record'` | `'Record input'` | `replay:record` | While recording. | Unless a replay plays. | `toggle()`, ignoring a key's auto-repeat. |
| Play | `REPLAY_PLAY_ID`, `'replay.play'` | `'Play recording'` | `replay:play` | While a replay plays. | When the session is there and not recording. | `play()`, at recorded pace. |

Both are immediate actions that require the `recording` dep, and a disabled one gives
`ActionDisabledReason.NotApplicable`. When the session has a `recordKey`, Record carries it as its default binding, a
key spec with binding id `'replay.record.key'`. Play has none, and its description reads "Pick a recording and replay
it; pressed while one plays, stop it."

**The `recording` dep.** Importing `./canvas` adds `recording?: RecordingSession` to routing's `DepSchema`
([§5.4](../05-input/04-deps-dependencies.md)), so `deps.recording` is typed wherever that entry is imported. The root
does not add it.

```tsx
import { createRecordingSession } from '@weasel-js/replay';
import { createRecordingContribution } from '@weasel-js/replay/canvas';

const recording = createRecordingContribution(createRecordingSession(host, { recordKey: 'F9' }));
<SceneCanvas ambient={[recording]} ... />
```

## Who calls it

`apps/draw/src/recording/useRecording.ts` builds draw's session in a `useMemo` with `recordKey: 'F9'` and
`filePrefix: 'weaseldraw-recording'`, saves with `downloadBlob`, picks with `pickFile`, reads the profile from a
preference, and returns `createRecordingContribution` of it. `apps/draw/src/recording/baseline.ts` makes the host's
`snapshot` and `restore` over one table of parts, `REPLAY_PARTS` in `recording/replayState.ts`, which both walk: the
scene encoded with core's `encodeSnapshot`, the view, the tool, the entered group, Transform Again's memory, and the
rest of the fields above, and a restore that
checks the view, loads the scene, and returns the put-back unless the "When a replay ends" preference says to keep the
replay's drawing.

## Read from

`packages/replay/package.json` and `README.md`; in `packages/replay/src/`: `index.ts`, `recording.ts`, `recorder.ts`,
`eventRecords.ts`, `pointerLog.ts`, `moveSampler.ts`, `recordingIO.ts`, `replay.ts`, `session.ts`, `canvas.ts`,
`replayText.ts`, `depSchemaAugmentation.ts`, `icons.table.ts`, and `icons.gen.ts`; `packages/core/src/canvas/extension/surfaceContribution.ts`
(`attach`); `packages/routing/src/interactions/dispatcher/surface/surfaceText.ts`;
`packages/text-tools/src/editor/surfaceTextEdit.ts`; and in `apps/draw/src/`: `recording/useRecording.ts`, `recording/baseline.ts`, and `prefs.ts`
(2026-12-31).
