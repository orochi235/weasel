# 12. Gestures

Stoat's commands run from its buttons, its menus, and a few keys. The canvas itself still ignores the pointer:
click a box, or drag one, and nothing happens. The next chapters change that, and they start from the word Chapter
9 set aside, the **gesture**: the form input arrives in. This chapter is about gestures alone, before Chapter 13
binds them to actions.

Stoat gets a gesture log under its canvas. Press, drag, click, scroll, or type on the canvas, and the log writes
each gesture it sees as a **route**, a one-line string that names it, newest first. Hovering a row shows the route
as a sentence. The "Match route" field takes a route you type and marks the rows it matches:

```weasel-embed
chapter: 12
width: 832
height: 720
```

The log sits under the canvas, in `Stoat.tsx`:

```tsx
--8<-- "stoat/src/steps/12-gestures/Stoat.tsx:scene-canvas"
```

It is two new files: `watchGestures.ts` hears the input, and `GestureLog.tsx` writes it as routes and draws the
panel.

## Form, not meaning

A gesture says how input arrived and nothing about what should happen. A drag is a drag whether it ends up
moving a box, drawing a marquee, or panning the view; which of those it does is the action's business. Keeping
the two apart is what lets one action answer several gestures, and one gesture run different actions under
different tools.

weasel names these gestures, each by a `kind`:

| Kind | The input |
|---|---|
| `pointerDown` | A primary press, at the moment it goes down, before anyone knows whether it is a click or a drag. |
| `click` | A press and release that never traveled far enough to be a drag. |
| `doubleClick` | Two clicks close together in time and place. It comes after the second `click`. |
| `drag` | A press that traveled past the drag threshold, with a named button: primary, middle, or secondary. |
| `longPress` | A touch or pen press held still. A mouse held still is a slow click. |
| `hover` | The pointer moving with no button down, or leaving what it was over. |
| `wheel` | A turn of the wheel, or a two-finger scroll on a trackpad. |
| `pinch` | A trackpad pinch, reported as a scale. A pinch on a touchscreen arrives as fingers, so it is `multiTouch`. |
| `multiTouch`, `multiTouchTap` | Two or more fingers moving together, or tapping together. |
| `key`, `keyHeld` | A key going down; a key held down, from its keydown to its keyup. |
| `contextMenu` | A right-click, a Ctrl-click on Apple platforms, the menu key, or a long-press nothing else took. |
| `drop`, `paste` | Content arriving from outside the page, dropped on the canvas or pasted. |
| `carry` | A press that began elsewhere on the page and is carried over the canvas. |

Chapter 27 covers drop, paste, and carry, and Chapter 28 the context menu. [Gestures](reference/05-input/01-gestures.md#kinds)
has the fields each kind takes.

## Describing one

A **gesture spec**, `GestureSpec`, describes one gesture as an object, so that something can listen for it:
`{ kind: 'click', target: 'empty', mods: { shift: true } }` is a Shift-click on empty canvas. Every spec has a
`kind` and may add three things:

| Field | Says | Omitted |
|---|---|---|
| `mods` | Which modifier keys must be held, may be held, or must not be. | No modifier may be held. |
| `target` | What the pointer must be over. The key and multi-touch kinds, `drop`, and `paste` take none. | Anything. |
| `phase` | Whether the tool the spec belongs to must be idle or in the middle of a gesture of its own. | Either. |

**A spec with no `mods` matches only unmodified input.** `{ kind: 'key', key: 'Escape' }` does not fire on
Cmd+Escape. Each modifier is `true` (required), `'optional'`, or left out (forbidden), and `ANY_MODS` makes them
all optional, for a spec that reads the modifiers rather than filtering on them. The strict default is what lets
Shift-click and plain click run different actions without either one stealing the other.

`mod` is the platform's command key: Cmd on Apple platforms and Ctrl elsewhere. A spec that says `mod: true`
means Cmd on a Mac and Ctrl on Windows, which is what users of each expect. `isApplePlatform()` says which one
applies, and `modHeld(event)` asks whether an event holds it.

A target takes one of these forms:

| `target` | Matches a pointer over |
|---|---|
| `'empty'` | Empty canvas. |
| `'selected-body'`, `'unselected-body'` | A node that is, or is not, selected. |
| `` `kind:${k}` ``, `` `kind:${k}:selected` `` | A node of kind `k`, or one that is also selected. |
| `` `affordance:${k}` `` | A piece of chrome, such as a resize handle: `affordance:handle:nw`. |
| `{ kindOf }` | Whatever a predicate says, given what was hit. |

What the pointer is over comes from picking, which the canvas does as each press arrives (Chapter 18). Phases belong
to tools, which Chapter 16 brings. A spec that leaves both out matches everywhere, in any phase.

## Routes

A spec is precise but long. A **route** writes the same thing as a string short enough to put in a list:

```
[phase] gesture(arg) => target +required ?optional
```

`[*:*] click => empty +shift` is a Shift-click on empty canvas, by any tool, in any phase. The phase slot is
required: `[initial]` and `[engaged]` mean the binding's own tool is idle or mid-gesture, and `[*:*]` means any
tool in any phase. The gesture is the spec's `kind`, except that `key` is written `keyDown`. The arg is the
gesture's one parameter: a drag's button, a wheel's direction, a key, a finger count. A modifier written `+shift`
is required, `?shift` is allowed, and a modifier not written is forbidden, as in a spec.

Four functions move between the forms:

| Function | Does |
|---|---|
| `parseRoute(text)` | Reads a route into a `ParsedRoute`, filling in the slots it leaves out. Throws, naming the text, on anything the grammar does not accept. |
| `formatRoute(parsed)` | Writes a `ParsedRoute` back as its shortest string. |
| `routeToSpec(parsed)` | The `GestureSpec` a parsed route describes. |
| `describeRoute(parsed)` | An English sentence: `[*:*] click +shift` is "Fires when the user Shift-clicks anywhere." |

The log goes the other way, from an input to the route it is. `inputRouteOf(event)` builds a `ParsedRoute` from
an event. The gesture and its arg come from the event's kind, and every modifier held is required, with the
platform's command key written `mod`. The phase is `[*:*]`, since an event names no tool, and the target is `*`,
the wildcard, since what was under the pointer is for the surface to say. An event that only carries a gesture
along or ends one, such as a pointer move or a held key's release, has no route, and the answer is `null`. Any
other event's route matches it.

A route is what an inspector shows and what a list of bindings prints, so reading one is worth the practice.
[Routes](reference/05-input/01-gestures.md#routes) has the whole grammar, including how a key is written.

## Recognizing

The browser reports pointers, not gestures. It sends `pointerdown`, a run of `pointermove`s, and `pointerup`, and
which gesture those add up to depends on how far the pointer traveled, how long it was held, and what came
before. A **pointer recognizer** decides. `createPointerRecognizer(options)` makes one for a surface; the host
feeds it every pointer sample with `press`, `move`, `release`, and `cancel`, and it hands each gesture it
recognizes to a **sink** as an `InputEvent`, one normalized input keyed by its `kind`.

| What the pointer does | What the recognizer sends |
|---|---|
| Goes down with the primary button | `pointerdown` at once, marked `stage: 'press'`, which only `pointerDown` specs match. It holds a second copy back. |
| Travels 4 CSS pixels from the press | The held copy, which only `drag` specs match. The press is now a drag, and will make no click. |
| Comes up without having traveled | `click`, and `doubleclick` after it when the last click was under 600 ms earlier and under 8 CSS pixels away. |
| Stays down 500 ms, for a touch or pen | `longpress`, and a `contextmenu` at the same point if nothing handled it. |
| Is joined by a second finger | `multitouch`, and no finger's press goes on to click or start a drag. |

So **a press is dispatched twice**, and each copy matches one kind of spec: the first only `pointerDown`, the
second only `drag`. The log shows both, with every click and every primary drag above its own `pointerDown` row. The
exception is an ongoing action bound to `pointerDown`, which owns the press from there, so no click or drag comes of
it. An event's kind is lowercase, like the DOM's (`'doubleclick'`), where a spec's is camelCase (`'doubleClick'`).

The numbers are `DRAG_THRESHOLD_PX`, `DOUBLE_CLICK_MAX_MS`, `DOUBLE_CLICK_MAX_PX`, and `LONG_PRESS_MS`, and each
has an option on the recognizer that overrides it.
[The pointer recognizer](reference/05-input/02-recognizing-and-matching.md#the-pointer-recognizer) has the full
sequence, including how fingers make a multitouch gesture.

**The recognizer touches no DOM.** It listens to nothing and owns no timer of its own: the host feeds it samples,
supplies a clock, and converts points to world coordinates for it. That keeps it testable without a browser, and
lets a host that is not a canvas use it. Every canvas's **dispatcher**, the subject of Chapter 13, builds one. The
log builds a second beside it and feeds it the same events:

```ts
--8<-- "stoat/src/steps/12-gestures/watchGestures.ts"
```

The log listens on the document in the capture phase, which reaches it before the canvas's own listeners, and keeps
only events aimed inside the canvas element. Its sink answers `'unhandled'` to everything, since it acts on
nothing, and leaves out the moves and releases that only drive a gesture under way.

Not every gesture needs recognizing. A wheel turn and a keydown are already whole, so the host builds their
events itself, as `watchGestures` does. The context menu can come either way. The recognizer sends one for a
right-click or a long-press, and the browser sends its own `contextmenu` for those and for the menu key, which has
no press behind it. `nativeMenus`, from `@weasel-js/gestures`, says which press a browser's menu belongs to, so the
log adds only the keyboard's. Hovers come from the dispatcher, which knows what the pointer is over, so the log has
none.

A release can go missing, too: the button comes up over another window, and the document never hears it. A move that
holds none of the press's buttons gives it away, and the log ends the press there rather than write the next moves
as a drag.

The panel starts watching once the canvas has mounted. It converts points with Chapter 3's `canvas.clientToWorld`
and keeps a short list of the latest routes, counting a repeated input on the row it already has:

```tsx
--8<-- "stoat/src/steps/12-gestures/GestureLog.tsx:watch-gestures"
```

## Matching

A host that has an event and a spec needs to know whether the one is an instance of the other. `matchSpec(event,
spec)` answers that, comparing the phase, the kind, its arg, the modifiers, and the target. The "Match route" field
parses what you type, turns it into a spec, and marks every row whose event the spec matches:

```tsx
--8<-- "stoat/src/steps/12-gestures/GestureLog.tsx:read-route"
```

```tsx
--8<-- "stoat/src/steps/12-gestures/GestureLog.tsx:route-input"
```

The field is the kit's `Input`, which draws itself as invalid while the route does not parse, and the line under it
shows the route's sentence or the parser's error.

Try the strict rule. With a plain click and a Shift-click in the log, `[*:*] click` marks only the plain one, and
`[*:*] click ?shift` marks both. `[*:*] click => empty` marks neither, because the log's events carry no picked
target and a target the event does not report is no match. `[initial] click` marks nothing either: it names the
binding's own tool, and the log's spec belongs to none.

Several specs can match one input. `specificity(spec)` ranks them with four numbers compared left to right, the
higher winning, and the line under the field shows them for the route you type:

| Position | Counts | Scores |
|---|---|---|
| 1 | The target | 4 for an affordance; 3 for `kind:<k>:selected`; 2 for `kind:<k>`; 1 for empty canvas, a body, or a predicate; 0 for none. |
| 2 | The modifiers | One for each one required. |
| 3 | The phase | 1 for naming a tool and 1 for naming a phase; 0 for `[*:*]`. |
| 4 | The kind's own filter | 2 for a wheel or pinch direction, or a list of content types; 0 for a drag with any button; 1 otherwise. |

So `[*:*] click +shift` scores `0, 1, 0, 1` and beats `[*:*] click ?shift`, which scores `0, 0, 0, 1`. Specificity
is one step of the ranking Chapter 13 covers.
[Matching](reference/05-input/02-recognizing-and-matching.md#matching) lists each kind's rules.

## Under a drag

A drag needs more than a recognizer. Once a press is a drag, the pointer may leave the canvas, the window may lose
focus, the browser may cancel the pointer, or the release may never arrive. A **pointer session** owns those cases
for one held pointer. `openPointerSession(origin, down, callbacks)` listens on the document, so it hears the
pointer wherever it goes, and captures it to `origin`, which keeps hovers and clicks off whatever the drag passes
over. It ends in exactly one of two ways: `onEnd` on a release, or `onCancel` with a reason on Escape, a window
blur, or a canceled pointer. A release the document missed counts as a release unless the caller asks for a cancel.
Either way, the session has already released the capture and removed its listeners.

Every drag the kit runs sits on a session, so a canvas drag ends cleanly when you switch windows partway through.
Chapter 14 covers drags. [Pointer sessions](reference/05-input/02-recognizing-and-matching.md#pointer-sessions)
has the options and the cancel reasons.

## Keys that are not gestures

A key gesture fires as the key goes down. A game loop wants something else: on each step, whether the arrow keys
are down right now. `useKeyState()`, from `@weasel-js/core`, attaches a poll of the keys held and returns a
`KeyState` the loop reads: `isDown('KeyW')` asks by physical key, so WASD stays in place on any layout, and
`take(code)` reports a fresh press once. It sees every key, whether or not a binding takes it, and lets go of
everything when the window loses focus, since the keyups will not arrive. `useKeyModifiers()` returns the held
modifiers and renders again when they change, for chrome that shows them.
[Key state](reference/05-input/02-recognizing-and-matching.md#key-state) has the rest.

## Testing the step

```tsx
--8<-- "stoat/src/steps/12-gestures/Stoat.browser.test.tsx"
```

The tests dispatch pointer and wheel events on the canvas and read the log. A press released in place logs
`pointerDown` and then `click`; one that travels logs `pointerDown` and then `drag`, and no click. Two wheel turns
share a row, and a held Shift is written into the route. Typed routes mark rows by the strict modifier rule, and
a route without its phase slot shows the parser's error.
