## A focusable descendant of a summary loses its activation key
- where: packages/gestures/src/ui/keyOwner.ts:69 (activatesFocusedControl)
- scenario: Put a focusable span inside a details summary and focus the span. A summary-level key handler can use the bubbling Space or Enter event to activate the summary, but the ownership check only matches the span. A page capture shortcut can take the key first. The same problem affects a custom ARIA button with a focusable child that delegates activation to its parent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: activation ownership checks only the focused element
- confidence: likely

## Captured context-menu modifiers are ignored when the binding runs
- where: packages/gestures/src/ui/spec.ts:170 (ContextMenuSpec)
- scenario: Record Shift plus a right-click with the gesture capture API, as captureGesture.test.ts does. Install the resulting context-menu spec over a surface that takes the native contextmenu path. The dispatcher builds that event without modifier flags, so the Shift binding misses and a bare context-menu binding can run instead.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
- size: function
- cause: native context-menu dispatch omits the modifier snapshot
- confidence: sure

## A hidden sibling can defeat modal detection for page shortcuts
- where: packages/gestures/src/ui/modal.ts:66 (isHidden)
- scenario: Open a role="dialog" that makes the background inert without setting aria-modal. Leave a closed native dialog beside it, as can happen when an app keeps another dialog mounted, or leave an ordinary element with the hidden attribute beside it. With no canvas, the hidden sibling makes hiddenOutside return false even though the rest of the page is unavailable. Keyboard input inside the dialog can reach page shortcuts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside-content test treats unrendered elements as available
- confidence: sure

## A second secondary pointer discards the first pointer's pending menu
- where: packages/gestures/src/ui/nativeMenus.ts:57 (nativeMenus)
- scenario: Release a secondary mouse press whose native menu has yet to arrive, then press a pen barrel button before that menu arrives. The pen press clears the mouse's record even though the pointer IDs differ. A delayed native event naming the mouse is then dispatched as a fresh menu after the recognizer already handled that press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one released-menu slot shared across pointers
- confidence: likely

## Pointer-end tracking follows the top document for a press dispatched to a frame document
- where: packages/gestures/src/ui/pointerEnd.ts:13 (onPointerEnd)
- scenario: A popout integration dispatches a synthetic PointerEvent to its document and calls onPointerEnd from a document listener in the opener's realm. The event target is the frame document itself. Its ownerDocument is null, so the helper installs listeners on the opener's document and misses the release in the frame.
- evidence: read
- severity: low
- fix:
- size: line
- cause: document event targets use the ownerDocument fallback
- confidence: sure

## A phase union that always matches gains precedence over an unqualified binding
- where: packages/gestures/src/ui/specificity.ts:75 (phaseRank)
- scenario: Register two otherwise identical key bindings. Give the second phase atoms *:initial and *:engaged. matchPhase accepts that binding for every engagement state, just like the first, but specificity awards the second one point and bypasses registration order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: minimum atom rank misses complementary phase coverage
- confidence: sure

## AltGr type-ahead on a select can fire a page shortcut
- where: packages/gestures/src/ui/keyOwner.ts:91 (selectOwnsKey)
- scenario: On a Polish Windows layout, focus a select with an option beginning with ł, then type ł with AltGr+L. The ownership check rejects the printable character because its event reports Ctrl and Alt. The keyboard channel can retry it with both modifier flags cleared, so an ordinary ł binding can consume the select's type-ahead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: printable AltGr input is treated as a command chord
- confidence: sure

## A slotted modal control bypasses modal protection inside a closed shadow root
- where: packages/gestures/src/ui/modal.ts:94 (inModalOver)
- scenario: A custom element puts a slot inside an aria-modal dialog in its closed shadow root, and a light-DOM button assigned to the slot receives a key. The target seen by the page remains the light-DOM button, whose assignedSlot is null for a closed root. The ancestor walk goes straight to the host and never sees the dialog, so a page shortcut can handle the key.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: design
- cause: the target-only API cannot identify a modal behind a closed slot
- confidence: sure

## Releasing the initiating mouse button can leave press effects running
- where: packages/gestures/src/ui/pointerEnd.ts:23 (onPointerEnd)
- scenario: Start a NumberField step repeat with the primary mouse button, press the secondary button too, then release only the primary button. Pointer Events reserve pointerup for the last button. The next pointermove reports buttons=2, so the repeat stays active until the secondary button is released or another end condition occurs. The step button should stop repeating when its own button comes up, as the pointer session's initiating-button mask already detects.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release recovery checks for zero buttons instead of the initiating mask
- confidence: sure

## Slotted items can be found by hit lookup but omitted from the instance's item list
- where: packages/gestures/src/ui/ownElements.ts:21 (ownMatches)
- scenario: Mount an instance root inside an open shadow tree with a slot for light-DOM rows. A row assigned to the slot belongs to the root according to instanceRootOf and is returned by ownClosest when clicked. ownMatches on the same root and row selector omits it because querySelectorAll cannot see assigned rows. Consumers using that pair for click lookup and keyboard traversal see different sets of rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM descendant enumeration paired with composed ancestry
- confidence: sure

## Files read

packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts
packages/gestures/src/ui/match.ts
packages/gestures/src/ui/matchTarget.ts
packages/gestures/src/ui/modal.ts
packages/gestures/src/ui/nativeMenus.ts
packages/gestures/src/ui/ownElements.ts
packages/gestures/src/ui/phase.ts
packages/gestures/src/ui/platform.ts
packages/gestures/src/ui/pointerEnd.ts
packages/gestures/src/ui/pressButton.ts
packages/gestures/src/ui/releaseListeners.ts
packages/gestures/src/ui/spec.ts
packages/gestures/src/ui/specificity.ts
packages/gestures/src/ui/stylus.ts
packages/gestures/src/ui/usLayout.ts

<!-- done: 10 findings, files read: 18 -->
