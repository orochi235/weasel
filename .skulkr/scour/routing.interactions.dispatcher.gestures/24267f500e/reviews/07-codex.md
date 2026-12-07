## A deferred drag can start twice when its start callback dispatches a move
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:38 (begin)
- scenario: A thresholded drag crosses its threshold. Its start callback synchronously dispatches another above-threshold move for the same pointer, for example through a held-pointer replay after scrolling. The wrapper is still in flight and inner has yet to be assigned, so the nested move calls start again. The outer call can then overwrite the nested handle without ending it. A gesture should call start once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no starting state before calling user code
- confidence: sure

## A deferred drag skips end when the release crosses the threshold and its move callback throws
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)
- scenario: The last move is below the action threshold and pointerup is beyond it. The wrapper starts the action and calls its onMove. If that callback throws while updating the preview, control jumps to gestureRun's end error logger and the action never receives onEnd, leaving its setup or preview live after the gesture has been removed. The started action must still be ended.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic move and final end share one exception path
- confidence: sure

## A deferred handle can receive a move after its subscription canceled it
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: On the threshold-crossing move, the inner handle's subscribe calls its listener synchronously. A dispatcher subscriber cancels the drag, and the inner handle receives onEnd with cancel. After hear returns, the wrapper calls that same handle's onMove, which can recreate the preview or restart work after cleanup. The crossing move should stop when subscription ends the gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ended state checked before the subscription callback only
- confidence: sure

## Throwing after a nested start strips the replacement drag's state
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:295 (invokeAction)
- scenario: An action's start synchronously dispatches a new drag start in the same slot and then throws. The nested start installed a handle and its own origin, trail, and roles. The outer catch deletes those facts, leaving the replacement in flight with zero world delta on every move and no trail. Cleanup should affect only the failed start's state.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureFacts.ts
- size: design
- cause: start cleanup owns a slot key instead of a particular gesture
- confidence: sure

## A subscription that cancels its own gesture and then throws ends the handle twice
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:329 (invokeAction)
- scenario: A handle's subscribe immediately tells the dispatcher listener, which calls cancelAll. The handle's onEnd runs, then subscribe throws. InFlightGestures.open rethrows even though the handle has already left flight, and invokeAction calls onEnd again with cancel. If the subscriber also started a replacement in the same slot, the catch deletes its facts. The canceled handle must end once and the replacement must keep its facts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: design
- cause: subscription failure loses the handle's teardown status
- confidence: sure

## A drag hand-off can replace a new drag opened by the old handle's end callback
- where: packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)
- scenario: A handle passes on a move, and its onEnd opens a follow-up drag for the same pointer using handleInput. endPassed has removed the old handle before that callback runs. The hand-off checks only for cancelAll and walks the old press anyway. An ongoing fallback commits the new handle before taking its slot. If no fallback takes it, notePassed can still overwrite the new drag's trail and pump an unrelated move into it. The hand-off should leave the new drag alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: hand-off validates global cancellation but ignores slot replacement
- confidence: sure

## Ongoing actions can open on one-shot input without any normal way to end
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:268 (invokeAction)
- scenario: A host registers an ongoing action with a click binding and its start creates a preview. The click opens ongoing-click, but pointerup has already happened and even a future pointerup targets pointer-<id>. The preview and engagement remain until another matching click or cancelAll. One-shot input must either reject the ongoing binding or complete the handle within the dispatch.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invokerFit.ts
- size: function
- cause: handles admitted without a corresponding completion event
- confidence: sure

## Adding a view resolver while a pointer is held can redirect its release away from the root drag
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:191 (resolverFor)
- scenario: A drag begins while the hook has no views option and opens a handle on the root. Before release the host supplies views, and the pointer is now over a panel with its own dispatcher. routeDown recorded no entry, so routeAt uses the new resolver and the release goes to the panel. The root handle remains in flight. The pointer should stay routed to the root until its release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a root pin without a resolver is indistinguishable from an unpressed pointer
- confidence: sure

## Actual traces omit keymap-only decisions that prediction can explain
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)
- scenario: With a live keymap open and no gestures in flight, press plain Escape. The router closes the keymap and returns handled without running a pass. explain can build a predicted handled record with no winner, but actual dispatch writes no record even while tracing. The trace should record the handled input and its lack of a firing binding.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: trace emission requires a candidate walk
- confidence: sure

## A cascading keymap trace drops the first pass that declined the input
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)
- scenario: Open a cascading keymap with a binding for a key whose action is disabled, and give the same key an ambient binding that fires. The real trace contains only the ambient pass, so the keymap match and its refusal disappear. The dispatch record promises every match and why it did or did not fire.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts, packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: design
- cause: a multi-pass dispatch is represented by the last walk alone
- confidence: sure

## A nested reroute can give a fallback action another view's deps and rules
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:207 (createDispatchCore)
- scenario: A wheel in panel A reaches an action that synchronously replays a held pointer in panel B and returns pass. Panel B has no active drag yet, so the original wheel can be routed to A. The replay changes routedId. A's remaining candidates still have A's captured viewId and wheel coordinates, but their lookups now read B's deps, and a subsequent keymap pass also reads B's rule context. Each dispatch should use the view selected when it started.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invocation context closes over a mutable routing slot
- confidence: sure

## Unsubscribing an ending handle can erase a replacement's drag facts
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:81 (endGesture)
- scenario: A handle's unsubscribe synchronously starts a new drag in the same slot, for example from a cleanup notification. take has already removed the old handle before calling unsubscribe, so the nested start succeeds. The outer end then drops the replacement's origin and hand-off entry. The same ordering at endAllGestures clears facts for handles created during takeAll. The ending gesture should remove its own facts before calling user cleanup.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: design
- cause: fact cleanup runs after the unsubscribe callback
- confidence: sure

## A drag hand-off resolves a new action without recording the decision
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:134 (handleRouted)
- scenario: A drag starts with action A, which passes its first move, and the dispatcher reranks the press and starts action B. With recording enabled, only the original press that fired A appears in the trace, so someone diagnosing which action fired and why cannot see B's selection or its competitors. The hand-off ranks and walks candidates and should leave a dispatch record for that decision.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/handOff.ts
- size: function
- cause: the hand-off walk bypasses trace emission
- confidence: sure

## resolveAll promises claim-barred matches that it omits
- where: packages/routing/src/interactions/dispatcher/dispatcherApi.ts:217 (Dispatcher.resolveAll)
- scenario: A press matches a general drag and a resize binding that reads an exclusive affordance claim. A caller enumerating matches with resolveAll sees only the resize binding because prediction ranks with collectBarred disabled and verdictsOf walks only the surviving ordered list. The API says every matching binding is returned and nothing is dropped, so callers cannot tell the general drag was barred by the claim.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: claim-barred matches are outside the result's verdict model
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
