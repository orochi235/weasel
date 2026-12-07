## Deferred drag thresholds measure scaled surface units
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:27 (deferredStart)
- scenario: A canvas inside a 2× CSS scale supplies clientToLocal and sets a 20px drag threshold. A move of 20 client pixels gives a screenDelta of 10 via invocationCtx.localDelta, so the action waits for 40 client pixels despite the threshold being specified in screen pixels.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/invocationCtx.ts
- size: function
- cause: threshold uses the delta mapped for surface movement
- confidence: sure

## A declined keymap candidate can emit a refusal for a key that succeeds
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:121 (route)
- scenario: Open a cascading keymap whose binding for a key is disabled, with an enabled ambient binding for the same key. The 'only' pass calls refused before routeThroughKeymap runs the 'none' pass and the ambient action succeeds. The callback is documented for keys that went unhandled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refusal published before keymap routing has a final outcome
- confidence: sure

## A tapped keymap loses its fallback drag bindings on hand-off
- where: packages/routing/src/interactions/dispatcher/handOff.ts:19 (handOff)
- scenario: Tap a leader keymap with two drag candidates. The first takes the drag, so routeThroughKeymap calls inputSeen and the tapped keymap closes. When the winner later returns 'pass', the replay carries 'only', but the walk uses the currently innermost keymap, which is now gone. The second binding from the original press never gets the drag.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: hand-off stores the keymap pass without the keymap identity
- confidence: sure

## Hand-off can restart a drag after cancelAll
- where: packages/routing/src/interactions/dispatcher/handOff.ts:17 (handOff)
- scenario: A drag returns 'pass' and its cancel callback switches tools and calls cancelAll. endPassed removes the old drag and runs the callback, then handOff proceeds to rank and start a replacement. The replacement survives the cancellation that was meant to end the input session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hand-off ignores cancellations during the outgoing action's onEnd
- confidence: sure

## A wheel can reach a handle that has already ended
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:167 (pumpGesture)
- scenario: A pointer drag and a held-key action each have an onWheel callback. The newer handle cancels both through cancelAll and returns false. The snapshot loop still calls the older handle's onWheel after its onEnd, allowing it to mutate state or consume the event even though it has ended.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wheel snapshot entries are used without checking liveness
- confidence: sure

## Synchronous nested dispatch overwrites the outer event's invocation context
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)
- scenario: A shared dispatcher routes a hover in view A to two immediate actions. The first synchronously dispatches an event in view B. The hover walk resumes for the second action, but immediateRunParams now sees B's viewId while the binding and deps came from A. The outer event's context should remain A throughout its walk.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutable routing fields are overwritten without being restored
- confidence: sure

## Timed drag subscription can leak when its initial notification cancels the drag
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:22 (hear)
- scenario: The action reaches its threshold and subscribes to a live source that immediately emits its current state. A dispatcher subscriber cancels the gesture in that notification. The wrapper deletes the listener before the inner unsubscribe is available, then hear stores the returned unsubscribe under the deleted key. The source stays subscribed and the same move can reach the ended action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription installation assumes callbacks cannot tear it down
- confidence: sure

## Carry predictions can pick an action that cannot run at that stage
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:249 (invokeAction)
- scenario: An enabled immediate carry binding is ranked ahead of an ongoing binding for the same target. On carry enter, resolveOnly predicts the immediate action, but handleInput skips it and starts the ongoing action. The stage is already known at prediction time.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: carry-stage filtering only runs in the invocation path
- confidence: sure

## Unspecified physical key codes can collide in direct dispatch
- where: packages/routing/src/interactions/dispatcher/gestureIds.ts:60 (keyHeldGestureId)
- scenario: A host forwarding keyboard events as InputEvents passes code: '' for two held keys, as synthesized DOM keyboard events can report. Both map to key-held-; the second start is suppressed and releasing either can end the first. The DOM adapter omits empty codes and direct dispatch should fall back to key as well.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback treats an empty code as a physical identity
- confidence: sure

## An outer wheel binding can steal input from a nested shadow DOM surface
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:152 (landedNestedIn)
- scenario: Mount a wheel-enabled canvas inside a web component's open shadow root, inside another wheel-enabled surface. At the outer listener event.target is the shadow host. The scan misses the inner canvas, so the outer capture listener dispatches and can stop the wheel before the inner listener sees it. The inner surface should have first refusal.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: function
- cause: surface lookup uses the retargeted element and parentElement
- confidence: sure

## One-shot inputs can leave ongoing handles open indefinitely
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:318 (invokeAction)
- scenario: Bind an ongoing action with a preview and onEnd to a click. The click installs the handle under ongoing-click. Its pointer release has already happened, and subsequent pointer releases use pointer slots. The preview and any resources owned by the handle stay live until another click invokes an ongoing action or someone calls cancelAll.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: one-shot bindings are allowed to open handles with no end event
- confidence: sure

## Press-time prediction presents rejected ongoing bindings as winners
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:268 (invokeAction)
- scenario: Ask explain or resolveOnly about a pointerDown binding with an ongoing invoker. The query walk reports it would fire, although the real walk rejects it as misbound without attempting start. A debug display or cursor probe treats a binding that cannot run as available.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: structural misbinding is checked only when invoking
- confidence: sure

## One cascading key can produce two conflicting trace records
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:120 (route)
- scenario: With a cascading keymap open, send a key bound only to an ambient action. The empty keymap pass logs unhandled and the ambient pass logs handled with a winner. A trace reader sees two resolutions for one InputEvent even though DispatchRecord describes one record per input.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
- size: function
- cause: trace output is emitted per routing pass
- confidence: sure

## Misbound-action diagnostics retain every bad action ID for the life of the module
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:226 (reportMisbound)
- scenario: A long-lived editor mounts and unmounts generated controls whose action IDs include item IDs and whose shared configuration mistakenly binds an ongoing action to hover. Hover each control once. Every generated ID remains in reportedMisbound after its action and dispatcher are gone, and the set grows across documents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-wide deduplication set keyed by unbounded action IDs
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
<!-- done: 14 findings, files read: 12 -->
