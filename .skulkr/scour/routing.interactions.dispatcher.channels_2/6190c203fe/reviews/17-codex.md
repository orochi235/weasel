## Releasing Command ends a modifier gesture while its key is still down
- where: packages/routing/src/interactions/dispatcher/channels/keysDown.ts:62 (up)
- scenario: Configure the offhand hand tool on Shift, as supported by heldKeySpec. Hold Shift, press Cmd, then release Cmd while keeping Shift down. cmdDown tagged Shift and the Cmd keyup sweeps it even though that same event reports shiftKey true. The hand tool ends and the next drag uses the regular tool while Shift is physically still down.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: missing-keyup recovery includes modifiers still reported down
- confidence: sure

## A paste peer can consider the same clipboard event twice
- where: packages/routing/src/interactions/dispatcher/channels/paste.ts:38 (take)
- scenario: Attach two dispatchers to one element with the same active actions registry, one with ingestion and one with keyboard but no ingestion. With the ingest listener registered first, a paste that it declines is considered there, then handed back to it by the second listener's relay. The second consideration repeats any paste action that returned pass and can observe state changed by the first attempt. The per-channel seen set guards only one entrance and records only peer offers.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: duplicate suppression covers only one delivery path
- confidence: sure

## A key or camera refresh can still move a drag after a descendant has taken its pointer
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:405 (pointerInput)
- scenario: A surface drag is live when an item inside the surface opens its own pointer session for that press, as in the pointer channel's yield tests. Before the next physical move, press Shift or call the held-pointer feed's repeat after camera motion. The fallback sends a move to the old drag directly through the recognizer. The physical-move path would detect the item's session first, cancel the old drag, and skip the move.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
- size: function
- cause: synthetic moves bypass the pointer ownership check
- confidence: sure

## A closed multitouch view can start a new gesture through its old dispatcher
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:35 (dispatch)
- scenario: Begin a two-finger pinch on a panel, remove the panel while its old dispatcher still holds the pinch, then put a third finger down on the surface. The previous handle passes holdsTouch, so the channel sends the three-finger opening to the old dispatcher using the current view's context. The dispatcher cancels its two-finger handle and can resolve and start a three-finger action in the same call. The closed-view rule allows the existing handle to hear its continuation or ending.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: any old multitouch handle authorizes dispatch of a new finger-count opening
- confidence: sure

## A claimed WebKit pinch can start running on a replacement root dispatcher mid-gesture
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:80 (eventOf)
- scenario: Claim a pinch on the root and replace the useGestureDispatcher dispatcher option during the gesture. The hook cancels handles on the previous dispatcher but keeps its listener set. restoreRoute checks dispatcher identity for named views only. The next gesturechange restores the null route and invokes the replacement's pinch binding even though the saved dispatcher has gone away. The closed-route check should apply to the saved root dispatcher too.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: line
- cause: saved root route skips dispatcher identity validation
- confidence: sure

## A halted inner WebKit pinch can steal changes back from its new owner
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:198 (onGestureChange)
- scenario: An inner surface owns a pinch, then blur halts it. After the halted owner has timed out, changes reaching the surrounding surface alone let that surface claim the gesture. When a later change reaches the inner surface again, its stale local own remains set. The halted branch marks the event taken before checking the document's new owner, so the outer surface cannot apply that step.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: local halted claim outlives document ownership
- confidence: sure

## A listener rebind can pass through the native double-click after the dispatcher already handled it
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:311 (pointerInput)
- scenario: A canvas double-click observer opens a mode using flushSync, as in the existing tests that change observer state during the second release. Have that mode also toggle channels.wheel on the same canvas. The hook replaces the pointer listener set while the observer is running. The old channel owns the claim, and the new channel receives the ensuing native dblclick with a fresh claim flag. A surrounding container checking defaultPrevented then opens or toggles too.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts, packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: the native event claim is scoped to one listener attachment
- confidence: sure

## A throwing click observer skips release cleanup for hover
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:282 (onUp)
- scenario: A hover binding on a canvas hears an uncrossed, held mouse move near the edge. The pointer then comes up just outside under capture, with no intervening move outside, and onClick throws. The capture and view pin are released, but hover.released is skipped, so the explicit outside release never withdraws the hover record. A subsequent pointerleave can repair it, but the release path that owns that cleanup never runs.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hover cleanup is outside the release finally
- confidence: likely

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
<!-- done: 8 findings, files read: 11 -->
