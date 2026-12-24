## Idle cursor prediction ignores the pointer's modifiers
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:100 (idleCursor)
- scenario: Hover where Shift selects a different drag action with its own cursor, then press Shift. The queued prediction runs with Shift absent, so both the cursor and the live trace can describe a different action from the one an actual Shift-press starts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: synthetic press drops recorded modifiers
- confidence: sure

## Hover dispatch drops event modifiers
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:60 (hoverReports)
- scenario: Move with Shift held, or press Alt while stationary over the optional-modifier readout in useGestureDispatcher.hover.test.tsx. The hover is dispatched without any modifier flags, so the binding cannot observe the pressed modifier. Hover-off likewise drops the flags saved with the hover point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hover event construction omits modifiers
- confidence: sure

## Native context-menu routing drops keyboard modifiers
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:35 (onContextMenu)
- scenario: On a browser that emits contextmenu for Alt-right-click, bind Alt+contextMenu to one action and plain contextMenu to another. The native handler drops Alt and can run the plain action. The gesture matcher supports modifiers on contextMenu.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native event conversion omits modifiers
- confidence: sure

## Release outside the canvas can move hover outside the surface
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:266 (released)
- scenario: With pointer capture, move just inside the canvas and release just outside it without an intervening pointermove outside. The release callback receives the outside coordinates, but the outside set still has no entry for this pointer. It records the release as a hover point and queues cursor prediction there, though the pointer is already outside. This can also happen with an uncaptured document-tracked release when there has been no preceding leave.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release uses the last move's inside status
- confidence: likely

## A keymap in another window can suppress shortcuts in the current window
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:9 (keptByHeldKeymap)
- scenario: In an iframe host with dispatchers from the same module instance, leave a keymap open on a canvas that holds the keys and press a reserved key in a different window with an active canvas-less yieldKeys dispatcher. The app shortcut yields to a holder whose keyboard listener is installed on the other window. A separate iframe can retain its canvas focus while the parent document stays active, so the child's blur cleanup is insufficient as an ownership check.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: holder lookup is global across event windows
- confidence: likely

## A deferred page peer loses its place in same-surface keyboard fallback
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:37 (passOn)
- scenario: A keyboard-first holder declines a key, and the next two peers on the same surface both bind it. The first peer uses page mode and defers its offer to document bubble. The next peer can consume the key during capture, so the earlier peer never receives its turn even with no focused handler intervening. This contradicts passOn's join-order contract.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: fallback has no way to pause for a deferred peer
- confidence: sure

## A disabled held-key binding can make a keymap reserve a chord it will pass on
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:142 (keeps)
- scenario: Open a canvas keymap with a disabled Ctrl+letter keyHeld binding, and register the same chord as a canvas-less yieldKeys shortcut. The reservation uses keptByKeymap with bindsInKeymap even for the held twin's fires check. The binding can reserve the chord even though the real dispatcher checks whether the held twin can fire and passes the Ctrl chord on when it cannot. The application shortcut yields and never gets its turn.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: function
- cause: keymap reservation substitutes binding presence for viability
- confidence: likely

## Drop preview cleanup can be lost if the action synchronously unmounts its surface
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:57 (show)
- scenario: A preview action creates a temporary overlay in a shared host and synchronously changes the destination UI, unmounting the original surface before returning the overlay cleanup. Teardown calls end while stop is still null. The preview then returns and saves the cleanup on the detached channel, so nobody removes the overlay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup is installed after reentrant teardown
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

<!-- done: 8 findings, files read: 12 -->
