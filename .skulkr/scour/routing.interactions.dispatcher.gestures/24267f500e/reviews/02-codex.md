## A declined key binding can show a refusal even when another action passed its enabled gate
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:122 (route)
- scenario: A higher-ranked shortcut is disabled and a lower-ranked action accepts the same key but returns 'pass' from run. The dispatcher displays the higher action's refusal even though the lower action reached its invoker. The callback contract requires every action reached to have refused at enabled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: refusal chosen from one decline without checking other walk outcomes
- confidence: sure

## Nested dispatch can give later candidates the inner event's view and platform
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)
- scenario: Two hover actions match an event in view A. The first synchronously calls the same dispatcher for an event in view B. The second outer action then receives B's viewId even though its world point and matched binding are from A. The same overwrite can affect platform modifiers and the local coordinate mapping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutable event context survives nested dispatch
- confidence: sure

## A deferred drag never starts for supported synthetic input without client coordinates
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:26 (onMove)
- scenario: A programmatic drag supplies world coordinates but omits the optional client coordinates. With a positive dragThresholdPx the wrapper claims the press, but every move lacks screenDelta and the wrapper silently consumes the entire drag. The dispatcher needs a way to measure travel for such input or to decline the unsupported threshold path.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: threshold reserves gesture without checking delta availability
- confidence: sure

## A deferred handle can leave a live subscription after canceling during subscription
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:22 (hear)
- scenario: A deferred action returns a handle whose subscribe registers a listener and immediately publishes its current state. A dispatcher subscriber responds by calling cancelAll. The wrapper removes its listener entry before the underlying unsubscribe has returned, then hear writes the entry back and onMove runs on the canceled handle. The underlying subscription remains live and can keep notifying after cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription committed after reentrant teardown
- confidence: sure

## Wheel callbacks can run on handles already ended by another wheel callback
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:168 (pumpGesture)
- scenario: A drag and a held key both have wheel handlers. The newer handle calls cancelAll and returns false. The older handle has already received onEnd but is then called from the captured wheel list and can still claim the wheel or mutate the released preview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale snapshot of in-flight handles
- confidence: sure

## Canceling all gestures during a hand-off can start another drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:21 (handOff)
- scenario: A reorder handle passes a move. Its cancellation callback calls cancelAll, for example during a host reset. After that call returns, the hand-off still re-ranks the original press and opens the fallback move action, which survives the cancellation and receives the current move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hand-off does not check teardown across the ending callback
- confidence: sure

## Hand-off loses the keymap that supplied the winning drag binding
- where: packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)
- scenario: In a tapped keymap, bind a drag to reorder first and move second. The reorder wins the buffered press, so inputSeen closes the tapped keymap. When reorder later passes, hand-off ranks with keymapPass 'only' against the now-empty stack. Move from the original keymap never sees the drag. If a different keymap is now open, its drag can take over instead.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: hand-off saves pass flag but loses keymap identity
- confidence: sure

## Predictions report immediate carry actions as eligible before the drop
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:170 (createDispatcher)
- scenario: Bind an immediate palette-insert action to carry. On enter or move, resolveOnly reports that action and explain reports it would fire. Real dispatch rejects its timing before invoking it and may run a lower-ranked ongoing action instead. At drop with no running handle, the reverse discrepancy occurs when an ongoing action ranks first.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: carry stage admission happens only in actual invocation
- confidence: sure

## An ongoing action bound to a click can remain in flight after the pointer releases
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:274 (invokeAction)
- scenario: An ongoing action with an onEnd cleanup is bound to click. The recognizer sends pointerup before the synthesized click, then start opens an ongoing-click slot. No natural input pumps or ends that slot, so the overlay and resources persist until another matching click or external cancellation. The same gap applies to other one-shot inputs such as a wheel or a paste.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: ongoing invocation accepted without a continuation or termination path
- confidence: sure

## A wheel routed to a shared dispatcher can use another view's camera during a drag
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:224 (createDispatchCore)
- scenario: A host supplies the same pre-created dispatcher for multiple views. A pointer drag starts in view A and stays pinned there. A wheel over B finds that B's dispatcher has a held pointer and routeToHeld returns early, leaving B's view id, world conversion and deps in place. The handle sees the wheel in B rather than A, and any wheel binding it leaves can act on B.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: design
- cause: checks dispatcher ownership without checking gesture view identity
- confidence: sure

## A release that first crosses an action's drag threshold does not start the action
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:44 (onEnd)
- scenario: The recognizer has opened a drag, and its last move was 8 CSS pixels from the press. The action's threshold is 10 pixels and the pointerup comes at 12 pixels without an intervening move. The release context contains the travel needed to start, but the wrapper discards it and the drag has no effect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: threshold checks moves only
- confidence: sure

## Files read
packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts
<!-- done: 11 findings, files read: 12 -->
