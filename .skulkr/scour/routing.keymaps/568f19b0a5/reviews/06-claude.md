# routing.keymaps findings

## A secondary-button drag can't be captured on macOS or Linux: the native `contextmenu` at press resolves `contextMenu` first
- where: packages/routing/src/keymaps/capturePointer.ts:162 (capturePointer, TRAILING listener)
- scenario: `captureGesture(el)` with the default kinds (`contextMenu` and `drag` both included). On macOS or Linux the user presses the right button and drags. Those platforms fire the native `contextmenu` on mousedown, so the TRAILING listener calls `done(contextMenu)` before the recognizer ever releases the buffered press as a drag. The capture resolves `{ kind: 'contextMenu' }` where it should resolve `{ kind: 'drag', button: 'secondary' }`, which the doc promises ("a middle or secondary drag keeps its `button`"). The dispatcher avoids this with `takeNativeMenu` (channels/pointer.ts:46, channels/contextMenu.ts:23): it defers a native menu that belongs to a secondary press still held, and the recognizer's own `contextmenu` on an in-place release (pointerRecognizer.ts:281) stands for it. So the capture and the dispatcher read the same input two different ways. On Windows the menu fires after mouseup and the drag is captured correctly.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: function
- cause: native contextmenu not deferred while a secondary press is held
- confidence: likely

## Whether a click followed by a quick drag captures the click or the drag depends on timing
- where: packages/routing/src/keymaps/capturePointer.ts:96 (capturePointer, `click` case and `pointerup` handler)
- scenario: with `click`, `doubleClick` and `drag` in the kinds, the user clicks and then, inside `doubleClickMs`, presses again and drags. The first click is held in `pendingClick` on a timer that started at the click. If the drag's release lands before the timer, `pointerup` calls `done(drag)` and the click that came first is dropped. If the release lands later, the timer resolves the click while the drag is still under way. The same input resolves to different specs depending on how fast the drag finishes. For keys the rule is stated: "a key pressed meanwhile settles on it", meaning the earlier click wins. The second press becoming a drag (the buffered `pointerdown` arriving in `recognized`) should flush the pending click the same way.
- evidence: read
- severity: low
- size: line
- cause: drag recognition does not flush pendingClick
- confidence: likely

## A second click outside the double-click distance replaces the first as the captured click
- where: packages/routing/src/keymaps/capturePointer.ts:97 (capturePointer, `click` case)
- scenario: with `click` and `doubleClick` in the kinds, the user clicks, then within `doubleClickMs` clicks again more than `doubleClickPx` away, for example Shift-clicking somewhere else. The recognizer reports a second `click`, not a `doubleclick`. The handler cancels the first click's timer, sets `pendingClick` to the second click and restarts the timer, so the capture resolves the second click's spec (here with `shift`). It should resolve the first click, which was already a finished gesture of a kind that was asked for.
- evidence: read
- severity: low
- size: line
- cause: a pending click is overwritten instead of settled
- confidence: likely

## `describeKeymap` names a binding's variant from its raw params, ignoring tuning params, unlike `actionShortcuts`
- where: packages/routing/src/keymaps/describeKeymap.ts:84 (describeKeymap, labelOf)
- scenario: an action is wrapped by a tuning that supplies a param its variants are keyed on, and a keymap binding gives only part of the params. `bindingShortcuts` (actionShortcuts.ts:76) matches variants against `invokedParams(action, resolveParams(opts.params))`, which includes the tuning's params. `labelOf` matches against `resolveParams(b.opts?.params)` alone, so the hint row shows the action's generic label (or no variant) while a menu shows the variant's key under the variant. Two places answer the same question differently.
- evidence: read
- severity: low
- size: line
- cause: variant matching duplicated without invokedParams
- confidence: likely

## A pointer row in a keymap hint drops the drag's button, so a middle drag and a primary drag both read "Drag"
- where: packages/routing/src/keymaps/describeKeymap.ts:61 (gestureWords)
- scenario: a keymap binds `{ kind: 'drag' }` to one action and `{ kind: 'drag', button: 'middle' }` (or `'secondary'`) to another. `gestureWords` looks the word up by `spec.kind` only, so both rows read "Drag" with different labels, and the hint can't tell the user which button does which. `DragSpec.button` (gestures spec.ts:175) is part of what the binding matches.
- evidence: read
- severity: low
- size: line
- cause: DragSpec.button not rendered
- confidence: sure

## `keymapShortcuts` gives every variant's key to one action id, so a variant's menu row can't pick its own key
- where: packages/routing/src/keymaps/describeKeymap.ts:118 (keymapShortcuts)
- scenario: a keymap binds `h` to `flip` with `{ axis: 'x' }` and `v` to `flip` with `{ axis: 'y' }`. `keymapShortcuts` returns `flip → [Loupe ▸ H, Loupe ▸ V]` with no params attached. A menu item for "Flip Horizontal" that reads this map shows both chips. Outside a keymap, `actionShortcuts(action, params)` filters by variant ("each variant of `flip` gets its own key"), so keymap keys break that rule. `describeKeymap` in the same file does resolve variants.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts, packages/forge/src/shell/keys/keyRows.ts
- size: function
- cause: chips keyed by action id without params
- confidence: likely

## Closes requested from a subscriber during the batch's replay are queued and never applied until a later input
- where: packages/routing/src/keymaps/keymapStack.ts:179 (batch)
- scenario: when the outermost `batch` ends it swaps `pending` for `[]` and replays the old ops with `depth = 1`. An op that calls `notify` runs the subscribers. If a subscriber reacts by calling `closeInnermost()`, `inputSeen()` or `cascaded()`, `later` sees `depth > 0` and pushes onto the new `pending`. Nothing drains that array: the loop is over the old copy, and `depth` then drops to 0. The close sits there until the end of some unrelated later input, or until `closeAll` throws it away, so the keymap stays open in the meantime.
- evidence: read
- severity: low
- size: function
- cause: replay at depth 1 re-queues into an undrained pending
- confidence: likely

## Files read
packages/routing/src/keymaps/captureGesture.ts
packages/routing/src/keymaps/captureKey.ts
packages/routing/src/keymaps/capturePointer.ts
packages/routing/src/keymaps/captureSpec.ts
packages/routing/src/keymaps/createKeymapContribution.ts
packages/routing/src/keymaps/describeKeymap.ts
packages/routing/src/keymaps/index.ts
packages/routing/src/keymaps/keymapStack.ts
packages/routing/src/keymaps/useInnermostKeymap.ts
packages/routing/src/keymaps/useOpenKeymap.ts

<!-- done: 7 findings, files read: 10 -->
