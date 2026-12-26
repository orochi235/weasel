## A held press's native menu reaches the page in a browser whose `contextmenu` names no pointer
- where: packages/routing/src/keymaps/capturePresses.ts:151 (capturedPresses, the TRAILING listener)
- scenario: a browser that sends `contextmenu` as a plain MouseEvent (the case `menuPointerOf` returns `undefined` for, Safari among them). `captureGesture(el, { kinds: ['click', 'drag'] })`, then a Ctrl-press on a Mac or a touch hold. The menu arrives while the press is held: `menus.take(e)` answers only for secondary presses, `on.menu` ignores it since `contextMenu` is not asked for, `named` is `undefined` so the `live.has(named)` arm is skipped, and `released.owns` finds no released press. The event is not taken, the native menu opens over the captured press, and the click or drag is usually lost. The same happens after Escape settles mid-press. With a browser that names the pointer, `live.has(named)` takes it. It should be taken in both; `nativeMenus.heldFor(e)` already finds the held press by position and is not asked.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePresses.ts
- size: line
- cause: held-press ownership is asked only by pointer id, never by position
- confidence: sure

## The hint leaves out keys a binding names by `code`, which the menu chips show
- where: packages/routing/src/keymaps/describeKeymap.ts:105 (perKeycap, read by describeKeymap at :146)
- scenario: a keymap binding `{ kind: 'key', key: 'F13', code: ['F13', 'ArrowUp'] }`. `keymapShortcuts` and `keymapActionShortcuts` go through `keySpecShortcuts`, which adds a chip for each keycap only `code` names, so they give F13 and ArrowUp. `describeKeymap` splits the spec with `perKeycap`, which reads `spec.key` alone, then takes `keySpecShortcut(...)[0]`, so the hint has a row for F13 only. With `key: []` and `code: 'Digit1'`, both valid by type and matched by the dispatcher, `perKeycap` returns an empty list and the binding has no row at all, while the menu shows `Loupe ▸ 1`. The two should list the same keys.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: keycaps enumerated from `key` in one path and from `key` plus `code` in the other
- confidence: sure

## Removing plain Escape from an override ignores `code`, so it keeps Escape or drops a live key
- where: packages/routing/src/keymaps/reservedEscape.ts:17 (withoutPlainEscape)
- scenario: `takesPlainEscape` matches by `code` as well as `key`, but `withoutPlainEscape` filters `key` only. (1) An override `{ kind: 'key', key: 'x', code: ['KeyX', 'Escape'] }` comes back with `code` still naming Escape, so `keymapShortcuts` and `keymapActionShortcuts` draw an Esc chip for the action, a key that only ever closes the keymap. (2) An override `{ kind: 'key', key: 'Escape', code: 'KeyE' }` filters to no `key` and returns `null`, so the binding vanishes from the hint and the chips, though pressing E in the keymap still runs it by `code`.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/reservedEscape.ts
- size: function
- cause: Escape is detected by `key` and `code` but removed from `key` alone
- confidence: sure

## A binding of Escape with an optional modifier is listed as having no key, though Shift+Escape runs it
- where: packages/routing/src/keymaps/reservedEscape.ts:18 (withoutPlainEscape)
- scenario: a keymap binding overridden to `{ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }`. It matches a plain Escape, so `withoutPlainEscape` drops the key and returns `null`, and `runnableBindings` leaves the binding out of the hint, the chips and every key list. The router reserves only an unmodified Escape (`isPlainEscape` in keymapRoute.ts), so Shift+Escape goes to the keymap's bindings, matches, and runs the action. `runnableBindings` promises the bindings that can run.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts
- size: function
- cause: the whole key is removed where only its unmodified form is reserved
- confidence: sure

## A keymap opened by a `pointerDown` leader closes when that same press is released
- where: packages/routing/src/keymaps/keymapStack.ts:187 (settle's `opened` exemption); the type that allows it is `KeymapDef.leader` in packages/routing/src/keymaps/createKeymapContribution.ts:22
- scenario: `createKeymapContribution({ leader: { kind: 'pointerDown' }, ... })`, valid by `leader: GestureSpec`. The press dispatches in one batch and the leader opens the keymap. The release then dispatches a `click` in a batch of its own. The keymap does not bind it, so the router calls `inputSeen`, and since `openedIn` is the earlier batch's serial the level is not exempt and closes. The keymap is gone before the user can give it any input. The press that opened it should not count as the input it was opened for, or `leader` should refuse the kind.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/createKeymapContribution.ts, packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: design
- cause: one physical press is several raw inputs, and the exemption covers one
- confidence: sure

## A trailing click that names no pointer is matched by exact coordinates, so a tap's click can reach the page
- where: packages/routing/src/keymaps/capturePresses.ts:86 (releasedPresses.owns)
- scenario: a touch tap is captured in a browser whose `click` is a plain MouseEvent. The click arrives in a later task than the `pointerup`, so `m.now` is already false, and ownership rests on `m.x === e.clientX && m.y === e.clientY`. A `PointerEvent`'s coordinates may be fractional where a MouseEvent's are whole pixels, so 100.5 against 100 fails, and the click goes to the page and presses whatever is under it. The sibling question, whose press an unnamed `contextmenu` belongs to, is answered within `TAP_THRESHOLD_PX` (`menuIsOf` in nativeMenus.ts).
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePresses.ts
- size: line
- cause: exact equality on client coordinates of two event types
- confidence: likely

## An element from another window's document never gets the pointer captured
- where: packages/routing/src/keymaps/capturePointer.ts:146 (capturePointer, the pointerdown listener)
- scenario: `captureGesture(el, { kinds: ['drag'] })` where `el` lives in an iframe or a popout window's document. `target instanceof Element` tests this script's `Element`, so it is false and `setPointerCapture` is skipped. A drag that passes over a nested frame then stops sending moves and its release there is never heard, so the drag is dropped and the capture keeps waiting; the same drag on an element of the main document is captured. `isElement` in `@weasel-js/gestures` exists for this, and `viewOf` in the same feature already handles other windows.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: line
- cause: cross-realm `instanceof`
- confidence: sure

## The captured key's keyup goes to the page
- where: packages/routing/src/keymaps/guardRepeats.ts:38 (guardRepeats, onUp)
- scenario: a binding editor's focused "Rebind" button calls `captureKey(window)` and the user presses Space. The keydown and its autorepeat are taken, but `onUp` only ends the guard and never takes the matching `keyup`. A page handler that acts on keyup hears a release for a key it never saw go down, and in a browser that presses a button on Space's keyup whatever became of the keydown, the button is clicked again and a new capture starts. `captureGesture` says it takes the rest of what it captured so that nothing else acts on it, and for a pointer press it does take the release.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/guardRepeats.ts, packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: keyup observed but not taken
- confidence: likely

## An open keymap's hint keeps the bindings it was opened with after the keymap is redefined
- where: packages/routing/src/keymaps/createKeymapContribution.ts:68 (the leader's run), read at packages/routing/src/keymaps/useOpenKeymap.ts:24
- scenario: a host rebuilds its `KeymapDef` with different `bindings` (a feature toggled, props changed) while the keymap is held open, or open through `trigger('keymap.<id>', { hold: true })`. The dispatcher routes by the installed contribution's current bindings, but the level holds the array passed to `push`, and `useOpenKeymap` describes that. The hint goes on listing removed keys and omits new ones until the keymap is closed and reopened, though it does follow changes to actions and overrides.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/useOpenKeymap.ts, packages/routing/src/keymaps/keymapStack.ts
- size: design
- cause: bindings snapshotted at open instead of read from the live entry
- confidence: likely

## Files read
packages/routing/src/keymaps/captureGesture.ts
packages/routing/src/keymaps/captureKey.ts
packages/routing/src/keymaps/capturePointer.ts
packages/routing/src/keymaps/capturePresses.ts
packages/routing/src/keymaps/captureSpec.ts
packages/routing/src/keymaps/createKeymapContribution.ts
packages/routing/src/keymaps/describeKeymap.ts
packages/routing/src/keymaps/guardRepeats.ts
packages/routing/src/keymaps/index.ts
packages/routing/src/keymaps/keymapStack.ts
packages/routing/src/keymaps/reservedEscape.ts
packages/routing/src/keymaps/useInnermostKeymap.ts
packages/routing/src/keymaps/useOpenKeymap.ts

<!-- done: 9 findings, files read: 13 -->
