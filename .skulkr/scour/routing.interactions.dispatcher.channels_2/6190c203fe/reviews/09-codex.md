## A native dialog that declares ARIA modality can leak keyboard shortcuts and paste
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:62 (inModalOver)
- scenario: An application opens a native dialog with show(), sets aria-modal="true", and supplies its own focus trap. A focused button in the dialog sends a shortcut or paste while the canvas has the keys. DIALOG only matches explicit role attributes, so the native element's implicit dialog role never reaches the ARIA modality check. The dispatcher should leave input to the declared modal as it does for a div with role="dialog".
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/modal.ts
- size: line
- cause: implicit native dialog role excluded from ARIA modality check
- confidence: sure

## A pinch action can reinstall its ownership after it unmounts the surface
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:140 (onGestureChange)
- scenario: A pinch binding synchronously closes its preview surface using a React flushSync update. The input cleanup calls release() during dispatch, but the handled return installs that surface as the document's gesture owner again. Its gestureend listener is already gone, so the enclosing surface cannot take the remaining changes and Ctrl-wheel is suppressed until a later gesturestart clears the owner. Closing the surface should release the stream for the surrounding surface.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: ownership written after a reentrant teardown
- confidence: sure

## A modifier update can resurrect a canceled pointer in the held feed
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:160 (heldMoves.modifiersChanged)
- scenario: A canvas has two fingers held and its multitouch update can synchronously cancel all held sessions, for example when a Shift transition closes the interaction and blurs the window. The first replay runs that cancellation and drops both samples. The loop still has the second sample in its snapshot and inserts it again. That finger has no session to remove the sample on release, so the held-pointer feed used by edge pan can continue reporting a held point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: modifier replay writes back a sample removed during dispatch
- confidence: sure

## A nested wheel can miss both phases when wheel priority changes during delivery
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:65 (wheelInput)
- scenario: The outer surface's wheelFirst callback reads a mode ref. A wheel over an inner surface reaches outer capture with the mode off. The inner surface has no matching wheel binding and its DOM wheel listener switches the mode on without consuming the event. Outer bubble now skips the wheel because the new mode says it should have been handled in capture. The phase decision made for this event should still allow the outer fallback.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: function
- cause: phase eligibility recomputed after child callbacks
- confidence: sure

## The app-level modal check treats a slot with inert content as interactive background
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:39 (hiddenOutside)
- scenario: A web component places an ARIA dialog and a named background slot side by side in its open shadow root. The host makes the assigned background wrapper inert while the dialog is open. Focus a button in the dialog and press an app shortcut with no canvas. The modal walk reaches the dialog, but hiddenOutside rejects the background slot because the slot itself has no inert attribute. The shortcut should stay with the dialog because the rendered background is inert.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/modal.ts
- size: function
- cause: physical slot siblings checked instead of assigned content
- confidence: sure

## A double-click observer that removes itself can also trigger the enclosing control
- where: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts:8 (nativeDoubleClicks.released)
- scenario: A surface inside a double-clickable container uses onDoubleClick for a one-shot action. The observer synchronously changes mode with flushSync and clears the observer prop while keeping the same surface and listeners. No double-click binding claims the event. The release then queries the current observer prop, sees it absent, and lets the browser's dblclick toggle the container even though the observer already acted on the click.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/gestures/src/recognizer/click.ts
- size: function
- cause: claim checks current observer registration instead of actual invocation
- confidence: sure

## A held-only shortcut can cause an over binding to retry on every pointer move
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:117 (followPointer.cross)
- scenario: Hold a shortcut whose binding requires key ownership in the left view. Keep holding it and a second key while moving into the right view, where the second key's over binding declines to begin. The left shortcut is correctly kept alive when release with OVER_ONLY declines it, but it remains in away on every move in the right view. This repeatedly attempts the second key's begin, even though the pointer has not crossed again and an arrival is supposed to try the key once per view transition.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts, packages/routing/src/interactions/dispatcher/channels/keystroke.ts
- size: function
- cause: crossing candidates include gestures opened with held-only reach
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 7 findings, files read: 11 -->
