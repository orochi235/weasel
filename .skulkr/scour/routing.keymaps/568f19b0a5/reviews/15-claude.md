## `withoutPlainEscape` reads only `key`, so an override that names a `code` lists Escape, or loses the key that does run
- where: packages/routing/src/keymaps/reservedEscape.ts:15 (withoutPlainEscape)
- scenario: `takesPlainEscape` matches by `code` as well as `key`, but the strip filters `spec.key` alone and leaves `code` as it was. (1) Override `{ kind: 'key', key: 'q', code: 'Escape' }` comes back with `code: 'Escape'` still on it, so `keymapShortcuts` / `keymapActionShortcuts` (through `keySpecShortcuts`) list a chip `Loupe ▸ Esc` for a key that only closes the keymap. (2) Override `{ kind: 'key', key: 'Escape', code: 'KeyX' }` (or `code: ['Escape', 'KeyX']`) returns `null`, so `runnableBindings` and `describeKeymap` drop the binding, though pressing X inside the keymap runs it. It should strip Escape from both fields and answer `null` only when neither names another key.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts, packages/routing/src/keymaps/describeKeymap.test.ts
- size: function
- cause: `code` ignored when stripping a key the match read by `code`
- confidence: sure

## An override of Escape with an optional modifier vanishes from every list, though Shift+Escape still runs it
- where: packages/routing/src/keymaps/reservedEscape.ts:15 (withoutPlainEscape)
- scenario: override a keymap binding with `{ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }` (the route `keyDown(Escape?shift)`). Only a plain Escape is reserved: `routeThroughKeymap` offers Shift+Escape to the keymap, where the binding matches and runs. `withoutPlainEscape` sees that the spec matches a plain Escape, removes the key altogether and returns `null`, so `runnableBindings`, the hint and the shortcut chips say the action has no key. It should keep the spec with the optional modifier required (`Shift+Escape`), as `key('Shift+Escape')` is kept.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts
- size: function
- cause: strips the key rather than the plain chord
- confidence: sure

## The keymap hint leaves out a key only a binding's `code` names, which `keymapShortcuts` lists
- where: packages/routing/src/keymaps/describeKeymap.ts:104 (perKeycap)
- scenario: `perKeycap` promises the spec "once per keycap it names" but reads `keycapsOf(spec.key)` alone, while `keySpecShortcuts` adds the keycaps only `code` names. A binding `{ kind: 'key', key: 'F13', code: 'ShiftLeft' }` (or `{ key: 'x', code: ['KeyX', 'Numpad1'] }`) gives two chips from `keymapShortcuts` and one row from `describeKeymap`, so the hint hides a working key; the same `keyHeld` binding loses it everywhere `perKeycap` is used, forge's key list included. With `key: []` and a `code`, `describeKeymap` gives no row at all while `keymapShortcuts` gives a chip.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts, packages/routing/src/interactions/actions/actionShortcuts.ts
- size: function
- cause: two readers of a key spec's keycaps, one ignoring `code`
- confidence: sure

## `keymapShortcuts` repeats a chip that `keymapActionShortcuts` gives once
- where: packages/routing/src/keymaps/describeKeymap.ts:176 (keymapShortcuts)
- scenario: a keymap binds one action to the same key twice, told apart by `phase` or params (`{ key: 'x', phase: [{ channel: '*', phase: 'initial' }] }` and `{ key: 'x', phase: [{ channel: '*', phase: 'engaged' }] }`, or an override that moves one binding onto the other's key). `keymapShortcuts(def).get(id)` holds two identical `Loupe ▸ X` chips, so a menu draws the shortcut twice; `keymapActionShortcuts(def, action)` runs through `bindingShortcuts`, which drops the repeat. The latter is documented as drawing the keys "as keymapShortcuts draws them".
- evidence: read
- severity: low
- size: function
- cause: chips concatenated without the shared dedupe
- confidence: sure

## Escape does not count as input for the held keymaps beneath the one it closes
- where: packages/routing/src/keymaps/keymapStack.ts:195 (closeInnermost)
- scenario: hold leader A (level `a`, held, unused). Press a Ctrl or Cmd chord that is another keymap's leader: it goes past the open keymap by the `'none'` pass, which marks nothing used, and opens level `b` on top (a programmatic `trigger('keymap.b')` does the same). Press Escape: `closeInnermost` removes `b` and leaves `a` with `usedWhileHeld: false`. Release A: `release('key:…')` takes the unused branch and leaves `a` open as a tapped level, so the next plain key goes to a keymap the user has let go of. `swallowed`, `spent`, `inputSeen` and `cascaded` all count a keystroke against held levels; Escape alone does not, against `OpenKeymap.usedWhileHeld` ("whether input arrived while the leader was held").
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/keymapStack.ts, packages/routing/src/keymaps/keymapStack.test.ts
- size: function
- cause: closeInnermost skips markUsed for the levels left
- confidence: sure

## A `pointerDown` leader opens a keymap that its own press then closes or triggers
- where: packages/routing/src/keymaps/createKeymapContribution.ts:22 (KeymapDef.leader)
- scenario: `leader` is typed `GestureSpec`, so `leader: { kind: 'pointerDown' }` is accepted. The leader is an immediate action, which does not own the press, so the press opens the keymap in one raw input and its release dispatches a `click` in a later one. `routeThroughKeymap` treats that click as the next stroke: `inputSeen` closes the tapped level, so the keymap never stays open past the press; if the keymap binds `click`, the leader's own release runs that binding. A `hover` leader likewise reopens the keymap on every move. The field is described as "the keystroke, or keystrokes, that open it"; the type should refuse the kinds that cannot open one.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/createKeymapContribution.ts, docs/guide/content/reference/05-input/11-keymaps.md
- size: design
- cause: leader type wider than the gestures that can open a keymap
- confidence: sure

## A captured tap's click reaches the page when the browser names no pointer and rounds the click's position
- where: packages/routing/src/keymaps/capturePresses.ts:71 (releasedPresses.owns)
- scenario: capture `click` on a touch screen in a browser whose `click` is a plain `MouseEvent` (Safari before clicks became pointer events). A tap's click arrives in a task after `pointerup`, so `m.now` is false and ownership rests on `m.x === e.clientX && m.y === e.clientY`. Touch `pointerup` coordinates are fractional and the click's are whole pixels, or moved onto the element tapped, so exact equality fails, `owns` answers false, and the click goes through to the page: tapping the binding editor's own button starts the capture again, or presses whatever is under it. `nativeMenus` answers the same question for a browser that names no pointer within `TAP_THRESHOLD_PX`; this should allow a tolerance too.
- evidence: read
- severity: medium
- size: line
- cause: exact comparison of fractional and rounded client coordinates
- confidence: likely

## `capturePointer` never captures the pointer for a target in another window's document
- where: packages/routing/src/keymaps/capturePointer.ts:146 (pointerdown listener)
- scenario: `captureGesture(el, { kinds: ['drag'] })` with `el` in a same-origin iframe or a popup the host renders into. `target instanceof Element` tests this window's `Element`, which a node of another realm is not, so `setPointerCapture` is skipped without a sign. A drag that passes over a nested frame or leaves that window then stops delivering its moves and its release, and the capture stays pending or loses the press. The rest of the capture does support such a target (`viewOf` listens on the target's own window), and `isElement` from `@weasel-js/gestures` exists for this test ("from this window's document or any other").
- evidence: read
- severity: low
- size: line
- cause: realm-bound instanceof
- confidence: sure

## The keyup of a captured key, and the menu the ContextMenu key raises on it, still act on the page
- where: packages/routing/src/keymaps/guardRepeats.ts:33 (onUp)
- scenario: `captureGesture` says what it takes is stopped "so nothing else acts on it", and it keeps taking the rest of a captured press, but for a key it takes only the keydown and its autorepeat. `onUp` ends the guard and lets the keyup through. (1) With the default kinds on Windows, the keyboard's menu key is captured as `{ kind: 'key', key: 'ContextMenu' }` at its keydown; the browser raises `contextmenu` at the keyup, after the capture has removed its listeners, so the native menu opens over the editor. (2) A page handler or a focused control that acts on keyup (Space on a control activated at keyup) runs on the very key just recorded, which can restart the capture.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/guardRepeats.ts, packages/routing/src/keymaps/captureGesture.ts
- size: function
- cause: the guard covers autorepeat but not the key's release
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
