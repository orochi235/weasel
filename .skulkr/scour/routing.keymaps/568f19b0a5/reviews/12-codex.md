## Pointer capture consumes the browser Back and Forward presses it rejects
- where: packages/routing/src/keymaps/capturePointer.ts:166 (capturePointer)
- scenario: Press a mouse Back button over a binding editor while capturing a drag. The handler prevents default and stops propagation before pressButtonOf rejects the button. The press should be left to the browser as the adjacent comment specifies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: suppression precedes button filtering
- confidence: sure

## Lost pointer capture leaves a settled capture swallowing unrelated clicks
- where: packages/routing/src/keymaps/capturePointer.ts:47 (guardRelease)
- scenario: Start capture on an element, press inside it, settle with a key, then lose pointer capture and release outside the element. The guard never sees the release and can keep swallowing keyboard-generated clicks on that element until another pointerdown reaches it. It should stop guarding that pointer when capture is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release guard ignores lostpointercapture
- confidence: sure

## A second drag overwrites the first drag being captured
- where: packages/routing/src/keymaps/capturePointer.ts:126 (capturePointer)
- scenario: During drag capture, cross the drag threshold with a mouse, cross it with a touch contact while the mouse remains down, then release the mouse first. The recognizer tracks both pointers, but the touch press overwrites the only drag slot. The first completed drag is ignored and the capture waits for touch release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one drag slot for multiple pointer IDs
- confidence: sure

## A secondary drag can be captured as a context menu
- where: packages/routing/src/keymaps/capturePointer.ts:206 (capturePointer)
- scenario: With kinds set to ['contextMenu'], right-drag past the threshold on a browser that emits contextmenu on release. The recognizer spends the press as a drag, but pointerup deletes the secondary marker. The native contextmenu then lands with an empty secondary set and resolves the capture as a right-click. The excluded drag should leave the capture waiting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native contextmenu suppression ends before the trailing event
- confidence: sure

## A captured keystroke starts reaching the page when held
- where: packages/routing/src/keymaps/captureGesture.ts:77 (captureGesture)
- scenario: Hold a letter to record it in the documented binding editor. The first keydown is suppressed but immediately removes the listener, so repeats can type into the focused editor or run page shortcuts before keyup. The rest of the captured press should be suppressed too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard teardown happens before the captured key is released
- confidence: sure

## Escape aliases bypass the keymap's reserved-key check
- where: packages/routing/src/keymaps/createKeymapContribution.ts:49 (isPlainEscape)
- scenario: Install a keymap with { kind: 'key', key: 'Esc' } and no modifiers. The matcher accepts Esc as an alias for Escape and matches case-insensitively, but the contribution only rejects the exact string Escape. The accepted binding is unreachable because plain Escape closes the map. It should be rejected at installation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: validation bypasses matcher normalization
- confidence: sure

## Keymap hints omit distinct alternative keys shown by menu shortcuts
- where: packages/routing/src/keymaps/describeKeymap.ts:111 (describeKeymap)
- scenario: Bind one action to ['Delete', 'Backspace']. Both keys invoke it and keymapShortcuts shows both, but the open hint only shows Delete because keySpecShortcut returns the first chip. The hint should show both distinct keys while keeping alternate spellings of the same keycap collapsed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hint selects the first chip of a multi-key binding
- confidence: sure

## closeAll fails to drop queued closes during notification
- where: packages/routing/src/keymaps/keymapStack.ts:178 (closeAll)
- scenario: Queue two closeInnermost calls in a batch. When the first close notifies a subscriber, have that subscriber call closeAll and open a replacement map. The second queued close still runs and closes the replacement even though closeAll promises to drop queued closes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drain retains queued closures outside the queue cleared by closeAll
- confidence: sure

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

<!-- done: 8 findings, files read: 10 -->
