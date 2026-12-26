## A cascaded key that opens another keymap leaves the cascaded keymap open beneath it
- where: packages/routing/src/keymaps/keymapStack.ts:158 (settle, reached from `cascaded`)
- scenario: keymap A (`unbound: 'cascade'`) is open, tapped. The user presses Alt+P, the leader of keymap B, which A does not bind. `routeThroughKeymap` calls `cascaded()` (queues `settle`) and then dispatches the key past A, so B's leader pushes B in the same input. When `settle` runs it finds a level opened by this input and returns before `withoutTapped`, so the levels are [A, B]. Escape then closes B and A is innermost again, taking the next key. `KeymapUnbound` says `'cascade'` "closes the keymap and dispatches it as if none were" open, so A should be gone and Escape should leave no keymap open. The exemption is right for A binding B's leader itself (`inputSeen`), but `cascaded` shares it.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/keymapStack.ts, packages/routing/src/keymaps/keymapStack.pbt.test.ts
- size: function
- cause: the opened-this-input exemption skips closing the tapped levels beneath, for a cascade as for a handled key
- confidence: sure

## `withoutPlainEscape` looks only at `key`, so a spec that names Escape by `code`, or another key by `code`, is described wrongly
- where: packages/routing/src/keymaps/reservedEscape.ts:17 (withoutPlainEscape)
- scenario: `takesPlainEscape` matches by `code` as well as `key`, but the filter drops only spellings in `key`. (1) An override `{ kind: 'key', key: 'a', code: 'Escape' }` comes back with `code: 'Escape'` still on it, so `keymapShortcuts` and `keymapActionShortcuts` draw an Escape chip (`keySpecShortcuts` adds a keycap for each `code`) for a key that closes the keymap. (2) An override `{ kind: 'key', key: 'Escape', code: 'KeyE' }` leaves no `key`, so the result is `null` and the binding disappears from the hint and every chip, though pressing E in the keymap runs it. It should drop `Escape` from `code` and keep the spec while a code remains.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts, packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: `code` ignored when removing Escape
- confidence: sure

## An override that takes Escape with an optional modifier is listed as if it never ran, though the modified Escape runs it
- where: packages/routing/src/keymaps/reservedEscape.ts:15 (withoutPlainEscape)
- scenario: an override of a keymap binding `{ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }`. With the keymap open, Shift+Escape is not a plain Escape for `routeThroughKeymap` (`isPlainEscape` needs no modifier held), so it is offered to the keymap and runs the binding. `withoutPlainEscape` returns `null` for the spec, so `runnableBindings`, documented as "the bindings that can run in `keymap`", leaves it out, and the hint and menus show no key. The same happens with `key: ['Escape', 'x']`: only `x` is listed. It should be listed as Shift+Escape.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/reservedEscape.ts
- size: function
- cause: a spec that also matches a plain Escape is treated as matching nothing else
- confidence: sure

## A keymap's hint leaves out keys a binding names by `code`, which its menu chips show
- where: packages/routing/src/keymaps/describeKeymap.ts:104 (perKeycap)
- scenario: a keymap binding `{ kind: 'key', key: 'Delete', code: ['Delete', 'Backspace'] }`, or `{ key: 'F13', code: 'ShiftLeft' }`. Both keys run it. `keymapShortcuts` and `keymapActionShortcuts` go through `keySpecShortcuts`, which adds a chip for each keycap only `code` names, so they give two chips. `describeKeymap` splits with `perKeycap`, which reads `spec.key` alone, so the hint has one row. A spec with `key: []` and `code: 'KeyA'` gets a chip and no row at all. Both should list the same keys.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts, packages/routing/src/interactions/actions/actionShortcuts.ts
- size: function
- cause: two different keycap enumerations, one ignoring `code`
- confidence: sure

## `keymapShortcuts` repeats a chip that `keymapActionShortcuts` gives once
- where: packages/routing/src/keymaps/describeKeymap.ts:176 (keymapShortcuts)
- scenario: a keymap binds one action to the same key twice, with different phases (`{ key: '1', phase: [initial] }` and `{ key: '1', phase: [engaged] }`), or an override moves one of an action's two bindings onto the other's key. `keymapShortcuts(def).get(id)` holds two identical chips, `Loupe ▸ 1` twice, because it appends each binding's chips with no check. `keymapActionShortcuts` for the same action goes through `bindingShortcuts`, which emits identical chips once. The two should agree.
- evidence: read
- severity: low
- size: line
- cause: chips concatenated without the dedupe `bindingShortcuts` does
- confidence: sure

## `describeGesture` names one modifier key twice when a spec asks for it as `mod` and by its own name
- where: packages/routing/src/keymaps/describeKeymap.ts:69 (modWords)
- scenario: `describeGesture({ kind: 'click', mods: { mod: true, ctrl: true } }, { platform: 'windows' })` gives `Ctrl-Ctrl-click`, and `{ mod: true, meta: true }` on macOS gives `Cmd-Cmd-click`. The matcher folds `mod` into the platform key's own field (`modRequirements`), so each spec asks for one key and should read `Ctrl-click` / `Cmd-click`. A key spec that falls to `keyWords` has the same problem: `{ key: '1', mods: { mod: true, ctrl: true } }` reads `Ctrl-Ctrl-1` off a Mac.
- evidence: read
- severity: low
- size: line
- cause: `mod` not resolved to its physical key before listing modifiers
- confidence: sure

## On a Mac, a Control-drag is captured as a right-click as soon as it is pressed
- where: packages/routing/src/keymaps/capturePointer.ts:123 (capturePointer, `menu` handler)
- scenario: `captureGesture(el)` with its default kinds, on macOS; the user presses the primary button with Control held and drags. macOS raises the native `contextmenu` at the press. That press is a primary one, so `nativeMenus.take` returns false, `on.menu` settles at once, and the capture resolves `{ kind: 'contextMenu', mods: { ctrl: true } }` before the pointer moves. A secondary-button press gets the opposite treatment: its menu at the press is held back so a secondary drag can still be told apart ("captures a secondary drag even when the menu event arrives at the press, as on macOS and Linux"). So a binding editor cannot capture a Ctrl+drag on a Mac while `contextMenu` is among the kinds, though `drag` was asked for and `{ kind: 'drag', mods: { ctrl: true } }` is a valid binding. It should wait for the release and settle on a drag or a context menu by travel.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts, packages/routing/src/keymaps/capturePresses.ts
- size: function
- cause: the menu of a held primary press settles immediately rather than waiting for the press to resolve
- confidence: likely

## A waiting capture blocks the page's own context menu when a right-click elsewhere soon follows one on the target
- where: packages/routing/src/keymaps/capturePresses.ts:121 (capturedPresses, window `pointerdown` listener)
- scenario: `captureGesture(el, { kinds: ['drag'] })` on macOS or Linux. The user right-clicks `el`: the menu comes while the press is held, so `nativeMenus` records the press as released at pointerup, still owed a menu. Within 500 ms they right-click another part of the page. The window `pointerdown` listener forgets the released mark, but nothing tells `menus` (its `pressed` runs only for presses the capture takes). The new press's `contextmenu` names the same mouse pointer id, so `menus.take(e)` returns true and the event is prevented and stopped: neither the page's menu nor the browser's opens. It belongs to a press the capture never took and should go to the page.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePresses.ts, packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
- size: function
- cause: a later press does not clear the released secondary press in `nativeMenus`
- confidence: sure

## A capture on an element in another window or an iframe never takes pointer capture
- where: packages/routing/src/keymaps/capturePointer.ts:140 (capturePointer, `pointerdown` listener)
- scenario: a binding editor rendered into a popout window or an iframe from the opener's script calls `captureGesture(el)`. `el` is an `Element` of that window's realm, so `target instanceof Element` is false and `setPointerCapture` is skipped. A drag that passes over a nested frame, or is let go off that window, can then lose its moves and release, which the comment says the call prevents, and the drag is dropped as a missed release. The rest of the code is realm-safe: `viewOf` tests `nodeType`, and `attachInput` provides for "an iframe or a popout's canvas".
- evidence: read
- severity: low
- size: line
- cause: `instanceof` against this script's realm
- confidence: likely

## A touch drag on an ordinary element is not captured, because the browser pans instead
- where: packages/routing/src/keymaps/capturePointer.ts:130 (capturePointer, `pointerdown` listener)
- scenario: `captureGesture(button, { kinds: ['click', 'drag'] })` on a phone or tablet, on a scrollable page; the user drags a finger on the button. `preventDefault` on `pointerdown` does not stop touch panning, only `touch-action` does, so the browser starts a scroll and sends `pointercancel`. `lost` cancels the press and the capture goes on waiting while the page scrolls. The drag asked for never resolves. Neither the function nor its docs set `touch-action` or tell the caller to.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePointer.ts, packages/routing/src/keymaps/captureGesture.ts, docs/guide/content/reference/05-input/11-keymaps.md
- size: function
- cause: touch panning is not turned off on the target
- confidence: likely

## The hint of an open keymap keeps the bindings it opened with after the keymap is replaced or removed
- where: packages/routing/src/keymaps/useOpenKeymap.ts:22 (useOpenKeymap)
- scenario: a keymap is held open (its leader held, or `trigger('keymap.x', { hold: true })`) and the host re-renders with a rebuilt contribution whose bindings changed, or without the keymap at all. Dispatch routes by the installed entry, so the new keys run and the old ones do not. The hook describes `open.bindings`, the list `createKeymapContribution`'s leader copied into the stack at `push`, and follows only the stack, the actions and the overrides, so the hint lists dead keys and omits live ones. With the entry removed it goes on showing the keymap until the next input makes `routeThroughKeymap` call `closeAll`.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/useOpenKeymap.ts, packages/routing/src/keymaps/keymapStack.ts, packages/routing/src/keymaps/createKeymapContribution.ts
- size: design
- cause: bindings snapshotted at push while dispatch reads the live entry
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

<!-- done: 11 findings, files read: 13 -->
