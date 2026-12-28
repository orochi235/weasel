## A key-held release can combine an old dispatcher with a replacement view

- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:34 (releaseIn)
- scenario: Start a key-held action in a panel, then replace the panel's dispatcher under the same view ID before keyup. The old dispatcher remains tracked while its handle is live. Keyup calls that old handle with the new panel's live view context, which can supply a different coordinate mapping. The release should keep the originating context or end the old handle without using a replacement panel's mapping.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keystroke.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts, packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: saved dispatcher paired with a view resolved by ID at release
- confidence: sure

## Autorepeat can replace the only release record for a live key-held handle

- where: packages/routing/src/interactions/dispatcher/channels/keystroke.ts:41 (pressKeystroke)
- scenario: Hold a repeating letter bound to a held-keys action in view A, move over view B with an over-only binding for the same key, and let another surface claim keyboard ownership while the pointer remains over B. The move retains A's held-keys handle, as intended. The next repeat reaches only over bindings, so the repeat check declines A's handle and B starts its own. Writing B over A in the physical-key map leaves keyup able to release only B. A stays engaged until a broader cancellation.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts, packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: design
- cause: one release slot for independently reachable handles
- confidence: sure

## A closed multitouch view's live handle receives coordinates from another view

- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:35 (touchView.dispatch)
- scenario: Start a pinch in an offset panel with a live multitouch handle, remove the panel, then move a finger while its session continues. The recognizer still sees the detached dispatcher's handle in flight. Its centroid conversion runs against the current route after restoring the saved route fails, and the closed-view branch passes that geometry to the old handle under the current context. An anchored camera handle can jump because the same client point is now expressed in a different view's coordinates.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: closed-route fallback retains the dispatcher but loses its coordinate mapping
- confidence: sure

## Rebinding during a double-click observer loses the claim on the browser's double click

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:311 (pointerInput)
- scenario: A double-click observer synchronously changes a dispatcher option that reattaches listeners on the same canvas, such as toggling its wheel channel. The observer claims the double click on the old pointer input before running, then React replaces that listener set. The browser's subsequent dblclick reaches the new pointer input with no claim, so a container checking defaultPrevented can perform a second double-click action.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: native double-click claim lives only as long as the listener set
- confidence: sure

## A double-click observer can unmount its canvas before the old input dispatches the binding

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:185 (createRecognizer)
- scenario: Mount a canvas with a double-click binding and an onDoubleClick observer that synchronously closes the panel with flushSync. The recognizer calls the observer before dispatching the double-click binding. Teardown disposes the input and cancels its handles, then the recognizer resumes and sends the double-click through the old core anyway. A binding can mutate the scene after its input surface has closed.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/click.ts
- size: function
- cause: recognizer continues dispatching after a callback disposes its input
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/keystroke.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 5 findings, files read: 11 -->
