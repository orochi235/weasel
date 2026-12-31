---
packages: [gestures, routing, core]
---

# 5.2 Recognizing and matching

Raw input reaches a binding in two steps. **Recognizing** turns DOM pointer events into the gestures they add up to
(a press, the drag it becomes, a click, a double click, a long-press, a multitouch gesture), each as an `InputEvent`.
**Matching** asks whether an `InputEvent` satisfies a binding's `GestureSpec`, and `specificity` ranks the specs that
do. Around them sit the pieces a host needs while doing this: the long-press feedback state, the pointer session
under every kit drag, a poll of held keys, and the tests that leave a press or a key to the control it landed on.

The recognizer, the matcher, `specificity`, the long-press store and ring, and the control tests come from
`@weasel-js/gestures`, which has no React and depends only on `@weasel-js/registry`; the recognizer touches no DOM,
and the control tests read DOM elements they are given. `@weasel-js/routing` (root, no React) re-exports
`matchSpec`, `matchModifiers`, `matchKey`, `matchTarget`, `matchPhase`, `specificity`, `createLongPressStore`, the drag
threshold, and most of the control tests, and adds `openPointerSession`, `swallowClick`, `swallowNextClick`, and the
drop and paste readers. `@weasel-js/core` re-exports `specificity`, the
long-press feedback set, `openPointerSession`, and the control tests from its root, and adds the key-state poll:
`createKeyState` needs no React, and `useKeyState` and `useKeyModifiers` are hooks (React is core's peer, `>=18`).

The spec kinds, `GestureSpec`, modifiers, targets, phases, and routes are [§5.1](01-gestures.md). Bindings are
[§5.5](05-bindings.md); the dispatcher, which builds the key, wheel, hover, and drop events itself,
feeds pointers to a recognizer, and ranks matches by scope before `specificity`, is
[§5.6](06-the-dispatcher.md); ongoing actions, [§5.7](07-ongoing-actions.md). Key
handling, key repeat, and shortcut legends are [§5.9](09-keys.md). Drop and paste as subjects are
[§5.20](20-content-arriving.md).

## `InputEvent`

`InputEvent` is a union keyed by `kind`. Every arm extends `EventModifiers` (`altKey`, `ctrlKey`, `metaKey`,
`shiftKey`, all `boolean`). Event kinds are lowercase DOM-style names (`'doubleclick'`); spec kinds are camelCase
(`'doubleClick'`).

| Event `kind` | Matched by | Fields beyond the modifiers |
|---|---|---|
| `'key'` (`KeyEvent`) | `key` | `key`, `code?`, `repeat?` |
| `'keyHeld'` (`KeyHeldEvent`) | `keyHeld`, on `'down'` only | `key`, `code?`, `phase: 'down' | 'up'` |
| `'wheel'` (`WheelEvent`) | `wheel` | `deltaX`, `deltaY`, `clientX`, `clientY`, `screen?`, `x?`, `y?`, `affordance?`, `bodyTarget?`, `bodyKind?` |
| `'pinch'` (`PinchEvent`) | `pinch` | `scale`, `rotation`, then as `wheel` from `clientX` on |
| `'pointerdown'` (`PointerDownEvent`) | `pointerDown` or `drag`, by `stage` | `pointerButton?`, `pointerType?`, `stage?`, `target?`, `x?`, `y?`, `clientX?`, `clientY?`, `affordance?`, `bodyTarget?`, `bodyKind?`, `doubleClickBody?`, `pointerId?`, stylus fields |
| `'click'` (`ClickEvent`) | `click` | `target?`, `x?`, `y?`, `clientX?`, `clientY?`, `pressX?`, `pressY?`, `affordance?`, `bodyTarget?`, `bodyKind?`, `doubleClickBody?` |
| `'doubleclick'` (`DoubleClickEvent`) | `doubleClick` | As `click`, less `doubleClickBody` |
| `'contextmenu'` (`ContextMenuEvent`) | `contextMenu` | `target?`, `x?`, `y?`, `clientX?`, `clientY?`, `affordance?`, `bodyTarget?`, `bodyKind?` |
| `'longpress'` (`LongPressEvent`) | `longPress` | The same, at the press |
| `'hover'` (`HoverEvent`) | `hover` | `x`, `y`, `clientX?`, `clientY?`, `affordance?`, `bodyTarget?`, `bodyKind?`, `from?` (`HoverWhere`), `off?`, `crossed?`, `held?` |
| `'multitouch'` (`MultiTouchEvent`) | `multiTouch` | `fingers`, `centroid?`, `spread?`, `angle?`, `end?: 'commit' | 'cancel'` |
| `'multitouchtap'` (`MultiTouchTapEvent`) | `multiTouchTap` | `fingers` |
| `'drop'` (`DropEvent`) | `drop` | `items` (`CarriedItem[]`, all read once dispatched), `x?`, `y?`, `clientX?`, `clientY?` |
| `'paste'` (`PasteEvent`) | `paste` | `items`; no point |
| `'carry'` (`CarryEvent`) | `carry` | `stage: 'enter' | 'move' | 'drop' | 'leave'`, `pointerId?`, `type`, `value`, `x`, `y`, `clientX`, `clientY`, `affordance?`, `bodyTarget?`, `bodyKind?` |
| `'pointermove'`, `'pointerup'`, `'pointercancel'` | nothing | Pump-only: they ride in the union so the dispatcher takes one shape, and drive the drag a `pointerdown` opened. |

Coordinates: `x` and `y` are world, after the view transform, and absent when the host gave no client-to-world
conversion. `clientX` and `clientY` are the raw DOM point, except on `wheel`, `pinch`, and a multitouch `centroid`,
which are **view-local**: CSS pixels from the top-left of the view the input landed in, the space that view's camera
anchors a zoom in. Calling a client-to-world conversion on a view-local point subtracts the origin twice. `screen`
is the client point when the source knows it. `affordance` is `unknown` here; core narrows it to its affordance hit.

Rules that bite:

- **A press is dispatched twice.** The copy with `stage: 'press'` goes out at once and matches only `pointerDown`
  specs. The copy without `stage` is held until the pointer crosses the drag threshold and matches only `drag` specs;
  it is what opens a drag. So one press never fires both. Where
  the sink's `pressInFlight(pointerId)` says the first copy opened a gesture, the second is never sent, and no click or
  long-press follows. A press with a button other than the primary makes no
  `'press'` copy, and carries `pointerButton` (`'middle'` or `'secondary'`; absent is `'primary'`).
- **A click happens at the release, on what the press landed on.** `x`, `y`, `clientX`, `clientY`, and the
  modifiers are the release's; `affordance`, `bodyTarget`, and `bodyKind` are the press's, so a `{ kindOf }`
  predicate sees the same hit on a click as on a drag. `pressX` and `pressY` are the press's world point, which an
  action placing geometry should use: the two differ by up to the drag threshold.
- **A double click lands on `doubleClickBody` when the press named one** (`DoubleClickBody`: `bodyTarget`,
  `bodyKind?`), such as the group of a hit member, and on the press's body otherwise.
- **`pinch` is incremental.** `scale` is the multiplier since the previous sample (above 1 spreads), and `rotation`
  is degrees since then, clockwise positive.
- **`multitouch` geometry** is present on the event a finger landing or lifting produces and on each move, and
  absent on the event that ends the gesture, which carries `end`. `spread` is the distance between the first two
  pointers in CSS pixels; `angle` is the direction from the first to the second in degrees in (-180, 180], clockwise
  on screen.
- **`hover`**: `off` means the pointer left the surface; `crossed`, with `off`, means it left one view for another
  on the same surface; `from` is what it was over at its last move; `held` says a button was down, and is never set
  with `off`.
- **Stylus fields** (`PointerSampleStylus`: `pressure` 0 to 1, `tiltX` and `tiltY` in degrees, ±90) come straight
  off the `PointerEvent`. A mouse or plain touch reports `pressure` 0.5 while pressed, so gate stylus effects on real
  variance, not on the field being present.

`IngestItem` is `{ kind: 'file', mime, file }` or `{ kind: 'string', mime, text }`, fully read, so it outlives the
DOM event. `@weasel-js/routing` builds them:

| Function | Does |
|---|---|
| `itemsFromDataTransfer(dt)` | A drop's items, as a `Promise`. Call it during the `drop` event; it reads every string before it returns. Files first in source order, then strings. |
| `itemsFromClipboardData(cd)` | A paste's items, synchronously. A flavor the clipboard lists is kept even when its text is empty. |
| `itemsFromFiles(files)` | `File`s from a picker. |
| `itemTypesFromDataTransfer(dt)` | What a drag still in flight carries, kind and MIME only (`PendingIngestItem`), for asking a spec about it. A file whose type the browser withholds is `UNKNOWN_MIME`. |
| `pendingKindOf(item)` | `'file'` or `'string'` for a pending item; `undefined` for a read one. |
| `admitIngestMime(mime)` | Keep string flavors of `mime` beside `INGEST_STRING_MIMES` (`text/plain`, `text/html`, `text/uri-list`). Returns a release; counted, so the flavor stays while any admission is unreleased. |

MIMEs are normalized to bare lowercase `type/subtype`, parameters stripped; an empty one becomes
`application/octet-stream`.

## The pointer recognizer

`createPointerRecognizer(opts: PointerRecognizerOptions): PointerRecognizer` turns one surface's pointer samples
into `InputEvent`s. It holds no DOM: the host feeds it every sample, supplies the clock, and receives each event
through a sink. It is not a pure function of its input, because it reads the sink's answers: a long-press spends its
press only when something handled it. The dispatcher's pointer channel builds one per surface
([§5.6](06-the-dispatcher.md)).

| Option | Default | Meaning |
|---|---|---|
| `sink` | required | `RecognizerSink`: `dispatch(ev)` answers `'handled'` or `'unhandled'`; `multiTouchInFlight(fingers)` says whether a multitouch gesture of that many fingers is running, so moves pump it. |
| `clock` | required | `RecognizerClock`: `now()`, `setTimer(fn, ms)`, `clearTimer(timer)`. |
| `toWorld` | identity | Client point to world point, asked as each event is built, since an event earlier in the same sample may have moved the view. |
| `toSurface` | identity | Client point to the space a multitouch `centroid` is reported in. |
| `longPressMs` | `LONG_PRESS_MS` | Thunk, read at each press. |
| `doubleClickMs`, `doubleClickPx` | `DOUBLE_CLICK_MAX_MS`, `DOUBLE_CLICK_MAX_PX` | Thunks, read at each click. |
| `tapPx` | `TAP_THRESHOLD_PX` | Thunk: how far a multitouch tap's fingers may travel. |
| `dragPx` | `DRAG_THRESHOLD_PX` | Thunk, read at each move. |
| `clicks` | a fresh `{ last: null }` | `ClickMemory`, the click a double click would follow (its time, client point, and `pointerType`). Pass one the host keeps when the recognizer may be rebuilt between two clicks. |
| `observer` | `{}` | `RecognizerObserver`: `click(world)` after a click is dispatched, `doubleClick(world)` before a double click is, `holdChanged(pending: HeldPress | null)`, and `longPress(pointerType)` when a long-press was handled. |

A thunk answering `undefined` falls back to the constant. The dispatcher reads them from the kit settings
`gestures.longPressMs`, `gestures.doubleClickMs`, `gestures.doubleClickPx`, `gestures.tapPx`, and `gestures.dragPx`
(`gestureKitSettingsSchema`).

| Method | Does |
|---|---|
| `press(sample: PressSample)` | A pointer going down. A press on a pointer still held cancels the held one first. |
| `move(sample: PointerSample)` | A move of any pointer, held or not. |
| `release(sample): ReleaseOutcome` | A release. `ReleaseOutcome.doubleClick` is `'handled'` or `'unhandled'` when a double click was dispatched, absent otherwise. |
| `cancel(pointerId)` | A held pointer ended without a release. |
| `takeHold(pointerId?)` | Whether a touch or pen that armed a long-press is still held; one still pending fires now, ahead of its timer, for a platform that reports the hold itself. |
| `heldCount()`, `positionOf(pointerId)` | How many pointers are held; one's latest client position. |
| `reset()` | Forget every held pointer and stop timing, dispatching nothing. |

`PointerSample` is the modifiers, the stylus fields, `pointerId`, `clientX`, `clientY`, `target?`, and `timeStamp?`,
on the clock's timeline (a DOM event's `timeStamp` beside `performance.now()`); a missing, zero, or future stamp
reads as `clock.now()`, so a long task delaying a handler does not widen a double-click window. `PressSample` adds
the world point the host hit-tested at (`x`, `y`), `pointerType`, `pointerButton?`, and what the host found there:
`affordance?`, `bodyTarget?`, `bodyKind?`, `doubleClickBody?`. `pointerDownEvent(sample)` is the `drag` copy of a
press as the recognizer buffers it: what a host asks the dispatcher's `resolveOnly` with to learn whether a press
would drag.

How a sample sequence becomes events:

1. **Press.** A primary press dispatches its `'press'` copy at once and buffers the other. A touch or pen press with
   no other pointer held arms a long-press (a mouse never does). A press with another button is only buffered.
2. **Move.** When a held press with its buffer still full has traveled `>=` the drag threshold from the press,
   in client pixels (`pastDragThreshold(from, to, threshold?)`), the buffered copy is dispatched before the move,
   the long-press is canceled, and a primary press ends the click sequence. Every move then dispatches a
   `pointermove`. A move where the point maps to no world point dispatches nothing, but its travel still counts: the
   held position, a multitouch tap's travel, and the drag threshold are all client-space. A press that crosses the
   threshold there neither clicks nor long-presses, and its buffered copy goes out at the next move that maps.
3. **Release.** A `pointerup` goes out. If the buffer is still full, the press never became a drag: a primary press
   makes a click (and maybe a double click), a secondary one dispatches a `contextmenu` at the press, and a middle one
   makes nothing.
4. **Double click.** A click that follows the last one by less than the double-click time and lands less than the
   double-click distance from it, in client pixels, dispatches a `doubleclick` after its `click`, then clears the
   memory so a third click composes nothing. Both clicks must come from one pointer type: a pen tap then a mouse
   click are two first clicks, the second starting the sequence over.
5. **Long-press.** A hold that lasts dispatches `longpress`; if that is `'unhandled'`, the same press as a
   `contextmenu`, so `contextMenu` bindings work under a finger. If either was handled the press is spent: no click on
   release, no drag on a later move, and no double click with the next click.
6. **Cancel.** `cancel` ends the press with no click, ends the click sequence for a primary press, and dispatches a
   `pointercancel` carrying the press's modifiers.

**Multitouch counts fingers only.** A pen or mouse held beside a finger is no second finger, so a palm resting while
drawing starts no pinch and leaves the pen's long-press running. A second finger landing cancels the long-press,
withholds its own `'press'` copy, and spends every held finger's buffered press, so none of them clicks or opens a
drag; a finger that already opened a drag keeps it. Lifting a finger from two or more dispatches a `multitouch` with
`end: 'commit'`, and the fingers still down start a gesture of their own; a canceled finger ends it with
`'cancel'`. A hand whose centroid maps to nothing when it forms (`toSurface` answers null) opens its gesture at the
first finger move where it maps, once. When the hand drops below two fingers, a `multitouchtap` with the peak finger count goes out if the
episode was brief (under the long-press time read at the first finger's press, timed from that press), no finger moved more than the tap
distance from where it joined, and no finger had been spent on a drag or a long-press.

### Thresholds and their parts

| Constant | Value | Meaning |
|---|---|---|
| `DRAG_THRESHOLD_PX` | 4 | CSS pixels a press travels to become a drag. |
| `LONG_PRESS_MS` | 500 | Hold time for a touch or pen long-press. |
| `DOUBLE_CLICK_MAX_MS` | 600 | Two clicks less than this many milliseconds apart make a double click. |
| `DOUBLE_CLICK_MAX_PX` | 8 | And only if they land less than this many CSS pixels apart. |
| `TAP_THRESHOLD_PX` | 8 | Farthest a multitouch tap's finger may travel. |

| Function | Returns |
|---|---|
| `clickEvents(down: PressFacts, up: ReleaseFacts)` | `{ click, doubleclick }` for a press released in place, built as the rules above say. |
| `longPressEvents(down: PressFacts)` | `{ longpress, contextmenu }` for a held press, both at the press point. |
| `multiTouchGeometry(positions)` | `MultiTouchGeometry`: the centroid of every point, and the first two's `spread` and `angle`. All zero with fewer than two. |

`PressFacts` is what the recognizer keeps of a press: the modifiers, `target`, `clientX`, `clientY`, `world`, and what
it landed on. `ReleaseFacts` is the release's modifiers, `target`, client point, and `world`.

## Matching

```ts
function matchSpec(e: InputEvent, spec: GestureSpec, apple?: boolean, phaseCtx?: PhaseContext): boolean;
```

`apple` defaults to `isApplePlatform()` and decides what `mod` means. `phaseCtx` is `{ selfChannel, engagedChannels }`:
the tool that owns the binding (`null` for none, and then no `'&'` atom matches) and the tool ids with an action in
flight. Without it, nothing is engaged and the spec has no owner, so an any-channel `initial` matches and an
own-channel atom does not. A spec's `phase` is checked first; a spec with none is live in every phase.

| Part | Signature | Rule |
|---|---|---|
| `modRequirements` | `(mods: ModSpec | undefined, apple: boolean) => KeyRequirements` | What `mods` ask of each physical modifier, `'required'`, `'forbidden'`, or `'optional'`, with `mod` folded as `matchModifiers` folds it. |
| `matchModifiers` | `(e: EventModifiers, mods?: ModSpec, apple?) => boolean` | Strict: a modifier not named must not be held. `mod` folds into `meta` on Apple and `ctrl` elsewhere, the stronger requirement winning ([§5.1](01-gestures.md#modifiers)). |
| `matchKey` | `(eventKey, specKey: string | readonly string[]) => boolean` | Case-insensitive, any of a list. A spec key may use a route's names (`Space`, `Esc`, `Asterisk`). |
| `matchKeyEvent` | `(e, specKey) => boolean` | `matchKey` on what was typed, or, for a chord (Alt, Ctrl, or Cmd held) that typed no Latin letter or digit, on the letter or digit its key bears (`chordKey`), so Ctrl+я on a Russian layout is Ctrl+Z. |
| `chordCodesFor` | `(key) => string[]` | The physical keys whose chord matches a spec naming `key`: `KeyA` for `'a'`, `Digit1` for `'1'`, none for any other key. |
| `matchTarget` | `(target: unknown, specTarget?, bodyTarget?, bodyKind?) => boolean` | `target` is the affordance hit. An omitted spec target matches anything; every string form fails when the field it reads is absent ([§5.1](01-gestures.md#targets)). |
| `parseTargetSpec` | `(spec: TargetSpec) => TargetSpecForm | null` | `{ form: 'body' | 'kind' | 'affordance' | 'predicate', ... }`; `null` for a value this build does not know, which matches nothing. |
| `matchPhase` | `(spec: PhaseSpec | undefined, ctx: PhaseContext) => boolean` | Union: true when any atom holds. An omitted spec or an empty list holds. |

Per kind, after the phase:

- **`key` and `keyHeld`** match a spec's `code` first when both name one, then `key` through `matchKeyEvent`. A
  modifier key's own keydown sets its own flag, so that flag is not counted against the spec unless the spec requires
  it: `held('Shift')` matches the Shift key. `keyHeld` matches only `phase: 'down'`; the dispatcher handles the up.
- **`pointerDown` and `drag`** take a `'pointerdown'`: `pointerDown` only the `'press'` copy and only the primary
  button, `drag` only the buffered copy with its `button` (default `'primary'`, `'*'` any).
- **`click`, `doubleClick`, `contextMenu`, `longPress`, `wheel`, and `pinch`** match the modifiers, then the target
  against the event's affordance and body. `wheel` and `pinch` first check `direction`.
- **`hover`** with `motion: 'move'` matches when the pointer is on the target. With `motion: 'leave'` it matches when
  the pointer is not on the target and `from` was; a `crossed` leave never matches a spec with no target. A held move
  matches only a spec with `held` set, and an unheld move fails a spec with `held: true`.
- **`multiTouch` and `multiTouchTap`** need the exact finger count.
- **`drop` and `paste`** filter `items` by `types` (`matchIngestTypes`). **`carry`** filters its `type`, never matches
  a `'leave'`, and matches a `'move'` only for a spec with a target, which waits for the carry to reach it.

### `specificity`

```ts
function specificity(spec: GestureSpec, apple?: boolean): readonly [number, number, number, number];
```

A tuple compared left to right; the higher wins. It ranks bindings within one scope tier; the full order (view,
tier, specificity, eligibility, registration) is [§5.6](06-the-dispatcher.md), and equal tuples fall
to registration order.

| Index | Dimension | Values |
|---|---|---|
| 0 | Target | 4 `affordance:<k>`, which sits over any body the same press lands on; 3 `kind:<k>:selected`; 2 `kind:<k>`; 1 a body form, a `{ kindOf }` predicate, or an unknown value; 0 none. A predicate stays at 1 because its narrowness cannot be known statically. |
| 1 | Modifiers | Count of physical keys required (`true`), with `mod` read as the key it is for `apple`, so `{ mod: true, meta: true }` on a Mac counts one. `'optional'` does not count. |
| 2 | Phase | Per atom, 1 for a concrete channel plus 1 for a concrete phase; a list takes its minimum, since it is as broad as its broadest atom. No phase, an empty list, and `[*:*]` are 0, so a constraint that constrains nothing buys no precedence. |
| 3 | Kind filter | 2 for a `wheel` or `pinch` `direction`, or `drop`, `carry`, or `paste` `types` with no catch-all glob; 0 for `drag` with `button: '*'` or `hover` with `held: 'optional'`; 1 otherwise. |

## Long-press feedback

The press being timed toward a long-press is published as state, so feedback (a filling ring, a haptic) can read it
without deciding anything. `createLongPressStore(): LongPressStore` makes one; pass it as the dispatcher's
`longPress.state` (`LongPressOptions`), which writes it. `<SceneCanvas>` passes one and republishes it as the
`longPress` dep, which its default press ring reads.

| `LongPressOptions` (`@weasel-js/routing`) | Default | Meaning |
|---|---|---|
| `duration` | the `gestures.longPressMs` kit setting, else `LONG_PRESS_MS` | Hold time in ms. |
| `state` | none: nothing is published | The `LongPressStore` to write. |
| `haptics` | `true` | A handled long-press on touch or pen pulses `navigator.vibrate` where it exists. |

| `LongPressState` member | Answers |
|---|---|
| `get()` | The `PendingLongPress`, or `null`. Cleared when the long-press fires, and when movement, release, cancel, or a second finger beside a held finger abandons it; a pointer of another kind does not. |
| `progress(now?)` | 0 to 1 through the hold at `now` (default `performance.now()`); 0 with nothing pending, 1 for a non-positive duration. |
| `subscribe(fn)` | Called when `get()` changes. Progress does not notify: a loop drawing it asks for frames. |

`LongPressStore` adds `set(next)`, which notifies only on a change of identity.

| `PendingLongPress` field | Meaning |
|---|---|
| `pointerId`, `pointerType` | The pointer; `'touch'` or `'pen'`. |
| `client`, `local`, `world` | The press point in client coordinates, in CSS pixels from the canvas element's top-left (what a `space: 'screen'` layer draws in), and in the routed view's world. |
| `viewId` | The view the press routed to; `null` is the root view. |
| `startedAt`, `duration` | When the hold started, and how long it must last, in ms. |
| `armed` | Whether holding to the end would fire anything, through `longPress` or the `contextMenu` fallback, resolved at the press. Feedback shows only when true. |

| Ring function | Returns |
|---|---|
| `pressRingAt(state, now, opts?)` | `PressRing` (`x`, `y` in `local` coordinates, `radius`, `width`, `fill` 0 to 1, or `'full'` with `opts.still`), or `null` with no armed press or before the delay. |
| `pressRingWaitAt(state, now, delay?)` | Milliseconds until the ring shows; 0 once it does, `null` when no armed press will. |
| `ringArcPoints(ring, turn, segments = 64)` | Points along an open arc from 12 o'clock, clockwise on a y-down screen, through `turn` of a full turn. |

`PressRingOptions`: `radius` (`PRESS_RING_RADIUS`, 22 CSS pixels), `width` (`PRESS_RING_WIDTH`, 3), and `delay`
(`PRESS_RING_DELAY_MS`, 120 ms, so an ordinary tap shows nothing).

## Pointer sessions

A pointer session is the DOM layer under a drag: one pointer, held down, from press to release. It decides
capture, which events belong to the pointer, how the drag ends when no `pointerup` arrives, and what teardown
removes; thresholds, coordinate spaces, and meaning belong to its caller. The
dispatcher yields a press to a session opened inside its surface, which is how an item's own drag beats its
surface's ([§5.6](06-the-dispatcher.md)).

```ts
function openPointerSession(
  origin: Element,
  down: PointerEvent | React.PointerEvent,
  cb: PointerSessionCallbacks,
  opts?: PointerSessionOptions,
): PointerSession;
```

| Callback | Fires |
|---|---|
| `onMove(e)` | Each move of this pointer while held. |
| `onEnd(e)` | Once, on release, after teardown: the session is inactive and capture released. |
| `onCancel(reason)` | Once, when the session ends without a release, after teardown. Exactly one of `onEnd` and `onCancel` fires. |

| Option | Default | Meaning |
|---|---|---|
| `capture` | `true` | Capture the pointer to `origin`, which keeps hover and click off what the drag passes over. The session does not need capture to keep hearing events. |
| `escape` | `true` | Escape cancels with `'escape'` and goes no further: stopped in the window's capture phase, so it does not also close a dialog the drag is in. The session opened last takes it first; one press backs out of one drag. `false` for an owner that reads Escape itself. |
| `blur` | `true` | A window blur cancels with `'blur'`. |
| `missedRelease` | `'end'` | What a move holding none of the press's buttons ends the session as: `'end'` (released at that move), `'cancel'` (`'missedrelease'`), or a function asked at that move. |

`PointerSession` has `pointerId`, `active` (false once ended by any route), `cancel()` (reports `'aborted'`;
idempotent), and `capture()`, which takes capture now for a session opened with `capture: false`, one that leaves its
press's click alone until it becomes a drag.

| `PointerSessionCancelReason` | When |
|---|---|
| `'pointercancel'` | The browser canceled the pointer. |
| `'lostcapture'` | Capture was lost and `origin` has left the document. While it is still connected, losing capture changes nothing, since Chrome releases capture a beat before it delivers `pointerup`. |
| `'aborted'` | `cancel()`. |
| `'blur'` | The window lost focus. |
| `'missedrelease'` | A missed release, with `missedRelease: 'cancel'`. |
| `'superseded'` | A new press arrived on the same pointer, so the tracked one had ended somewhere unseen. |
| `'escape'` | Escape was pressed. |

**A missed release is read only when the press reported buttons.** Synthesized events often carry `buttons: 0` or
nothing, and reading a release out of those would end every such drag on its first move. Listeners go on the
origin's document in the capture phase, not on `origin`, so a captured element removed mid-drag does not strand the
session and a consumer's `stopPropagation` cannot either.

`swallowClick(target, opts?)` swallows the next click on or inside `target` in the capture phase, until the returned
function is called: the click a drag's release raises. `swallowNextClick(target, opts?)` swallows the click the
release being handled raises, if one comes, until the next press or key in its window or 500 ms. `SwallowClickOptions`
has `keepDefault` (default `false`): `true` stops the click reaching listeners but keeps a link's navigation or a
label's toggle.

`heldPointers(element): HeldPointers` (`@weasel-js/gestures`) answers which pointers are down on an element, pressed
on it or inside it with any button: `count()`, `has(pointerId)`, `subscribe(listener)`, and `release()`. Every reader
of one element shares one set of listeners; the last `release()` removes them. A move reporting no buttons drops a
pointer whose press reported some, and a window blur drops them all.

`onPointerEnd(down: PointerEvent, end: (e: PointerEvent) => void): () => void` (`@weasel-js/gestures`) calls `end` once,
when the pointer that made the press `down` is released or canceled, and returns a function that stops listening. Another
pointer's release is not it. It listens on the pressed element's own document, in the capture phase, so it works in a
popout and past a `stopPropagation`. Pass a React event's `nativeEvent`. It is for code that needs only the end of a press;
follow a drag with `openPointerSession`.

## Key state

A poll of which physical keys are down, for a game loop or character controller to read each step. It is raw input,
not routing: it sees every key whether or not a binding claims it. Key bindings are [§5.9](09-keys.md).

`createKeyState(): KeyState` makes one with nothing down; it hears nothing until attached.

| `KeyState` member | Answers |
|---|---|
| `isDown(code | codes)` | Whether any of these `KeyboardEvent.code`s is down. Codes name positions, so WASD stays in place on any layout. |
| `isKeyDown(key | keys)` | Whether a key down produced any of these `KeyboardEvent.key` values when pressed; single characters compare case-insensitively. A key with no `code` (virtual and IME keyboards) is seen only here. |
| `take(code | codes)` | Whether any was freshly pressed since last taken, clearing them. Autorepeat is not a press, and a press is taken once across every reader. |
| `codes()` | Every code down, as a live set: copy it to keep it. |
| `modifiers()` | `ModifierState` (`shift`, `ctrl`, `alt`, `meta`); the same object until one changes, so it serves as a `useSyncExternalStore` snapshot. |
| `subscribe(listener)` | Called on every change; returns the unsubscribe. |
| `release()` | Mark everything up and drop untaken presses. |
| `attach(target, options?)` | Listen on `window` or an element whose subtree has focus. Returns the detach, which also releases. |

`KeyStateAttachOptions`: `skipInEditable` (default `true`) ignores presses in a text input, textarea, or
contenteditable element, though their releases are always taken. An attachment outside a closed shadow root cannot
see editable targets inside it and takes their presses. To keep those presses out of the poll, attach it to an
element outside the component’s event path. `preventDefault` lists codes whose keydown and tracked keyup have their
default prevented, so Space and the arrows stop scrolling the page.

**Everything is released when the keyups can no longer arrive:** the window blurs, the document hides, or focus
leaves an element target. The modifier flags every key event carries override the modifier keys seen going down, so
a modifier released in another window is corrected on the next event. On an Apple platform, which sends no keyup for
a key released while Cmd is held, Meta coming up releases every key but the modifiers.

`useKeyState(options?: UseKeyStateOptions): KeyState` attaches one for the component's lifetime; its identity is
stable, so read it from a frame loop rather than rendering from it. `UseKeyStateOptions` adds `target`, a ref to an
element that scopes the poll to keys typed while focus is inside it, read after every render; omitted, the window.
`useKeyModifiers(options?)` returns the held `ModifierState` and re-renders when it changes, for chrome that draws
the modifiers.

## Leaving controls alone

A host's handlers leave a press or key to the control it belongs to.

| Function | Answers |
|---|---|
| `isEditableTarget(target)` | Whether the target, or the field focused in its shadow root, takes typed text: a textarea, an `<input>` of a text-entry type (an unknown or missing `type` is text), or a contenteditable element. |
| `focusedControlOwnsKey(e: KeyboardEvent)` | Whether the key belongs to the focused control: anything `activatesFocusedControl` says, a `<select>`'s type-ahead and navigation keys, a range input's or slider's unmodified navigation keys, a spin button's, or a radio's arrows. A select claims nothing else: Delete, Escape, and every modifier chord on one are still the page's. |
| `activatesFocusedControl(e: KeyboardEvent)` | Whether `e` is Space or Enter on a control that key activates: a button on either, a link on Enter, a checkbox on Space, and Enter on a checkbox or radio in a form. |
| `textOwnsChord(e, apple?)` | True on an Apple platform for Ctrl without Cmd, which in text is Cocoa's Emacs-style editing; always false elsewhere. |
| `isInControlWithin(target, host: Element)` | Whether `target` sits in a control of its own inside `host`: an element matching `CONTROL_SELECTOR`, or a label naming a control. The walk crosses open shadow roots and follows slotted elements, so pass `pressedElementOf(e)`, not `e.target`. |

`CONTROL_SELECTOR` lists the elements that handle their own press and keys: native buttons, inputs, selects,
textareas, links, `summary`, contenteditable elements, and the ARIA widget roles. `pressedElementOf(e)` is the first
entry of an event's composed path, inside open shadow roots where `target` names the host; read it during dispatch,
since the path is empty afterward. `focusedElementOf(target)` follows each open shadow root's `activeElement` down to
the innermost focused element. `clientScaleOf(el, rect?)` is how much ancestor transforms enlarge `el` on screen per
axis, client rect over layout box: 1 on an axis whose size is unknown, 0 on one a transform flattens.

## Telling an instance's own elements from a nested one's

A widget that can hold another of its kind, a dock in a dock's workspace or a form in a form's row, finds its parts by
these (`@weasel-js/gestures`). `boundary` is a selector every instance's root matches, such as `[data-toolbar-dock]`.

| Function | Answers |
|---|---|
| `instanceRootOf(el: Element, boundary: string)` | The instance `el` belongs to: the nearest element strictly above it that matches `boundary`, or `null`. An instance's root belongs to the instance around it. |
| `ownMatches(root, selector, boundary)` | The elements under `root` matching `selector`, in the order they are laid out, less those in a nested instance. A nested root that matches is `root`'s, and so is what is slotted into `root`, listed where its slot stands. Does not look into the shadow roots of elements under `root`. |
| `ownClosest(root, target, selector, boundary)` | `root`'s own element matching `selector` that `target` is or lies in. A target in a nested instance answers with the element of `root` holding that instance. `null` outside `root`, as for an event bubbling from a React portal, and never `root` itself. |

Every walk goes up as elements are laid out: out of a shadow root by its host, and from a slotted element to its slot.
`root` need not match `boundary`.

## Read from

`packages/gestures/src/index.ts` and `README.md`; `packages/gestures/src/recognizer/pointerRecognizer.ts`, `click.ts`,
`longPressHold.ts`, `multiTouch.ts`, `pressFacts.ts`, `samples.ts`, and `thresholds.ts`;
`packages/gestures/src/longPress/pressState.ts` and `pressRing.ts`; `packages/gestures/src/ui/inputEvent.ts`,
`bodyClassification.ts`, `match.ts`, `matchTarget.ts`, `specificity.ts`, `phase.ts`, `keyLetter.ts`,
`controlTarget.ts`, `ownElements.ts`, `keyOwner.ts`, `dragThreshold.ts`, `heldPointers.ts`, `pointerEnd.ts`, `eventElement.ts`, and `clientScale.ts`;
`packages/routing/package.json`, `src/index.ts`, `src/kitSettings.ts`, `src/vocabulary.ts`,
`src/interactions/pointerSession/` (`pointerSession.ts`, `escapeTakers.ts`, `swallowClick.ts`),
`src/interactions/dispatcher/routes/matcher.ts`, `longPressState.ts`, and the recognizer's construction in
`channels/pointer.ts`, and `src/ingestion/ingestItems.ts`; `packages/core/src/input/keyState.ts`, `useKeyState.ts`,
and `useKeyModifiers.ts`, and `packages/core/src/barrel/input.ts`, `routing.ts`, and `interactions.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how the dispatcher's channels build the key, wheel,
pinch, hover, carry, and drop events and fill `affordance`, `bodyTarget`, and `bodyKind` (§5.6); and
`startThresholdDrag`, the threshold drag built on a pointer session.
