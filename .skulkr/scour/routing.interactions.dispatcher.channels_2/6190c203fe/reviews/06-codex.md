## A context menu from the keyboard can be swallowed during a secondary drag
- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:49 (nativeMenus.take)
- scenario: On a browser reporting contextmenu as MouseEvent, hold the secondary mouse button on a binding that accepts a secondary drag and invoke the focused control's keyboard context menu. The event does not name a pointer and held.size is positive, so the channel consumes it regardless of the focused control's position. The context-menu binding should receive the keyboard request.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
- size: function
- cause: unnamed events attributed to any held secondary press
- confidence: likely

## Changing modifiers can restore a canceled pointer to the held samples
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:164 (heldMoves.modifiersChanged)
- scenario: Hold two pointers and change Shift. The first resampled move invokes an action that synchronously cancels both sessions, for example by removing the dispatcher's surface. The loop still visits the second snapshot entry and puts it back in lastSample after teardown. A retained held-pointer reader can report the canceled pointer, and without teardown the stale entry can still be replayed by repeatHeld.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: writing back snapshots after dispatch invalidates them
- confidence: sure

## A first pinch change can replay all prior zoom after a dispatcher rebind
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:123 (onGestureChange)
- scenario: A claimed pinch reaches cumulative scale 1.5, then its dispatcher rebinds on the same surface while the fingers stay down. Teardown releases the owner. The replacement receives its first gesturechange at scale 1.52 and computes 1.52 / 1, applying the earlier zoom again. It should apply only the change since 1.5 or establish a fresh baseline without applying accumulated zoom.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: cumulative baseline is local to the listener attachment
- confidence: sure

## An active WebKit pinch suppresses Ctrl-wheel on unrelated surfaces
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:31 (wheelInput.onWheel)
- scenario: A trackpad pinch claims surface A while the user holds Ctrl and scrolls an external mouse over sibling surface B. The page-wide owner makes pinchLive true on B, so B consumes its wheel without trying its wheel binding or allowing the default. Suppression should apply to duplicate wheel events from the pinch.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: page-wide deduplication without event attribution
- confidence: sure

## A pinch action that unmounts its surface can leave the document owned by a detached listener
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:139 (onGestureChange)
- scenario: A pinch binding synchronously closes the panel containing its dispatcher during a change. The panel's teardown calls release and removes its listeners. The handled branch then puts the detached channel's live callback back into gestureOwners and sets pinchLive true. The detached channel never sees gestureend, so later Ctrl-wheel on remaining surfaces is suppressed until another gesturestart clears the owner.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: claiming ownership after a dispatch that can release it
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

<!-- done: 5 findings, files read: 11 -->
