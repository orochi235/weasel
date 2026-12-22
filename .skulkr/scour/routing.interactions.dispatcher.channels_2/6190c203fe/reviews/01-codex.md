## A released secondary press can consume a different pointer's context-menu action
- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:50 (nativeMenus.take)
- scenario: On a platform that sends the native menu after pointerup, release a dispatcher-owned secondary drag, then open a context menu at that point within 500 ms using a different pointer whose press opened no session. Even if the event explicitly names that different pointer, the released-press check matches only position and time and skips dispatching the context-menu action.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
- size: function
- cause: lost pointer identity on release
- confidence: sure

## A held over key fails to engage when crossing from a view without its binding
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:104 (followPointer.cross)
- scenario: Hold Space over view A, which has no Space key-held binding, and move into view B, which has a Space over binding. Both views share a surface so no new surface arrival occurs. The down key exists, but cross returns with no held entries and B never gets the down on crossing.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: crossing considers only keys already accepted
- confidence: sure

## A missed mouse release can synthesize a canvas click at the return position
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:305 (pointerInput.onUp)
- scenario: Press on the canvas without moving far enough to start a drag, release outside the browser so the document misses pointerup, then move back over the canvas with no button held. The session supplies a pointermove as the recovered end. The channel passes it through ordinary click composition, which can select an object at the return point even though the actual release position is unknown.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: inferred release shares click synthesis with pointerup
- confidence: sure

## Canvas-free keyboard dispatch misses an implicitly modal ARIA dialog in a shadow root
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:35 (hiddenOutside)
- scenario: Open a role=dialog without aria-modal inside an open shadow root with the dialog as its only child, and inert the page around the host. Focus a button in the dialog. Focus resolution correctly finds the button and the modal walk correctly finds the dialog. The canvas-free hiddenOutside check immediately stops at the dialog because its parent is a ShadowRoot, sees zero outside elements, and allows page keys to run behind the dialog.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/modal.ts
- size: function
- cause: outside-sibling scan stops at the shadow boundary
- confidence: sure

## An outer wheel-first surface can zoom on copies of an inner WebKit pinch
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:30 (wheelInput.onWheel)
- scenario: An inner surface claims a Safari trackpad pinch while its outer surface has a ctrl-wheel zoom binding and wheelFirst enabled. The outer capture listener hears the duplicate ctrl-wheel before the inner listener. The outer pinch channel reports idle because the inner owns the stream, so the outer wheel action runs alongside the inner pinch action.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: wheel suppression knows only its own pinch channel
- confidence: sure

## The first ctrl-wheel copy after blur can escape a halted pinch
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:90 (halt)
- scenario: Blur the window during a claimed Safari trackpad pinch and receive a ctrl-wheel copy before the next gesturechange. The halt discards liveness and supplies no heardAt, so live returns false and wheel bindings can act on the copy. After the next gesturechange the same stream's copies are suppressed again.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: line
- cause: halted-stream freshness starts at the next change
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/keystroke.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 6 findings, files read: 11 -->
