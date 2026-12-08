## Releasing a drag at rest can display a cursor for the wrong view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:107 (idleCursor)
- scenario: Drag from view A into B with no held-hover binding, then release without moving again. The release caches hit facts while still routed to A. The deferred idle refresh routes to B but reuses A's cached facts, so an A affordance can set the cursor or alter the press prediction in B until another move. The refresh should use B's hit facts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: function
- cause: cached facts keyed by sample identity without checking the routed view
- confidence: sure

## A held move can leave an earlier hover target without its leave action
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:68 (hoverReports.leave)
- scenario: Hover an object with a target-specific leave binding, then press on it and drag off the surface without a held-hover binding. The unheard moves mark the object's facts stale, and the eventual leave replaces them with a fresh classification outside the surface. The leave binding sees no prior object, so the object's hover UI can stay visible. The off event should carry the last reported hover target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leave replaces the last dispatched hover with undispatched hit facts
- confidence: sure

## A removed view can lose its redraw subscription while its drag is still running
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:177 (trackDispatchers)
- scenario: An action starts a drag in a view and draws an in-flight overlay. The host withdraws that view from the live list while retaining the gesture. The live-list callback keeps the dispatcher in the cancellation set but drops its redraw watch. A later dispatcher-only state change or detach cancellation can leave its overlay stale. The watch should cover retained in-flight dispatchers through their final notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw membership ignores retained in-flight dispatchers
- confidence: sure

## A drop preview can keep an obsolete client position
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:50 (dropPreview.show)
- scenario: Drag over a snapped view whose client-to-world mapping maps several nearby client points to the same world point. A preview that positions its DOM indicator using the supplied client coordinates sticks to the first position as the cursor moves within that snap cell. The next preview should receive the new client coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview deduplication omits client coordinates supplied to the action
- confidence: sure

## Peer forwarding lets a normal keyboard listener preempt page mode and the focused widget
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:102 (keyboardInput.take)
- scenario: Put a keyboard:'first' key holder, a keyboard:'page' peer, and a normal keyboard peer on one surface. When the holder declines a key, the page peer defers during window capture, but passOn keeps going and invokes the normal peer immediately. If that peer handles it, the page peer never sees it as available and a focused widget gets it already prevented. The normal peer should act in its own phase, after the widget and the page peer.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
- size: function
- cause: forwarding defers page mode alone and invokes normal mode during capture
- confidence: sure

## A captured pointer dispatches held hovers beyond the surface
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:257 (pointerInput.onMove)
- scenario: Start a captured drag on a surface with a held-hover binding and move outside its box. The document capture session calls hover.moved before the element's pointer-over tracker observes the move. That tracker clears only key reach, and capture defers pointerleave, so held hovers and painted cursor updates can continue outside for the full drag. Drag steps should continue while the hover channel leaves the surface.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: document capture forwards every drag sample to hover without a surface exit check
- confidence: sure

## Pinch ownership outlives the listener set that claimed it
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:137 (attachInput teardown)
- scenario: A nested surface claims a native pinch and rebinds its listeners or unmounts before gestureend. Removing the listeners leaves the old owner token in the pinch module. Subsequent changes are refused by the surviving or replacement channels, and those channels cannot clear the token even on gestureend. Teardown should release ownership of the removed listener set.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: no teardown for module-level pinch ownership
- confidence: sure

## A modal inside a shadow root can leak shortcuts and paste to the canvas behind it
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:25 (hiddenBy)
- scenario: In an open shadow root, put the canvas under an aria-hidden wrapper beside a focused role=dialog, with both branches directly under the shadow root and no aria-modal attribute. The focused-element lookup reaches inside the root, but the wrapper has no parentElement and hiddenBy never recognizes that the dialog is in the sibling branch. The canvas behind it can still handle keys and paste.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: modal sibling detection stops at the shadow root boundary
- confidence: sure

## Held hover bindings added mid-press stay inaudible in the same view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:83 (hoverHeard)
- scenario: Press and move in a view whose tool has no held-hover bindings, then use a held shortcut to activate a tool with a held-hover binding. Continue moving in the same view without releasing the button. The earlier negative answer is reused for every move, so the new binding never hears the held hover. Binding changes should invalidate the cached decision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held-hover cache tracks the view ID alone
- confidence: sure

## Dynamic views without a change subscription accumulate used dispatchers
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:182 (trackDispatchers.uses)
- scenario: Supply a dynamic views.targets function without the optional subscribe callback, repeatedly create a temporary view, interact in it, and close it after its gesture ends. Every retired dispatcher remains strongly reachable from used until the entire listener set is torn down. Idle dispatchers outside the current targets should be pruned during later dispatches even when the host sends no change notifications.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the used-dispatcher set is pruned only on change notifications
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 10 findings, files read: 20 -->
