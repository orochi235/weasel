---
packages: [gestures, routing, core]
---

# 5.1 Gestures

A **gesture** is a form of input: how input arrives, and nothing about what happens next. A click, a drag, a
wheel turn, a keystroke, a pinch, and a file dropped on the canvas are gestures. An **action** is what to do
([§5.3](03-actions.md)), and a **binding** joins a gesture to an action
([§5.5](05-bindings.md)), so the same drag can insert a rectangle under one tool and marquee-select
under another. A gesture is described by a **spec** (`GestureSpec`), an object a binding listens for, or by a
**route**, the same description as a string: `[initial] click => empty +shift`.

Specs, the route grammar, and the platform helpers come from `@weasel-js/gestures`, which has no React, no DOM,
and no scene, and depends only on `@weasel-js/registry`. `@weasel-js/routing` re-exports the route grammar and
`ANY_MODS` from its root, and adds `BETWEEN_GESTURES`, the browser-reserved chords, and the route registry; its
root is the pure half, with no React, and its React half is `@weasel-js/routing/react` (React is an optional peer,
`>=18`). Its `/internal` and `/testing/registerAction` subpaths hold nothing on this page. `@weasel-js/core`
re-exports most spec types, `ANY_MODS`, `hitPredicate`, `bodyPredicate`, `BETWEEN_GESTURES`, and the key sugar
from its root, and the route grammar and route registry from `@weasel-js/core/routing`. The spatial drag hooks
(`useDragRect`, `useDragRadial`, `useDragGesture`) are core's and need React.

How a gesture is recognized from pointer events (thresholds, the recognizer, long-press, multi-touch), how a spec
is matched against an event, and how several matches are ranked by `specificity` are
[§5.2](02-recognizing-and-matching.md). The dispatcher is [§5.6](06-the-dispatcher.md);
ongoing actions, [§5.7](07-ongoing-actions.md); keymaps, [§5.11](11-keymaps.md);
tools, [§5.12](12-tools.md); affordance claims, [§5.15](15-affordances-and-chrome.md).
Key handling, key repeat, and shortcut chips are [§5.9](09-keys.md); cursors, [§5.17](17-cursors.md). Drop, paste,
and carry as subjects are [§5.20](20-content-arriving.md); the context menu,
[§5.21](21-menus-on-a-canvas.md). The guide teaches gestures in
[Chapter 12](../../12-gestures.md).

## Kinds

`GestureSpec` is a union keyed by `kind`. The route grammar names the same gestures, with one difference: a spec's
`key` is the route's `keyDown`, and the route grammar's `keyUp` has no spec kind. `routeGestureForSpecKind(kind)`
and `specKindForRouteGesture(name)` convert, answering `undefined` where the other side has no name.

| Spec kind | Fields beyond `mods` and `phase` | The input |
|---|---|---|
| `click` (`ClickSpec`) | `target` | A press and release that never crossed the drag threshold. |
| `doubleClick` (`DoubleClickSpec`) | `target` | Two clicks less than `DOUBLE_CLICK_MAX_MS` (600) and `DOUBLE_CLICK_MAX_PX` (8) apart; fires after the second `click`. |
| `pointerDown` (`PointerDownSpec`) | `target` | A primary press, matched at down time, before it is known to be a click or a drag. |
| `drag` (`DragSpec`) | `button`, `target` | A press that travels past `DRAG_THRESHOLD_PX` (4 CSS pixels). |
| `longPress` (`LongPressSpec`) | `target` | A touch or pen press held `LONG_PRESS_MS` (500) without becoming a drag. |
| `hover` (`HoverSpec`) | `motion`, `held`, `target` | The pointer moving with no button pressed, or leaving what the binding targets. |
| `wheel` (`WheelSpec`) | `direction`, `target` | A wheel event. |
| `pinch` (`PinchSpec`) | `direction`, `target` | A pinch reported as a scale about a focal point (WebKit `gesturechange`, a trackpad pinch). |
| `multiTouch` (`MultiTouchSpec`) | `fingers` | A touch gesture with that many fingers. |
| `multiTouchTap` (`MultiTouchTapSpec`) | `fingers` | That many fingers down and up together within `TAP_THRESHOLD_PX`, sooner than a long-press. |
| `key` (`KeySpec`) | `key`, `code` | A keydown ([§5.9](09-keys.md)). |
| `keyHeld` (`KeyHeldSpec`) | `key`, `code` | A key held: keydown opens, keyup closes ([§5.9](09-keys.md)). |
| `contextMenu` (`ContextMenuSpec`) | `target` | A right-click; the dispatcher suppresses the native menu. |
| `drop` (`DropSpec`) | `types` | External content dropped from the OS. |
| `paste` (`PasteSpec`) | `types` | External content pasted from the system clipboard. |
| `carry` (`CarrySpec`) | `types`, `target` | A press begun elsewhere on the page and carried over the surface (`startCarry`). |

Rules that bite, per kind:

- **`pointerDown` owns the press only with an ongoing action.** An ongoing one starts at the press, hears every move
  with no threshold, and ends at the release; the press makes no drag, click, or long-press. Under an immediate one
  the same press goes on to open a drag or make a click. Bind one only when the effect must show while the button is
  still down; anything that can wait for the release belongs on `click`, which does not fire on a press that becomes
  a drag.
- **`drag` names its button.** `button` is `'primary'` (the default), `'middle'`, `'secondary'`, or `'*'` for any
  (`PointerButton`). A press with any other button than the primary makes no `pointerDown`, click, double click, or
  long-press: it is only ever a drag, or for the secondary button, its context menu.
- **`longPress` is touch and pen only.** A mouse held still is a slow click. A long-press that matches no binding is
  dispatched again as a context menu, so `contextMenu` bindings work under a finger.
- **`hover` claims nothing.** Every live hover binding that matches a move runs, not only the best, and the move
  still reaches the hover-cursor pump. There is no press to own, so it takes an immediate action, never an ongoing
  one. Its params carry `world`, `clientX` / `clientY`, `affordance`, `bodyTarget`, `mods`, and `held`.
    - `motion: 'leave'` (default `'move'`) fires when the pointer passes out of what the binding targets, onto
      something its `target` does not match or off the surface. With no `target`, only leaving the surface counts.
    - `held: 'optional'` fires pressed or not, `held: true` only pressed; omitted, a held pointer's moves belong to
      its drag and are not hovers. Leaving the surface is a leave whether or not a button is down.
- **`wheel` and `pinch` filter by direction.** A wheel's `'up'` is `deltaY < 0`, `'down'` is `deltaY > 0`; a pinch's
  `'out'` is scale above 1, `'in'` below. Both default to `'*'`. A touchscreen pinch arrives as pointers, so it is
  `multiTouch`, not `pinch`.
- **`types` filters by MIME glob.** On `drop` and `paste`, a spec matches when any item's MIME matches any glob;
  `'image/*'` matches the major type, anything else matches the whole type or the type without its parameters,
  case-insensitively, and `'*'` or `'*/*'` matches all (`mimeMatchesGlob`, `matchIngestTypes`). An item whose type
  the browser has not named yet (`UNKNOWN_MIME`) passes every glob. On `carry`, the globs filter the payload's
  `type`. Omitted or empty matches anything.
- **`carry` with a `target`** starts an ongoing action on the first step that is over its target, and fires an
  immediate action only on a release over it.

## Spatial drags { .react }

A spatial drag is a drag primitive that reports a shape rather than a point. They live in `@weasel-js/core` and
are input primitives: the caller decides what the shape means. A tool never runs one; it binds a `drag` spec to an
action ([§5.12](12-tools.md)). There is no lasso primitive: lasso selection is an action
(`lassoSelectAction` in `@weasel-js/editing`) bound to a plain `drag`.

| Hook | Reports | Controller `start` / `move` take |
|---|---|---|
| `useDragGesture(options)` | `DragGestureCtx`: `start`, `current` (`DragGesturePoint`: `worldX`, `worldY`, `clientX`, `clientY`), `modifiers`, `scratch`, and `phase` | `(point: DragGesturePoint, modifiers)` |
| `useDragRect(options)` | `DragRectCtx`: `start`, `current`, and `bounds`, the box between them with non-negative extents | `(worldX, worldY, modifiers)` |
| `useDragRadial(options)` | `DragRadialCtx`: `center`, `radius` (`Math.hypot` of the delta), and `rotation` (`Math.atan2` of the delta, 0 when the delta is zero) | `(worldX, worldY, modifiers)` |

Every controller has `start`, `move`, `end`, `cancel`, and `isActive`; `move` returns `false` when no gesture is
live. `useDragRect` and `useDragRadial` add `overlay`, the live shape as React state for drawing, `null` between
gestures. `dragPointOf(event, element, view?)` turns a pointer event into a `DragGesturePoint`, measured in the
element's content box, through `view` when one is given. It answers `null` while a transform flattens the element.

| Option | Default | Meaning |
|---|---|---|
| `initScratch` | `{}` | Builds the per-gesture `scratch` value. Required when the hook's `TScratch` is a type `{}` does not satisfy, such as `{ points: Point[] }`. |
| `onStart`, `onMove`, `onCancel` | none | Lifecycle callbacks, each given the live ctx. |
| `onEnd` | none | Given the end ctx. A pending release commits only when this returns `true`. An active release commits unless this returns `false`. |
| `onGestureStart`, `onGestureEnd(committed)` | none | Once per gesture. A `start()` during a live gesture replaces it as the same gesture: `onGestureStart` does not fire again, and the replaced one gets no `onCancel` or `onEnd`. |
| `thresholdReached` (`useDragGesture`) | none: active at `start()` | Asked on each move while `'pending'`; `true` or removal of the predicate makes it `'active'` and fires `onActivate` before that move's `onMove`. The end ctx's `wasSubThreshold` says it never got there. |
| `minBounds` (`useDragRect`) | `{ width: 0, height: 0 }` | The end ctx's `isSubThreshold` is true when the box is at or below it on either axis. |
| `minRadius` (`useDragRadial`) | 0 | The same for the radius. |

Every ctx is read-only except the contents of its `scratch`.
`DragRectCtx` also has `setStart(p)` and `setCurrent(p)`, which move a corner mid-gesture and redraw the overlay;
a tool re-anchors a drag this way without restarting it. A hook unmounting with a gesture live cancels it.

## `GestureSpec`

Every kind takes `mods` and `phase`; the pointer kinds, `wheel`, `pinch`, and `carry` also take `target`.

### Modifiers

```ts
type ModSpec = Partial<{
  alt: boolean | 'optional'; ctrl: boolean | 'optional'; meta: boolean | 'optional';
  mod: boolean | 'optional'; shift: boolean | 'optional';
}>;
```

**Matching is strict: a modifier not named must not be held.** A spec with no `mods` matches only unmodified input,
so `{ kind: 'key', key: 'Escape' }` does not fire on Cmd+Escape. `true` requires the modifier, `false` is the same as
omitting it, and `'optional'` accepts either.

- **`mod` is the platform key:** `meta` (Command) on an Apple platform, `ctrl` elsewhere. It folds into that key's
  own field, and where the two disagree the stronger wins (required over optional over forbidden), so
  `+mod ?ctrl` requires Ctrl off macOS. The other key reads its own field: `{ mod: true, meta: true }` is Ctrl+Win
  off Apple.
- **`ANY_MODS`** is every modifier `'optional'`: for a binding that reads its modifiers as data, or answers whatever
  is held.

| Helper | Answers |
|---|---|
| `isApplePlatform()` | Whether `mod` is Command: true on macOS, iPhone, and iPad; false where there is no `navigator`. The default `apple` argument of the matcher. |
| `modKey(apple?)` | `'meta'` or `'ctrl'`, the key `mod` stands for. |
| `modHeld(e, apple?)` | Whether an event holds `mod`. The other key is not read, so a Ctrl-click on a Mac, its secondary click, is never a Command-click. |
| `isContextPress(e, apple?)` | Whether a press opens the context menu: button 2, or Ctrl with the primary button on an Apple platform. |
| `pressButtonOf(e)` | The `PointerButton` a press was made with, or `null` for a button the browser keeps (back, forward). A pen's eraser presses as `'primary'`; an absent `button` is primary. |
| `isPrimaryPress(e)` | Whether `pressButtonOf(e)` is `'primary'`: a mouse's main button, a finger, or a pen's tip or eraser. |
| `stylusOf(src)` | The `pressure`, `tiltX`, and `tiltY` that `src` carries, as a partial that adds no `undefined` keys when spread. |

### Targets

`target` says what the pointer must be over. Omitted, any target matches.

| `TargetSpec` | Matches |
|---|---|
| `'empty'` | Empty canvas. |
| `'selected-body'`, `'unselected-body'` | The body of a selected or unselected node. |
| `` `kind:${k}` `` | A node whose kind is `k` (`'rect'`, an app's `'app:note'`), selected or not. |
| `` `kind:${k}:selected` `` | The same, and selected. Only the last `:selected` is a suffix, so a kind may contain colons. |
| `` `affordance:${k}` `` | An affordance hit whose `kind` is exactly `k`: the kit's are `handle:<corner>`, `'rotate-handle'`, `anchor:<i>`, `controlIn:<i>`, `controlOut:<i>`, and `layer:<id>` for a registered layer's widget. The parameter is part of the match. |
| `{ kindOf: TargetPredicate }` | Whatever the predicate says, given the affordance hit and the body class. |

The body forms read what a `classifyTarget` hook on the dispatcher found under the point (`BodyClassification`:
`bodyTarget`, `bodyKind`, `id`, and a `doubleClick` body when a double click names something else, such as the group
of a hit member); picking is [§5.16](16-picking.md). **An absent field is no match, never a
wildcard:** with no `classifyTarget`, every body and `kind:` form fails. `parseTargetSpec(spec)` resolves a target
to its form (`TargetSpecForm`), or `null` for a value the build does not know, which every caller treats as no match.

Build a predicate with one of two helpers, which differ under an exclusive affordance claim
([§5.15](15-affordances-and-chrome.md)), which bars every binding whose target does not read the
affordance:

| Builder | `readsAffordance` | Under an exclusive claim |
|---|---|---|
| `hitPredicate(fn: (hit, bodyTarget?) => boolean)` | `true` | Stays in contention. |
| `bodyPredicate(fn: (bodyTarget) => boolean)` | `false` | Barred: chrome over a body must not read as that body. |

### Phases

`phase` says when in a tool's gesture the spec is live. A tool is `'engaged'` while an action it began is in flight,
and `'initial'` otherwise (`RoutePhase`). Omitted, the spec is live in any phase.

| `PhaseSpec` | Live when |
|---|---|
| `'initial'`, `'engaged'`, `'*'` | The binding's own tool is idle, mid-gesture, or either. |
| `PhaseAtom[]` | Any atom holds (a union). An empty list holds always. |

A `PhaseAtom` is `{ channel, phase }`. `channel` is `'&'` for the binding's own tool, `'*'` for any tool, or a tool
id; `phase` is `'initial'`, `'engaged'`, or `'*'`. A `'*'` channel is `'engaged'` while any tool is engaged and
`'initial'` while none is. **A binding with no owning tool never matches a `'&'` atom**, so the shorthand forms
never fire for an ambient binding.

`BETWEEN_GESTURES` (`@weasel-js/routing`) is `[{ channel: '*', phase: 'initial' }]`: live only while no gesture is in
flight on any channel. The keys that edit the document carry it, so one pressed mid-drag cannot change what the
drag moves, and so do the bindings that would swap the tool out from under a drag.

## Routes

A route is a spec as a string, short enough to write inline and to show in a list:

```
route      = '[' phaseAtom (',' phaseAtom)* ']' gesture ('(' arg ')')? ('=>' target)? modAtom*
phaseAtom  = (channel ':')? ('initial' | 'engaged' | '*')     -- bare phase is '&:phase'
modAtom    = ('+' | '?') ('mod' | 'shift' | 'alt' | 'ctrl' | 'meta' | 'held')
```

| Route | Reads |
|---|---|
| `[initial] click => empty +shift` | Shift-click on empty canvas while the binding's tool is idle. |
| `[engaged] wheel` | Any wheel while the binding's tool is mid-gesture. |
| `[rect:engaged] wheel` | Any wheel while the `rect` tool is mid-gesture. |
| `[*:engaged] keyDown(Delete)` | Delete while any tool is mid-gesture. |
| `[initial,engaged] contextMenu => empty` | A right-click on empty canvas in either phase. |
| `[*:*] drag(middle)` | A middle-button drag, any tool, any phase. |

- **The phase slot is required.** `[*]` is `[&:*]`, which an ambient binding never matches; the loose form is `[*:*]`.
  A tool id may contain a colon (`stencil:box`): the atom splits on the last one.
- **`+` requires a modifier, `?` allows it, and absent forbids it**, as in `ModSpec`. `held` is a pressed button
  read the same way, and only `hover` takes it.
- **An omitted arg or target slot takes the gesture's default**, and `*` is the wildcard in either.
- **Reserved characters.** `!`, `@`, `#`, `$`, `%`, `^`, and `&` are reserved as sigils (`RESERVED_SIGILS`) and
  rejected; `+` and `?` are the active ones (`ACTIVE_SIGILS`). No tool id, channel, target, or arg may start with any
  of `RESERVED_ID_PREFIXES` (those and `*`), and no tool may be named `initial` or `engaged` (`RESERVED_ID_NAMES`).
- **The arg slot closes at the first unescaped `)` followed by a target, a modifier, or the end**, so
  `carry(A (B) C)` is the type `A (B) C`. Whitespace inside it is kept.
- **A backslash escapes a delimiter inside a value.** In an arg, `\)` and `\\`; in a `drop`, `carry`, or `paste`
  arg also `\|` and `\"`, and a balanced double-quoted run (a MIME parameter, `name="draft (1)|notes.txt"`) is opaque
  to both the closing paren and the `|` split. In a target, whitespace, a sigil, or `\\`:
  `click => affordance:layer:search\+replace`. Before any other character a backslash is itself, so `keyDown(\)` is
  still the backslash key. `formatRoute` writes the escape only where the raw text would not read back, and
  `encodeMimeList` / `decodeMimeList` write and split a MIME list arg.

### `GESTURE_DESCRIPTORS`

The table of gesture names the grammar accepts: whether a route's target slot applies, and the arg it carries.
Adding a gesture here is what makes it parseable. `getGestureDescriptor(name)` throws on an unknown name;
`isKnownGestureName(s)` guards a plain string.

| Name | Target | Arg: name, values, default |
|---|---|---|
| `click`, `pointerDown`, `doubleClick`, `contextMenu`, `longPress` | yes | none |
| `hover` | yes | `motion`: `move`, `leave`; `move` |
| `drag` | yes | `button`: `primary`, `middle`, `secondary`, `*`; `primary` |
| `wheel` | yes | `direction`: `up`, `down`, `*`; `*` |
| `pinch` | yes | `direction`: `in`, `out`, `*`; `*` |
| `keyDown`, `keyUp`, `keyHeld` | no | `key`: any key route; none |
| `multiTouch`, `multiTouchTap` | no | `fingers`: `2` to `10`; none |
| `drop`, `paste` | no | `types`: `|`-separated MIME globs; none |
| `carry` | yes | `types`: as `drop`; none |

An arg with no default is `'*'` when omitted.

### Key routes

A key gesture's arg is a small grammar of its own: `key ('?' optionalMod)*`. `keyDown(z?shift)` is Z with Shift
allowed. A leading `?` is the question-mark key. Space is written `Space`, the asterisk `Asterisk` (since `*` is the
wildcard), and `Esc` is accepted for `Escape`, in any case. A key route only widens: required modifiers go in the
route's own mod slot, and naming one modifier in both places throws.

| Function | Does |
|---|---|
| `parseKeyRoute(s)` | `ParsedKeyRoute` (`key`, `optionalMods`). Throws on an empty key, `*`, an unknown or a repeated modifier. |
| `formatKeyRoute(r)` | The canonical string back. |
| `keyRouteToSpec(r)` | A `KeySpec`, each optional modifier as `'optional'`. |
| `foldKeyRoute(parsed)` | A route's arg and modifiers with a key route's optional modifiers folded into the route's own, the key by the one name a route writes for it (`Esc` is `Escape`); `undefined` arg for the wildcard. |
| `keyRouteName(key)` | The name a route writes for a `KeyboardEvent.key`: `Space` for `' '`, `Asterisk` for `'*'`, else the key. |

### Parsing, writing, and converting

| Function | Signature | Rules |
|---|---|---|
| `parseRoute` | `(input: string) => ParsedRoute` | Fills the shorthand defaults. Throws, naming the input, on anything the grammar does not accept: a missing phase slot, an unknown gesture, an arg not in the descriptor's values, a target on a targetless gesture, a duplicate or unknown modifier, a reserved sigil, `held` on anything but `hover`. |
| `formatRoute` | `(r: ParsedRoute) => string` | The canonical string: shorthand phases, defaulted slots left out, modifiers in the order `mod`, `shift`, `alt`, `ctrl`, `meta`, then `held`. `parseRoute(formatRoute(r))` yields `r`. |
| `formatPhaseAtom` | `(a: PhaseAtom) => string` | `engaged` for the `'&'` channel, `rect:engaged` otherwise. |
| `routeToSpec` | `(parsed: ParsedRoute) => GestureSpec` | Wildcards become omitted fields (a `*` target, direction, or MIME list, and a `[*:*]` phase). A `drag` arg is the button, and its `*` is kept as `button: '*'`. Throws on `keyUp`, a key, finger-count, or hover-motion wildcard, a target that is not a `TargetSpec` form, an empty MIME glob, and a slot the gesture lacks (`held` off `hover`, an arg or a target the descriptor has none of), which a spec could only drop. |
| `inputRouteOf` | `(e: InputEvent, apple?) => ParsedRoute \| null` | The route an event matches: the gesture and arg from its kind, its held modifiers, `[*:*]` for the phase, and `*` for the target of a targeted gesture. A press with `stage: 'press'` is `pointerDown`, one without it a `drag` of its button; a hover with a button held is `+held`; a drop or paste names its items' MIME types, or `*` when one is not known. `null` exactly when no untargeted route matches the event (a pointer move, up, or cancel, a multi-touch end, a held key's release, a carry's move or leave, a hover that leaves for another view or has nowhere it left); otherwise `matchSpec(e, routeToSpec(route))` holds. `apple` defaults to `isApplePlatform()`. |
| `heldModifiersOf` | `(e: EventModifiers, apple?) => ParsedModifiers` | Each modifier an event holds, as `'required'`: the platform's command key as `mod`, the other of Cmd and Ctrl under its own name. |
| `describeRoute` | `(parsed, opts?) => string` | An English sentence: `[initial] click => empty +shift` is "Fires when the user Shift-clicks on empty canvas, while the tool is idle." The phase clause is left out when an atom leaves the route unrestricted. |
| `describeRouteParts` | `(parsed, opts?) => readonly RouteDescriptionPart[]` | The same as strings and `{ kind: 'term', label, definition }` parts, for a renderer that attaches tooltips to `idle` and `mid-gesture` (`ROUTE_TERMS`). |
| `collapseShiftPairs` | `(routes: readonly string[]) => string[]` | Folds two routes that match the same input but for `+shift` into one with `?shift`, the first keeping its place and spelling. Spellings the matcher reads alike count as the same: `Esc` and `escape`, phases in another order, a MIME list reordered or recased. Other modifiers are never folded. |
| `canonicalModifiers` | `(mods: ParsedModifiers) => string` | A stable key for a modifier map: names sorted, `name=req` pairs joined by `&`. |

`ParsedRoute` is `{ phases, gesture, arg, target, modifiers, held? }`. `arg` is `undefined` for a gesture with no
arg, and `target` for one with no target slot; `modifiers` is a `ParsedModifiers` map of `'required'` or `'optional'`
(`ModRequirement`), where an absent key is forbidden. `DescribeRouteOptions` has `capitalize` and `period`, both
default `true`; set both `false` to embed the sentence in another. `ROUTE_FIELD_DEFINITIONS` explains each slot, for
an inspector. `VALID_MOD_NAMES` and `MOD_NAME_SET` list the modifier names.

### Routes from bindings

`@weasel-js/routing` (and `@weasel-js/core/routing`) reads declared bindings back into routes, for inspectors and the
conflict check ([§5.5](05-bindings.md)):

| Function | Answers |
|---|---|
| `routesForSpec(spec)` | Every route string a spec declares, one per arg alternative (`key: ['ArrowUp', 'ArrowDown']` is two). `[]` for a kind the grammar cannot name; a route that would read back as another binding is left out. |
| `buildRouteRegistry(entries)` | One `RegistryEntry` per binding of each tool or contribution: `ownerId`, `actionId`, `gesture`, `phase` (`'initial'`, `'engaged'`, or `'any'`), `modifiers`, `arg`, `argAlternatives`, `target`, the `spec` by reference, and the binding's `views`, `params`, and `yields`. |

A `{ kindOf }` target has no route notation and reads as `PREDICATE_TARGET` (`'predicate'`).

## Writing a key spec by hand

Sugar for a key binding without the route grammar, from `@weasel-js/gestures` and core's root:

| Function | Returns |
|---|---|
| `key(shortcut)` | A `KeySpec` from `'Mod+Shift+K'`. Modifiers are case-insensitive: `Meta`, `Cmd`, `Command`, `Ctrl`, `Control`, `Alt`, `Option`, `Shift`, and `Mod`. A trailing `+` is the plus key (`'Mod++'`). Throws on an unknown modifier or no key. |
| `held(shortcut)` | The same as a `KeyHeldSpec`. |
| `unbound()` | `null`: a binding override that removes the binding. |
| `bindingSpec(input)` | The spec a `BindingOverrideInput` (a route string, a spec, or `null`) names. |
| `keySpecRoute(spec)` | The route string for a key spec, or `null` for one the grammar cannot spell: a `code`, more than one key, an empty phase list, or a key that does not read back. A spec is plain JSON, so store that one as it is. |

`formatShortcut(input, opts?)` writes a `ShortcutInput` (`key`, `mod`, `alt`, `shift`, `leader`) as one display
string: glyphs run together on macOS (`⌘⇧Z`), spelled out and joined with `+` elsewhere (`Ctrl+Shift+Z`), after any
keymap leading to it (`Loupe ▸ ⌘2`); `undefined` for `undefined`. `formatShortcutParts` gives the chips separately.
Reading chips from bindings is [§5.9](09-keys.md#showing-shortcuts).

## Browser-reserved chords

Some chords are taken by the browser or the desktop before a page sees them: reload, devtools, tab and window
commands, menu accelerators. A binding on one never fires for some users, so kit defaults avoid them.
`BROWSER_RESERVED_CHORDS` (`@weasel-js/routing`) lists the union across Chrome, Safari, Firefox, and Edge on macOS,
Windows, and Linux, and errs toward listing a chord.

| `ReservedChord` field | Meaning |
|---|---|
| `key` | The key, lowercase (`'r'`, `'tab'`, `'f12'`, `' '`). |
| `mod` | Cmd on macOS, Ctrl elsewhere, as in a `KeySpec`. |
| `ctrl` | The Ctrl key on every platform: beside Cmd on a Mac, the same key as `mod` elsewhere. |
| `alt`, `shift` | Those modifiers. |
| `meta` | The Windows or Super key, in chords taken off Apple platforms. |
| `platform` | `'apple'` or `'other'` when the chord is taken only there; absent, everywhere. |
| `use` | What takes it, for a message. |

`browserReservedChord(spec: KeySpec, apple = isApplePlatform())` answers the first reserved chord the spec can fire
on, or `null`. It reads `mod` and its platform key as one key, as the matcher does, and a `code` as the US-layout key
it names (`KeyR` is `r`).

## Read from

`packages/gestures/src/index.ts` and `README.md`; `packages/gestures/src/grammar/gestures.ts`, `specKinds.ts`,
`routeGrammar.ts`, `keyRouteGrammar.ts`, `routeToSpec.ts`, `inputRoute.ts`, `describeRoute.ts`, `canonicalModifiers.ts`,
`modifierNames.ts`, and `collapseShiftPairs.ts`; `packages/gestures/src/ui/spec.ts`, `phase.ts`, `platform.ts`,
`matchTarget.ts`, `keySugar.ts`, `bodyClassification.ts`, `formatShortcut.ts`, `pressButton.ts`, `stylus.ts`,
`ingestTypes.ts`, `dragThreshold.ts`, and the modifier and phase matchers in `match.ts`;
`packages/gestures/src/recognizer/thresholds.ts`; `packages/routing/src/index.ts`, `react.ts`, `package.json`,
`tools/routing/gestures.ts`, `routeGrammar.ts`, `index.ts`, and `reflection/registry.ts`,
`interactions/browserReservedKeys.ts`, and `interactions/actions/betweenGestures.ts`;
`packages/core/src/barrel/interactions.ts`, `barrel/routing.ts`, `import-shims/routing.ts`,
`interactions/gestures/dragGesture/`, `dragRect/`, and `dragRadial/` (2026-12-12).

Not yet covered here, and still to be read from the source: `ClaimableGesture` and the claim tokens it names
(§5.15); the `InputEvent` arms each kind produces and the press's two dispatch stages (§5.2); and `stage`,
`pointerGestureId`, and `multiTouchGestureId` on the dispatcher side (§5.6).
