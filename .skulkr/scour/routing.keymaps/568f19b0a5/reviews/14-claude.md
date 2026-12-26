## A cascading key that opens another keymap leaves the cascaded keymap open beneath it
- where: packages/routing/src/keymaps/keymapStack.ts:176 (settle)
- scenario: Keymap A is open, tapped, with `unbound: 'cascade'`. The user presses B's leader (say Alt+L), which A does not bind. `routeThroughKeymap` calls `cascaded()`, which queues `settle`, then the `none` pass runs B's leader and pushes B in the same input. When `settle` runs it finds a level opened by this input and returns early, so A is never closed. The stack is `[A, B]`; Escape on B brings A back as the live keymap, and its hint, overlay and bindings return. `KeymapUnbound` says `'cascade'` "closes the keymap and dispatches it as if none were", so the stack should be `[B]`. The exemption is right only for a level opened by A's own binding (`inputSeen`). A pointer stroke that went past A and opened B takes the same path through `inputSeen`.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/keymapStack.test.ts, packages/routing/src/keymaps/keymapStack.pbt.test.ts (its model copies the early return)
- size: function
- cause: exemption for levels the input opened also spares the tapped levels beneath a cascade
- confidence: sure

## On a Mac, a Ctrl-drag or Ctrl-click settles as a context menu at the press
- where: packages/routing/src/keymaps/capturePointer.ts:126 (capturePointer, `menu`)
- scenario: `captureGesture(el)` with its default kinds, on macOS. The user holds Ctrl and drags with the primary button. macOS raises the native `contextmenu` at the press; `nativeMenus.take` claims menus only for secondary presses, so it reaches `on.menu`, which settles at once as `{ kind: 'contextMenu', mods: { ctrl: true } }` before the pointer has moved. A Ctrl-drag can never be captured while `contextMenu` is among the kinds. The dispatcher does keep that press and opens a drag on it once it travels, and capture itself already holds back the same press-time menu for a secondary button so that a secondary drag can be captured. The menu of a primary press still held should wait for its release or its travel in the same way.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePresses.ts, packages/routing/src/keymaps/captureGesture.test.ts
- size: function
- cause: press-time menu deferred for secondary presses only
- confidence: sure

## `withoutPlainEscape` ignores a spec's `code`, so an Escape chip is listed or a working key is dropped
- where: packages/routing/src/keymaps/reservedEscape.ts:15 (withoutPlainEscape)
- scenario: Binding overrides may be specs with a `code`. (1) Override `{ kind: 'key', key: 'q', code: 'Escape' }`: `takesPlainEscape` is true by `code`, but only `key` is filtered, so the result still carries `code: 'Escape'`. `keymapShortcuts` and `keymapActionShortcuts` then draw a `Loupe ▸ Esc` chip, through `keySpecShortcuts` reading `code`, for a key that only closes the keymap. (2) Override `{ kind: 'key', key: 'Escape', code: 'KeyQ' }`: filtering leaves no `key`, so it returns `null` and the binding vanishes from the hint and the menus, though pressing the Q key matches by `code` and runs it.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts, packages/routing/src/keymaps/describeKeymap.test.ts
- size: function
- cause: `code` not filtered beside `key`
- confidence: sure

## An override of Escape with an optional modifier is hidden though its modified form runs
- where: packages/routing/src/keymaps/reservedEscape.ts:15 (withoutPlainEscape)
- scenario: A keymap binding is overridden with `{ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }` (the route `keyDown(Escape?shift)`). Only the plain keystroke is reserved: `routeThroughKeymap` offers Shift+Escape to the keymap, and the binding runs. `withoutPlainEscape` removes the Escape key altogether and returns `null`, so `runnableBindings`, documented as "the bindings that can run", drops it and the hint, the menus and the forge key list show nothing. It should keep Escape with the modifier required.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts, packages/routing/src/keymaps/describeKeymap.test.ts
- size: function
- cause: strips the key instead of its unmodified form
- confidence: sure

## The keymap hint omits keys a binding names only by `code`, which the menu chips show
- where: packages/routing/src/keymaps/describeKeymap.ts:128 (perKeycap)
- scenario: `perKeycap` expands `spec.key` alone, and `describeKeymap` takes only the first chip of each expansion. A keymap binding `{ kind: 'key', key: 'F13', code: ['F13', 'ShiftLeft'] }` gets one hint row, F13, while `keymapShortcuts` on the same definition gives two chips, F13 and Shift, since `keySpecShortcuts` adds the keycaps only `code` names. With `key: []` and `code: 'KeyX'`, which the types accept and the matcher fires on, the hint has no row at all while the menu shows X. Two lists of one keymap's keys disagree.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/actionShortcuts.ts, packages/routing/src/keymaps/describeKeymap.test.ts
- size: function
- cause: keycap expansion reads `key` and not `code`
- confidence: sure

## `keymapShortcuts` repeats a chip that `keymapActionShortcuts` gives once
- where: packages/routing/src/keymaps/describeKeymap.ts:215 (keymapShortcuts)
- scenario: A keymap binds one key to one action twice, for example `X` with `phase: 'initial'` and again with `phase: 'engaged'` and other params. `keymapShortcuts(def).get(id)` holds two identical `Loupe ▸ X` chips, so a menu row reads `Loupe ▸ X  Loupe ▸ X`. `keymapActionShortcuts`, documented as giving the keys "as `keymapShortcuts` draws them", goes through `bindingShortcuts`, which drops duplicates, and returns one.
- evidence: read
- severity: low
- size: line
- cause: no dedupe on one of two paths
- confidence: sure

## Capture takes the Enter that ends a Safari IME composition as the binding
- where: packages/routing/src/keymaps/captureGesture.ts:91 (captureGesture, keydown)
- scenario: `captureKey(window)` waits while a text field has focus and the user is composing Japanese in Safari. The Enter that confirms the composition arrives with `isComposing: false` and `keyCode: 229`. The guard tests only `isComposing` and `key === 'Process'`, so capture resolves to `{ kind: 'key', key: 'Enter' }`. The doc says a key an IME is composing is waited past, and the kit's own `imeKey` (`packages/ui-input/src/textCommit.ts:35`) tests `keyCode === 229` for exactly this event.
- evidence: read
- severity: low
- size: line
- cause: `keyCode` 229 not read as composition
- confidence: likely

## Capture of an element in another window never captures its pointer
- where: packages/routing/src/keymaps/capturePointer.ts:142 (capturePointer, pointerdown)
- scenario: `captureGesture(el)` where `el` lives in an iframe or a popout document. `target instanceof Element` tests this window's `Element`, so it is false for that element and `setPointerCapture` is skipped. The rest of the capture is built for such a target (`viewOf` listens at the element's own window). A drag released outside that window then delivers no `pointerup`, so the capture stays unsettled and the drag is dropped at the next move or press. The repo's `isElement` in `packages/gestures/src/ui/domNode.ts` is duck-typed for this reason.
- evidence: read
- severity: low
- size: line
- cause: cross-realm `instanceof`
- confidence: sure

## Capturing the ContextMenu key still lets its menu open on the page
- where: packages/routing/src/keymaps/guardRepeats.ts:24 (guardRepeats)
- scenario: `captureKey(el)` on Windows, and the user presses the ContextMenu key. The keydown is taken and the capture resolves to `{ key: 'ContextMenu' }`, but the browser raises that key's `contextmenu` event at its keyup. By then only the repeat guard is listening, and it handles `keydown`, `keyup` and `blur`, so the event reaches the page and the native menu, or a canvas's own context menu, opens over the binding editor. `captureGesture` documents that nothing else acts on what it takes.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/guardRepeats.ts
- size: function
- cause: a key's trailing `contextmenu` not guarded as a press's is
- confidence: likely

## The hint of an open keymap keeps the bindings it had when it opened
- where: packages/routing/src/keymaps/createKeymapContribution.ts:68 (leader `run`)
- scenario: A keymap is held open, or opened with `{ hold: true }`, and the host rerenders with a new `KeymapDef` whose bindings changed. The dispatcher routes the entry's current bindings, but the stack level holds the array the leader pushed, and `useOpenKeymap` describes that. The hint goes on listing keys that no longer run and omits the new ones until the keymap is reopened. Overrides keyed by position (`loupe#0`) are applied to the old array as well, so a row can show another binding's override.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/keymapStack.ts, packages/routing/src/keymaps/useOpenKeymap.ts
- size: design
- cause: bindings snapshotted on push rather than read from the installed entry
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

<!-- done: 10 findings, files read: 13 -->
