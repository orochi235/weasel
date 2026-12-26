## captureGesture has no long-press threshold, so it reads a touch hold differently from the dispatcher it promises to match
- where: packages/routing/src/keymaps/capturePointer.ts:122 (capturePointer), with packages/routing/src/keymaps/captureGesture.ts:11 (CaptureGestureOptions)
- scenario: The host sets the `gestures.longPressMs` kit setting to 1000 and passes every threshold `captureGesture` accepts (`dragPx`, `doubleClickMs`, `doubleClickPx`). The user presses with a finger or pen for 700 ms and releases, with kinds `click` and `contextMenu`. The recognizer here is built without `longPressMs`, so it fires at the default `LONG_PRESS_MS` and the capture resolves `contextMenu`. The dispatcher (`channels/pointer.ts` passes `longPressMs` from the setting) reads the same press as a click. With a setting shorter than the default the error is reversed: a hold the canvas treats as a context menu is captured as a click. There is no option to correct it.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts, packages/routing/src/keymaps/captureGesture.ts
- size: function
- cause: one of the recognizer's thresholds not threaded through the capture's options
- confidence: sure

## A keymap hint leaves out the keys a binding names only by `code`, though the menu chips list them
- where: packages/routing/src/keymaps/describeKeymap.ts:110 (perKeycap)
- scenario: A keymap binding `{ kind: 'key', key: 'F13', code: 'ShiftLeft' }`, or `{ kind: 'key', key: '=', code: 'NumpadAdd' }`. The matcher fires on either the `key` or the `code`, and `keymapShortcuts` / `keymapActionShortcuts` give a chip for each through `keySpecShortcuts`, which adds keycaps only `code` names. `perKeycap` splits on `keycapsOf(spec.key)` alone and `describeKeymap` then takes `keySpecShortcut(spec)`, the first chip, so the hint has a row for the `key` only. With an empty key list and a code (`{ key: [], code: 'KeyQ' }`), which matches and has a chip, the hint has no row for the binding at all. Held keys have the same gap.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/describeKeymap.ts, packages/routing/src/interactions/actions/actionShortcuts.ts
- size: function
- cause: two answers to "which keycaps does this spec name", one ignoring `code`
- confidence: sure

## withoutPlainEscape filters `key` but ignores `code`, so it lists Escape as a keymap key or drops a binding that runs
- where: packages/routing/src/keymaps/reservedEscape.ts:17 (withoutPlainEscape)
- scenario: `takesPlainEscape` goes through `matchSpec`, which matches by `code` too, but the removal looks only at `key`. (1) An override `{ kind: 'key', key: 'x', code: 'Escape' }` comes back with `code: 'Escape'` intact, so `keymapShortcuts` and `keymapActionShortcuts` draw an Escape chip for the action, when Escape closes the keymap and never runs it. (2) An override `{ kind: 'key', key: 'Escape', code: 'KeyQ' }` filters `key` to nothing and returns `null`, so the binding vanishes from the hint and the chips, though pressing Q in the keymap matches its `code` and runs it.
- evidence: read
- severity: low
- size: function
- cause: match reads `key` or `code`, the strip reads `key` only
- confidence: sure

## withoutPlainEscape hides a binding that Shift+Escape still runs when its modifiers are optional
- where: packages/routing/src/keymaps/reservedEscape.ts:18 (withoutPlainEscape)
- scenario: An override `{ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }` on a keymap binding. It matches plain Escape, so the key is removed and the function returns `null`: "it names no other key". But the router reserves only an unmodified Escape (`isPlainEscape` in `keymapRoute.ts`), so Shift+Escape goes to the keymap's bindings, matches, and runs the action. The hint and every chip list omit a live key. The same key bound with `shift: true` is listed. With a key list (`['Escape', '=']`, shift optional) the Shift+Escape half is dropped silently in the same way.
- evidence: read
- severity: low
- size: function
- cause: strips the key rather than the unmodified form of it
- confidence: sure

## capturePointer never captures the pointer for a target in another window
- where: packages/routing/src/keymaps/capturePointer.ts:145 (capturePointer, `pointerdown` listener)
- scenario: `captureGesture(el)` where `el` lives in an iframe or a popout window while the script runs in the opener. `target instanceof Element` tests against the script's own realm and is false, so `setPointerCapture` is skipped. A drag that goes over a nested frame or off that window then gets no moves and no release: the capture stays waiting, and the drag is dropped as lost at the next move or press. The rest of the capture supports such targets (`viewOf` listens on the target's own window), as does the dispatcher.
- evidence: read
- severity: low
- size: line
- cause: cross-realm `instanceof`; gestures' `isElement` exists for this
- confidence: sure

## A tap's trailing click is matched by exact coordinates where the browser names no pointer, so it can reach the page
- where: packages/routing/src/keymaps/capturePresses.ts:76 (releasedPresses.owns)
- scenario: A touch tap is captured in a browser whose `click` is a plain `MouseEvent` with no `pointerId`. That click arrives in a task after the `pointerup`, so `m.now` is already false and ownership rests on `m.x === e.clientX && m.y === e.clientY`. Pointer events carry fractional coordinates and a `MouseEvent` click commonly carries whole ones, so a tap at 120.4, 88.7 whose click reports 120, 88 is not recognized. The click goes to the page: it presses the button the capture was started from, or whatever is under the finger, although the capture promises to take the click that follows a press. The menu path beside it (`nativeMenus`) compares within `TAP_THRESHOLD_PX`.
- evidence: read
- severity: low
- size: line
- cause: exact float equality between two event types' coordinates
- confidence: likely

## A finger drag cannot be captured on a target the page can scroll
- where: packages/routing/src/keymaps/capturePointer.ts:138 (capturePointer, `pointerdown` listener)
- scenario: `captureGesture(target, { kinds: ['drag'] })` on an ordinary element or on `window`, with no `touch-action: none`, and the user drags with a finger. `preventDefault` on `pointerdown` does not stop touch panning, so the browser starts scrolling and sends `pointercancel`. `capturePresses` reads that as a lost press and the capture goes on waiting, while the page scrolls under it. The doc says what the capture takes is kept so that nothing else acts on it; nothing here takes the touch events or sets `touch-action`, and the doc does not ask the host to.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePointer.ts, packages/routing/src/keymaps/capturePresses.ts
- size: function
- cause: native touch panning not suppressed during a capture
- confidence: likely

## describeGesture names one modifier twice when `mod` and the platform's own key are both required
- where: packages/routing/src/keymaps/describeKeymap.ts:69 (modWords)
- scenario: `describeGesture({ kind: 'click', mods: { mod: true, ctrl: true } }, { platform: 'windows' })` gives `Ctrl-Ctrl-click`, and `{ mod: true, meta: true }` on macOS gives `Cmd-Cmd-click`. The matcher (`modRequirements`) folds `mod` into that physical key, so the gesture is a single Ctrl-click or Cmd-click. Keymap hint rows show the doubled word too, including for keys, which always fall to words when `ctrl` or `meta` is required.
- evidence: read
- severity: low
- size: function
- cause: logical modifiers listed without folding `mod` into its physical key
- confidence: sure

## keymapShortcuts repeats a chip that keymapActionShortcuts gives once
- where: packages/routing/src/keymaps/describeKeymap.ts:172 (keymapShortcuts)
- scenario: A keymap binds one action to the same key twice, for example with different `phase`s, or an override moves one of an action's two bindings onto the other's key. `keymapShortcuts(def).get(id)` concatenates both bindings' chips and returns two identical ones, so a menu prints `Loupe ▸ 2` twice. `keymapActionShortcuts` for the same definition goes through `bindingShortcuts`, which drops duplicates, and returns one, though its doc says it gives the keys as `keymapShortcuts` draws them.
- evidence: read
- severity: low
- size: function
- cause: second implementation of `bindingShortcuts` without its deduplication
- confidence: sure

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
