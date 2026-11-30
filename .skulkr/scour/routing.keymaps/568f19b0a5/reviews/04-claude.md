## Native `contextmenu` settles a capture on a secondary press the dispatcher would read as a drag
- where: packages/routing/src/keymaps/capturePointer.ts:162 (capturePointer, TRAILING listener)
- scenario: macOS or Linux, default kinds: press the right button and drag. The browser fires `contextmenu` while the button is still down, and the TRAILING listener calls `done(contextMenu)` at the press, so a secondary drag can never be captured there even though the docs promise "a middle or secondary drag keeps its `button`". On Windows with kinds `['click', 'contextMenu']` (no `drag`), a right-drag released elsewhere gets the native `contextmenu` just after `pointerup` and is captured as a right-click. The dispatcher treats the same event differently: `nativeMenus().take` in `dispatcher/channels/pointer.ts:212` swallows a native menu that belongs to a secondary press it holds or just released, and the menu comes only from the recognizer's release-in-place (`pointerRecognizer.ts:281`). So the capture records a gesture the canvas would never fire for that input. The recognizer already dispatches `contextmenu` for a secondary release in place, so the native event should settle the capture only when no press is held or just released, for example the keyboard ContextMenu key.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: function
- cause: native contextmenu handled without the dispatcher's held-press rule
- confidence: likely

## An AltGr-typed character is captured as a Ctrl+Alt chord, which never fires inside a keymap
- where: packages/routing/src/keymaps/captureGesture.ts:69 (captureGesture keydown) → captureSpec.ts:13 (modSpecOf)
- scenario: Windows with a German or Polish layout: capturing `@` (AltGr+Q) or `[` resolves `{ key: '@', mods: { mod: true, alt: true } }`, since AltGr reports `ctrlKey` and `altKey`. The dispatcher's `typedWithAltGraph` (`dispatcher/channels/keyboard.ts:21`) decides those modifiers belong to the character. Inside an open keymap it dispatches the key with Ctrl and Alt cleared (`keyboard.ts:122`), so a keymap binding captured this way never matches, and its chip reads Ctrl+Alt+@. Outside a keymap it matches only through the as-reported fallback. Capture should apply the same AltGraph rule: drop `mod`/`ctrl` and `alt` when `typedWithAltGraph` holds. That keeps the decision in one place.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/captureGesture.ts, packages/routing/src/interactions/dispatcher/channels/keyboard.ts (export the rule)
- size: function
- cause: AltGr rule answered in dispatcher only
- confidence: likely

## Escape during the double-click wait throws away the click already made
- where: packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture keydown)
- scenario: kinds include `click` and `doubleClick`. Click once, then press Escape inside the double-click window. `!escape && capture?.flush()` skips the flush for Escape, so the capture resolves `null` and drops a click that has already finished. The doc says "a key pressed meanwhile settles on it", and every other key does settle it. Only Escape cancels a gesture the user already completed.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/captureGesture.ts
- size: line
- cause: escape checked before flush
- confidence: sure

## One `dragPress` slot is shared by every pointer, so one pointer's release reports another's drag
- where: packages/routing/src/keymaps/capturePointer.ts:83 (capturePointer, pointerup listener)
- scenario: Touch: finger A crosses the drag threshold (`dragPress` = A's press) and finger B lands and lifts. B's `pointerup` reads `dragPress` and settles `drag` with A's press modifiers while A is still down, then clears the slot. A's own release then finds nothing. The same happens with pen plus mouse. The drag press should be kept per `pointerId` and read on that pointer's release.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/capturePointer.ts
- size: function
- cause: single slot for per-pointer state
- confidence: likely

## A close queued while `batch` applies its pending ops is stranded until the next input
- where: packages/routing/src/keymaps/keymapStack.ts:178 (createKeymapStack batch)
- scenario: At the outer batch's end, `pending` is emptied, `depth` is set to 1 and the queued ops run. Each op calls `notify`, which runs subscribers synchronously. If a subscriber calls `closeInnermost` / `inputSeen` / `cascaded`, or a nested `batch` that does, `later` sees `depth > 0` and pushes onto the fresh `pending`. Nothing drains it, since the nested batch ends at depth 1 and the loop iterates the old array. The close then applies at the end of some unrelated later input, against that input's serial and exemptions. The drain should loop until `pending` stays empty.
- evidence: read
- severity: low
- size: function
- cause: single-pass drain of a queue that can refill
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

<!-- done: 5 findings, files read: 10 -->
