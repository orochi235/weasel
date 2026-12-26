---
packages: [routing, ui, core]
---

# 5.11 Keymaps

A **keymap** is a contribution whose bindings are live only while it is open: a set of keys, clicks, or drags
reached through one keystroke first, written `Loupe ▸ 2`. The keystroke that opens it is its **leader**, a
binding of an action of its own, `keymap.<id>`, on the hotkey tier. A tapped leader opens the keymap for the next
input; a held one keeps it open until the key comes up. A keymap may bind another keymap's leader, so the open
ones form a stack, one per surface, and only the innermost is live.

Everything that builds, opens, routes, and describes a keymap comes from `@weasel-js/routing`'s root, which needs
no React: `createKeymapContribution`, `keymapLeaderId`, `keymapLeaderBindingId`, `createKeymapStack`,
`KEYMAP_HOLD`, `describeKeymap`, `describeGesture`, `keymapShortcuts`, `keymapActionShortcuts`, `captureKey`,
`captureGesture`, and `DEFAULT_KEYMAP_UNBOUND`, with the types `KeymapDef`, `KeymapStack`, `OpenKeymap`,
`KeymapUnbound`, `KeymapVerdict`, `KeymapDescription`, `KeymapRow`, `DescribeKeymapOptions`, `CaptureKeyOptions`,
`CaptureGestureOptions`, `CaptureKind`, `CapturedSpec`, and `CaptureThresholds`. The one hook, `useOpenKeymap`,
is in `@weasel-js/routing/react` (React is routing's optional peer, `>=18`). `@weasel-js/core` re-exports from its
root all of these but `describeGesture`, `DEFAULT_KEYMAP_UNBOUND`, and `CaptureThresholds`; React is a required
peer of core. `KeymapHint` is a React component in `@weasel-js/ui`, from its root or
`@weasel-js/ui/components/KeymapHint`.

Bindings, their tiers, and binding overrides are [§5.5](05-bindings.md); the dispatcher's walk and the
`keymapPass` it runs under, [§5.6](06-the-dispatcher.md); which canvas gets a key, key specs, and shortcut chips,
[§5.9](09-keys.md); the scope a `keymaps` dep is read through, [§5.10](10-input-scopes.md); held-key previews,
which a keymap often binds, [§5.7](07-ongoing-actions.md); tools,
[§5.12](12-tools.md); contributions in general, and how a surface takes one,
[§5.13](13-contributions.md); the UI kit, [§11.1](../11-app-chrome/01-the-ui-kit.md). The
guide teaches keymaps in [Chapter 15](../../15-keys-scopes-and-keymaps.md).

## Building one

```ts
function createKeymapContribution<TOverlay = never>(def: KeymapDef<TOverlay>): Contribution<TOverlay>[]
```

It returns `[keymap entry, leader entry]`. Install both, with `<SceneCanvas ambient>` or `useTools`'s `ambient`.

| `KeymapDef` field | Shape | Default | Meaning |
|---|---|---|---|
| `id` | `string` | | The keymap entry's id. The leader action is `keymap.<id>`. |
| `label` | `string` | | What the hint and a shortcut chip's leader step call it. |
| `leader` | `GestureSpec | readonly GestureSpec[]` | | The keystroke or keystrokes that open it. A `keyHeld` spec is read as its `key` form: holding the key is what holds the keymap open. |
| `bindings` | `readonly GestureBinding[]` | | The keymap's own bindings. |
| `actions` | `readonly Action[]` | none | Actions the bindings name that are registered nowhere else. |
| `unbound` | `KeymapUnbound` | the `gestures.keymapUnbound` kit setting | What a key the keymap does not bind does ("Unbound input", below). |
| `overlay` | `TOverlay | TOverlay[]` | none | Drawn while this keymap is the innermost open. |
| `overlayPosition` | `OverlayPosition` | `'top'` | Where `overlay` sits in the layer stack. |

**It throws on a binding of plain Escape**, a `key` or `keyHeld` spec that matches Escape with no modifier held,
by any spelling of `key` or by `code`: Escape always closes a keymap.

What the two entries hold:

| Entry | `id` | `eligibility` | Holds |
|---|---|---|---|
| The keymap | `def.id` | `{ keymap: true }`, or `{ keymap: { unbound } }` when `def.unbound` is set | `bindings`, `presentation: { label }`, and `overlay` and `overlayPosition` when given |
| The leader | `<id>.leader` | `{ always: true }` | `actions`: the leader action, then `def.actions` |

The leader action:

| Field | Value |
|---|---|
| `id` | `keymapLeaderId(id)`, which is `keymap.<id>` |
| `label` | `Open <label> keys` |
| `scope` | `'hotkey'`, so it outranks what the active tool binds to the same key, and opens mid-gesture |
| `defaultBinding` | One `{ spec, opts: { id } }` per leader spec, a `keyHeld` turned to `key` |
| `requires`, `enabled` | `['keymaps']`; `NotApplicable` where no `keymaps` dep resolves |
| `invoker` | Immediate: pushes the keymap onto the `keymaps` stack, with its bindings for a hint to list |

`keymapLeaderBindingId(id, index = 0)` is the binding id a binding override rebinds a leader by:
`keymap.<id>.leader`, then `keymap.<id>.leader#1` for the second leader spec, and so on. The keymap's own
bindings take ids as any entry's do ([§5.5](05-bindings.md#binding-ids)); the kit's keymaps declare one per
binding, the bound action's id.

**Opening one from code.** `ActionParamSchema` types the leader's params as `{ hold?: boolean }` for every
`keymap.${string}` id. `trigger('keymap.<id>')` with no key opens the keymap tapped; with `{ hold: true }` it
opens it held by `KEYMAP_HOLD` (`'hold'`), which no key releases, so it stays open until Escape.

**Eligibility.** The keymap entry is live only while its id is the innermost open keymap, and then at the
`'hotkey'` tier (`liveScope`). A `capabilities` the active mode bars keeps it dead even then. Its overlay follows
the same rule.

The kit's keymaps, for their shape: editing's `PATHFINDER_KEYMAP` (leader Alt+P, by `code: 'KeyP'` since Alt+P
types `π` on a Mac; each key a `keyHeld` with `alt: 'optional'`, so it works with the leader tapped or held) and
labkit's `createLoupeKeymap` (leader Alt+L, plain `key` bindings).

## The stack

`createKeymapStack()` returns an empty `KeymapStack`. `useGestureDispatcher` makes one per surface and registers
it as the `keymaps` dep of the scope it dispatches for; a dispatcher context with no `keymaps` opens none.

| `OpenKeymap` member | Shape | Meaning |
|---|---|---|
| `id`, `label` | `string` | The keymap's. |
| `bindings` | `readonly GestureBinding[]` | As declared, for a hint to list. |
| `heldBy` | `string`, optional | The gesture id of the leader holding the level open, `key:<physical key>`, or `KEYMAP_HOLD`. Absent on a tapped level. |
| `usedWhileHeld` | `boolean` | Whether input arrived while held, so the leader's release closes the level. |

| `KeymapStack` member | Does |
|---|---|
| `open()` | Every open level, outermost first. Frozen snapshots, rebuilt on every change, so identity says nothing. |
| `innermost()` | The last level, or `null`. |
| `push(id, label, opts?)` | Opens a level. `opts.heldBy` holds it; `opts.bindings` default `[]`. Pushing an id already open closes it and every level above it first, so it starts over rather than stacking a copy. On a dispatcher's stack, a level whose id names an installed keymap entry shows that entry's bindings and label rather than those given, and goes on following them while open, so a keymap redefined while open lists what routing runs; `label` and `opts.bindings` are the fallback where no entry is installed. |
| `holdOpened(heldBy)` | Marks the tapped levels the current raw input opened as held by `heldBy`. False when it opened none. |
| `release(heldBy)` | The leader came up. If input reached its level meanwhile, closes it, the levels above it, and the tapped levels beneath; otherwise leaves it open, tapped, for one more input. |
| `closeInnermost()` | Closes the top level: Escape. Inside `batch`, that is the top level at the call that no earlier close took; levels opened later in the input stay. The close counts as input for the held levels left (not those the same input opened), so a leader released after it closes its level. |
| `inputSeen(passed?)` | A keymap took the input, or, with `passed`, a pointer stroke went past them: marks held levels used, and closes tapped levels down to the innermost held one. |
| `swallowed()` | A key no keymap binds was swallowed: held levels count it, nothing closes. |
| `spent()` | A gesture in flight took the keystroke first, as Escape canceling it: held levels count it, nothing closes. |
| `cascaded()` | The input went on past the keymaps: as `inputSeen(true)`, with the verdict `'cascaded'`. |
| `verdict()` | `KeymapVerdict`: `'taken'`, `'cascaded'`, or `null` before either, for the raw input in progress. |
| `closeAll()` | Closes every level and drops queued closes, called from a subscriber while they apply included. |
| `batch(fn)` | Runs `fn` as one raw input and returns its result. Nests. |
| `subscribe(listener)`, `getVersion()` | Change notification; the version bumps on every change. |

Rules that bite:

- **Closes apply when the raw input ends.** Inside `batch`, `closeInnermost`, `inputSeen`, and `cascaded` are
  queued and run as `batch` returns, so the `key` and `keyHeld` forms of one keystroke both see the keymap they
  arrived to. The keyboard channel runs each keystroke in a batch.
- **A level the current input opened is exempt** from that input's `inputSeen`: the leader is part of the
  input, not the input the keymap was opened for. It still counts as input for held levels beneath it. Only that
  level is: when the innermost keymap's own binding opened it, the tapped levels beneath stay, since nested leaders
  stack; when the input went past the keymaps (`cascaded`, `inputSeen(true)`) into another keymap's leader, the tapped
  levels beneath it close down to the innermost held one, as that input was their next one too.
- **The verdict rules the second half.** While a verdict stands, the `keyHeld` half of a keystroke whose `key`
  half the keymap took is `'unhandled'`, and the half of one it cascaded routes past the keymap. The verdict
  resets at the end of the batch.

## Tap and hold

The keyboard channel tells a tapped leader from a held one (`keymapKeys`):

1. A keystroke dispatches. If it opened levels, the channel calls `holdOpened('key:<physical key>')`, so the
   levels it opened are held while the key is down.
2. Each input that reaches the keymap marks the held levels used.
3. At the key's keyup the channel calls `release`. A level that saw input closes, with the tapped levels beneath
   it; one that saw none stays open, tapped, so the next input closes it.

So tapping the leader opens the keymap for one input, and holding it keeps the keymap open through any number of
inputs until the key comes up.

- **Autorepeat is dropped** for a leader still down and for a key whose keystroke closed a keymap: the repeats
  would otherwise reach what the key does outside it.
- **Cmd stands in for a missing keyup.** macOS sends no keyup for a key released while Cmd is down, so a leader
  that went down with Cmd held, or was down when Cmd went down, is released by Cmd's own keyup.
- **Every level closes** when the window loses focus and when the dispatcher is disposed (`closeAll`).
- **A press that opens a keymap is spent.** A leader may be a pointer gesture, by its definition or a binding
  override. A `pointerDown` leader opens its keymap at the press, and the pointer channel then treats the press as
  one that opened a gesture: no click, drag, or long-press comes of it, so its own release neither closes the
  keymap nor runs a click the keymap binds. The keymap stays open, tapped, for the next input. A press whose
  `pointerDown` action opens no keymap is still followed by its click.

## Routing while one is open

While a keymap is open, an input that starts no gesture of its own goes through `routeThroughKeymap`: a pass over
the innermost keymap's bindings alone (`keymapPass: 'only'`), then, depending on the input, nothing or a pass
over every binding but the keymap's (`'none'`). The passes share one memo of variants asked
([§5.6](06-the-dispatcher.md)). A `hover` is never routed through a keymap.

| Input | What happens |
|---|---|
| A key typed in a text field | Routes past the keymap (`'none'`) and closes nothing; a chord there is text. |
| A key the surface hears only because the pointer is over it | Routes past the keymap: the keymap belongs to whoever holds the keys. |
| Anything, when the open keymap's entry is uninstalled or its mode bars it | Closes every level, then routes as if none were open. |
| Plain Escape | Closes the innermost keymap. With a gesture in flight it first goes past the keymap; if that ends the gesture, the keystroke is spent and nothing closes. |
| Input one of the keymap's bindings fires on | Runs. Tapped levels close; held ones stay open. |
| A `key` whose `keyHeld` form the keymap would fire on | Left for that half, which takes it. |
| A bare modifier, a Ctrl or Cmd chord, or Tab | Routes past the keymap and closes nothing: copy, paste, and focus keep working. |
| Any other key the keymap does not bind | `'modal'`: swallowed, keymap stays open. `'cascade'`: tapped levels close and the key routes past the keymap. |
| A press the keymap may yet take as a click, double click, long-press, or context menu | Held back, so no tool starts a drag on it. A mouse's primary press never counts a long-press, and counts a context menu only for a Ctrl-press on Apple. A secondary press counts only its context menu; a middle press, nothing. |
| Any other pointer input | Routes past the keymap. A click, double click, long-press, context menu, multitouch, or a press something handled counts as input and closes tapped levels; a wheel does not. |

Two exceptions keep a pointer stroke from counting: a click the keymap passes on that may be the first of a
double click it binds, and a long-press nothing took when the keymap binds the context menu the recognizer
falls back to.

**A keystroke AltGr typed** reaches an open keymap, while this surface holds the keys, only as the character it
typed, its Ctrl and Alt dropped; outside a keymap the chord as reported is tried first.

### Unbound input

`KeymapUnbound` is `'modal' | 'cascade'`. Which applies, first found:

| Source | Set by |
|---|---|
| The keymap's own `eligibility.keymap.unbound` | `KeymapDef.unbound` |
| The `gestures.keymapUnbound` kit setting | The host's kit settings; the dispatcher reads it per input as its context's `leaderUnbound` |
| `DEFAULT_KEYMAP_UNBOUND` | `'modal'` |

The kit setting is declared in `gestureKitSettingsSchema` as "Keys a keymap does not bind", with the choices
"Ignore them" (`'modal'`) and "Close it and pass them on" (`'cascade'`). A held level survives a cascade: only the
tapped levels above it close.

## Describing one

What a hint, a menu, or a binding list shows for a keymap. Each function reads bindings under the binding
overrides in force (`ResolvedBindingOverrides`, default none), so a rebound key shows as rebound.

| Function | Returns |
|---|---|
| `describeKeymap(level, actions, overrides?, opts?)` | `KeymapDescription` for an `OpenKeymap`: its rows, Escape first. |
| `describeGesture(spec, opts?)` | A gesture in words, modifiers first as `opts.platform`'s keyboard prints them: `Cmd-click`, `Scroll up`, `Ctrl-1`. `undefined` for a kind with no word, such as `hover`. |
| `keymapShortcuts(def, overrides?)` | `ReadonlyMap<string, readonly ShortcutInput[]>`: every `key` binding in `def` as a chip, by action id, each carrying its path through the keymap. An action's entry holds the keys of all its variants. |
| `keymapActionShortcuts(def, action, params?, overrides?)` | The keys in `def` that run `action`, drawn the same way. With `params`, only the keys whose binding runs it with those values, so each variant gets its own. |

| `KeymapDescription` field | Meaning |
|---|---|
| `id`, `label` | The level's. |
| `held` | Whether something holds the level open (`heldBy` is set). |
| `rows` | `readonly KeymapRow[]` |

| `KeymapRow` field | Meaning |
|---|---|
| `shortcut` | A `ShortcutInput`, for a `key` binding a chip can draw. |
| `gesture` | The gesture in words, for any other binding. |
| `label` | What it does. |

- **Escape comes first**: the Escape chip, labeled `Close`.
- **A row's label** is the bound variant's label where the binding picks a variant by its params (Flip
  Horizontal), else the action's label, else the bare `actionId` when `actions` lacks it.
- **A binding naming several keys** (`key: ['Delete', 'Backspace']`) gets a row for each, less the ones that are
  spellings of one keycap (`['[', '{']`).
- **Plain Escape in a binding override is left out**, here and in the leader-path chips below, since it closes the
  keymap rather than running the binding. Only that one keystroke is, however the spec names it: the override's
  other keys stay, whether named by `key` or `code` (`{ key: 'Escape', code: 'KeyQ' }` lists Q), and Escape with a
  modifier the override marks optional is listed with it required (`Escape?shift` lists Shift+Escape).
- **A binding with no words is left out**: one that is no chip and whose kind `describeGesture` has no word for.
- **Gesture words** name a drag's non-primary button (`middle-drag`, `right-drag`), a wheel's or pinch's
  direction (`scroll up`), and a touch's fingers (`two-finger tap`). A `keyHeld` is `Hold` and its key. `DescribeKeymapOptions.platform` defaults to the
  detected platform.
- **The leader path.** `keymapShortcuts` and `keymapActionShortcuts` set each chip's `leader` to
  `[{ label: def.label, shortcut }]`, the first leader binding a chip can draw, under the overrides. `shortcut` is
  absent when there is none: the leader is unbound, needs Ctrl or Meta as such, or is a pointer gesture. The key
  keeps its path, since `trigger('keymap.<id>')` can still open the keymap. `formatShortcut` writes a chip with a leader as `Loupe ▸ 2`
  ([§5.9](09-keys.md#showing-shortcuts)).

## Reading the open keymap { .react }

```ts
function useOpenKeymap(): KeymapDescription | null
```

The innermost keymap open on the canvas in scope, described by `describeKeymap` with the scope's actions and
binding overrides, or `null` while none is open. It re-renders as keymaps open and close and as the actions and
overrides change. It reads the `keymaps` dep through the dep registry in scope, so call it inside the canvas's
input scope ([§5.10](10-input-scopes.md)); it follows the stack registered after its first render.

### `KeymapHint` { .react }

```ts
interface KeymapHintProps { className?: string }
```

| Prop | Default | Effect |
|---|---|---|
| `className` | none | A class for the root, to place it. Where the hint docks is the host's choice. |

It lists `useOpenKeymap()`'s result: the keymap's label, then each row as `ShortcutKeys` for a `shortcut`, or the
gesture's words, beside its label. The root is a `role="status"` live region labeled by the title while a keymap
is open; with none open it stays mounted and empty, so the keys are announced when they appear. Mount it inside
the canvas's input scope.

## Capturing a binding

For a binding editor: wait for the next input on an element and read it back as a spec. Write a captured key
with `keySpecRoute` (`@weasel-js/gestures`) to persist it as a binding override
([§5.5](05-bindings.md#binding-overrides)).

| Function | Resolves to |
|---|---|
| `captureGesture(target, opts?)` | `CapturedSpec | null`: the next input on `target` of one of `opts.kinds`. |
| `captureKey(target, opts?)` | `KeySpec | KeyHeldSpec | null`: `captureGesture` for a keystroke alone, leaving the pointer to the page. |

`CaptureKind` is `'key' | 'keyHeld' | 'click' | 'doubleClick' | 'drag' | 'contextMenu'`; `CapturedSpec` is the
matching union of spec types.

| `CaptureGestureOptions` field | Default | Meaning |
|---|---|---|
| `kinds` | `key`, `click`, `doubleClick`, `drag`, `contextMenu` | The kinds to take; input of any other kind is waited past. A keystroke is taken as `key` when both `key` and `keyHeld` are listed. |
| `signal` | none | Aborting stops listening and resolves `null`. |
| `apple` | the detected platform | Whether Cmd is `mod`. |
| `dragPx` | `DRAG_THRESHOLD_PX` | Travel that makes a press a drag, in CSS px; pass the `gestures.dragPx` kit setting. |
| `doubleClickMs` | `DOUBLE_CLICK_MAX_MS` | Pass the `gestures.doubleClickMs` kit setting. |
| `doubleClickPx` | `DOUBLE_CLICK_MAX_PX` | Pass the `gestures.doubleClickPx` kit setting. |
| `longPressMs` | `LONG_PRESS_MS` | How long a touch or pen is held to make a long press, read as a context menu; pass the `gestures.longPressMs` kit setting. |
| `tapPx` | `TAP_THRESHOLD_PX` | How far a tap may travel, and how near a press a native menu opens to count as its; pass the `gestures.tapPx` kit setting. |

`CaptureKeyOptions` is `{ held?, signal?, apple? }`; `held: true` captures `keyHeld` instead of `key`.
`CaptureThresholds` is the five threshold fields alone, the whole set the dispatcher's pointer channel reads from
the kit settings.

- **Modifiers come back as a spec's**, the platform's primary one as `mod`.
- **A key is read as the dispatcher matches a chord** (`chordKey`), less the Ctrl and Alt of a character AltGr
  typed.
- **Waited past:** a bare modifier key, a dead key, a key an IME is composing, and the autorepeat of a key held
  from before the capture.
- **Plain Escape, or an abort, resolves `null`.**
- **A press goes through the dispatcher's own recognizer**, so a click and a drag part where they do on a canvas,
  at its drag threshold. A middle or secondary drag keeps its `button`.
- **A held press's native menu waits on the press**, matched by the pointer it names or, from a browser that names
  none, by where it opened: a touch or pen hold's is its long press, and a mouse press's (Ctrl on a Mac) is a
  context menu if the press is released in place, a drag if it travels. Either way the page never sees it.
- **A press ends as a drag's does**: on its release anywhere on the page, or, with nothing captured, when the
  browser cancels it, the pointer is pressed again, a move shows its button already up, or the window loses focus.
- **A touch drag is not a pan**: while `drag` is among the kinds, a touch that starts on `target` has its
  `touchstart` and `touchmove` `preventDefault`ed, until the capture settles and no press it took is held, as a
  canvas's `touch-action: none` does. A tap still resolves as a click, from the pointer events.
- **A click waits for a double click** only when both kinds are asked for; a key pressed meanwhile, Escape
  included, settles on the click.
- **What it takes is kept from the page** (`preventDefault` and `stopImmediatePropagation`, in the capture phase), so no
  other listener on `target` hears it but a capture-phase one added before the capture: the
  `click`, `auxclick`, `dblclick`, and `contextmenu` a browser follows a press with, and the rest of a press,
  or of the key's press, still to come when it settles: the key's autorepeat, its keyup, and, for a key that opens
  a menu (ContextMenu, Shift+F10), the `contextmenu` the browser raises for it. A back or forward button's press, and a click made by
  a key or a script, go to the page. It leaves the pointer alone when no pointer kind is asked for, and keys other than
  Escape when no key kind is.

## Read from

`packages/routing/src/keymaps/`: `index.ts`, `keymapStack.ts`, `createKeymapContribution.ts`, `describeKeymap.ts`,
`useInnermostKeymap.ts`, `useOpenKeymap.ts`, `captureGesture.ts`, `captureKey.ts`, `capturePointer.ts`, `capturePresses.ts`,
`guardKeyPress.ts`, and `captureSpec.ts`; `packages/routing/src/interactions/dispatcher/`: `channels/keymapKeys.ts`, `channels/keyboard.ts`
(autorepeat, AltGr), `keymapRoute.ts`, `dispatcher.ts` (the passes), `walk.ts` (`keymapPass`), `dispatcherApi.ts`,
`attachInput.ts` (`closeAll`), and `useGestureDispatcher.tsx` (the stack and `leaderUnbound`);
`packages/routing/src/contributions/types.ts`, `eligibility.ts`, and `useContributions.ts` (overlays);
`packages/routing/src/kitSettings.ts`; `packages/routing/src/index.ts`, `src/react.ts`, and `package.json`;
`packages/ui/src/components/KeymapHint/KeymapHint.tsx` and `index.ts`, and `packages/ui/src/index.ts`;
`packages/editing/src/actions/pathfinder/keymap.ts`; `packages/labkit/src/loupe/lens/lensActionDefs.ts`;
`packages/core/src/barrel/routing.ts` and `renderer.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how the dispatch trace records an input a keymap
settled without a walk (`keymapSettledRecord`), and how prediction (`predict.ts`) routes through an open keymap
without closing it (`KeymapPasses.quiet`).
