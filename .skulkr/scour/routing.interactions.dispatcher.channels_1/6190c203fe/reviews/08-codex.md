## Releasing over another view creates a hover-off without a corresponding hover
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:65 (hoverReports.released)
- scenario: Hover in view A, press, and drag without held-hover bindings into view B. Releasing reports a crossed hover-off in A and stores B's hit as facts without dispatching a hover there. Leaving the surface before the next move then sends a hover-off in B, claiming to leave a hit its bindings never heard. Release-position hit data should not stand in for a previously reported hover.
- evidence: read
- severity: medium
- size: function
- cause: shared baseline for release hit and dispatched hover
- confidence: sure

## Drop previews can retain dependencies from a replaced provider
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:53 (dropPreview.show)
- scenario: Hold an OS drag stationary over a view while the host replaces the view's dependency registry with one for another document, retaining the view id, action and pointer coordinates. Subsequent dragovers skip preview creation because the action and params compare equal. The old document keeps the preview until the pointer moves or the drag ends, even though a fresh preview would use the new registry.
- evidence: read
- severity: medium
- size: line
- cause: dependency registry omitted from preview identity
- confidence: likely

## A keymap in one window can suppress app shortcuts in another
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:9 (keptByHeldKeymap)
- scenario: A host mounts a canvas in a same-origin popout, where it holds the keys and has a modal keymap open. The opener has an active app-wide dispatcher with yieldKeys on a separate action scope. Typing an ordinary letter in the opener can be declared kept by the popout's keymap. The app declines it, and the popout's window listener never receives it. Only holders on the receiving window should participate.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: process-wide holder collection across window-local listeners
- confidence: sure

## Autorepeat changes the recorded key that a pointer arrival replays
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:95 (onKeyDown)
- scenario: Outside a canvas, press Shift and then A, release Shift while continuing to hold the letter, and let a lowercase autorepeat arrive. Move the pointer onto a canvas with case-sensitive over keyHeld bindings. The repeat overwrites the saved uppercase press for KeyA, so arrival dispatches a different key from the one that went down. The recorded down identity is supposed to survive until keyup.
- evidence: read
- severity: low
- size: line
- cause: repeat overwrites the original physical-key record
- confidence: sure

## Canceling a captured touch outside the surface retains its pointer ID
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:256 (hoverCursorInput.moved)
- scenario: Drag a captured touch beyond the canvas and have the OS cancel the pointer, such as when it takes over the gesture. The outside move inserts its ID. Cancellation and the resulting leave do not remove the ID because the leave handler only adds or removes from the separate over map. Later touches can use fresh IDs, so repeating this grows the set until teardown.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: outside tracking has no pointer-cancel cleanup
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/keystroke.ts

<!-- done: 5 findings, files read: 12 -->
