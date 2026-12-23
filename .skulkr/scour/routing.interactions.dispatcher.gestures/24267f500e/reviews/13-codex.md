## A start that cancels the dispatcher leaves its pending drag facts behind
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:337 (invokeAction)
- scenario: A pointer action calls cancelAll from start and returns a handle or an empty handle. Its origin, trail and roles have already been stored, but endAllGestures only drops facts for registered handles. The outer start notices the cancellation and returns without dropping its pending facts. Repeating with new touch pointer IDs retains records that no release or subsequent cancelAll can remove.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending facts outlive rejected start
- confidence: sure

## A throwing start can erase a replacement drag's facts
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:320 (invokeAction)
- scenario: An action's start routes a replacement press with the same pointer ID, for example when delegating to a different tool, then throws. The replacement has registered its handle and sampled its own origin. The catch drops the shared slot's facts unconditionally, so the replacement keeps running but sees zero drag delta and no trail on its next move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup keyed by slot without checking ownership
- confidence: sure

## A replacement started by an ending handle receives the outer press's origin
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:293 (invokeAction)
- scenario: A new press on the same pointer slot commits the previous gesture, whose onEnd synchronously dispatches a press and opens a replacement in that slot. The outer invocation resumes and overwrites the replacement's origin and trail with the outer press before it checks for displacement. The surviving replacement's next move measures travel from the wrong press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture slot checked after writing facts
- confidence: sure

## A deferred subscription failure cancels the drag at its press coordinates
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:313 (invokeAction)
- scenario: A drag begins at x=10 and crosses its threshold at x=30. Its newly started handle throws while subscribing. The error callback ends the gesture using the captured pointerdown, so the handle's cancel callback sees x=10 and a zero delta even though the gesture had already reached x=30. It can also lose the sampled trail because the context is built as a press.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: deferred error cleanup captures the opening event
- confidence: sure

## A trace listener can cause a replacement drag to inherit a hand-off meant for another handle
- where: packages/routing/src/interactions/dispatcher/handOff.ts:33 (handOff)
- scenario: A drag passes at x=30 and another action takes it. A trace subscriber reacts to the hand-off record by canceling that drag and dispatching a fresh press in the same pointer slot. After the subscriber returns, notePassed writes the old trail and skip set into the fresh drag, then pumpGesture sends it the old move. The new drag should start with its own trail and receive only its own moves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synchronous trace publication before hand-off state is settled
- confidence: sure

## A held key repeat can be consumed outside its binding's reach
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:179 (pumpGesture)
- scenario: Holding a key starts an ordinary focused binding. A repeat delivered with keyReach held=false and over=true still returns handled for that existing slot, whereas the same reach would not reach the binding on press and cannot end it on release. A host sending over-only key events can suppress a repeat that belongs to the newly focused surface.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: function
- cause: held-repeat fast path ignores key reach
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/firstSeen.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 6 findings, files read: 13 -->
