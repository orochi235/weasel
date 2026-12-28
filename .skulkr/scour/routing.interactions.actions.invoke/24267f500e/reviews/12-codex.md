## An enabled override drops params supplied by earlier tunings
- where: packages/routing/src/interactions/actions/tuning.ts:165 (tuneOnce)
- scenario: Tune an immediate command with `{ params: { axis: 'x' } }`, then use a separate tuning to override its gate with one that requires `params.axis === 'x'`. Trigger it without explicit params. Its invoker would receive the tuned axis, but the override replaces the wrapper carrying that axis and refuses the command.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing the gate discards its parameter layers
- confidence: sure

## A preview-only action's tuned view disappears from its eligibility check
- where: packages/routing/src/interactions/actions/tuning.ts:128 (invokedParams)
- scenario: Register an action with a preview and a rule restricting it to the minimap, then tune it with `{ params: { viewId: 'minimap' } }`. Calling `registry.preview` with no explicit params refuses the preview because an action with neither an invoker nor an enabled callback has no recorded params for eligibility, even though its preview callback is wrapped with those params.
- evidence: read
- severity: low
- fix:
- size: design
- cause: invocation params are inferred solely from invoker and enabled wrappers
- confidence: sure

## Adjusting an imported edit loses the items its gate needs
- where: packages/routing/src/interactions/actions/lastOperation.ts:302 (LastOperationKeeper.ongoing)
- scenario: Bind an ongoing import action to a file drop, with an enabled predicate that accepts only images in `carried.items` and a replayable placement commit. The dispatcher gives the predicate the dropped image and commits the handle. Changing the placement in the last-operation panel undoes it, then asks the predicate with no carried items, restores the old edit and dismisses the panel. The same loss happens for a paste with a content-dependent gate.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the replay gate captures carry payloads but omits drop and paste arrivals
- confidence: sure

## The last-operation panel remembers UI params after an update clears them
- where: packages/routing/src/interactions/actions/lastOperation.ts:305 (LastOperationKeeper.ongoing)
- scenario: Begin a replayable width edit with width 8, call the public `control.update()` to preview the action's default width, then commit. The action's move receives no params and can commit the default, but the panel initializes its width field to 8. A subsequent adjustment to a different field replays with that stale width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the keeper only records updates that contain a params object
- confidence: sure

## A reentrant input can leave a live UI edit without its controller
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:85 (useOngoingAction)
- scenario: Two controls drive the same action. When B starts, A's `onEnded` synchronously calls B's `input` to restore a linked control value. The inner start wins and B stores its live handle. The outer start then returns null because the dispatcher detects the newer start, and overwrites B's handle with null. B's subsequent cancel or unmount cannot end the edit still in flight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the outer start publishes its result after a newer reentrant start
- confidence: sure

## Adjusting an edit can evict an unrelated undo branch
- where: packages/routing/src/interactions/actions/lastOperation.ts:192 (LastOperationKeeper.adjust)
- scenario: Use branching history with a limit of one. Make edit A, undo it, then make adjustable edit B so A remains as an alternate branch. Adjust B. The replacement pushes while B is on the redo stack, so history briefly adds B as a branch and evicts A to enforce the limit. The keeper then drops old B, leaving no alternate branch.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperationStack.ts, packages/history/src/history.ts, packages/history/src/recording.ts
- size: design
- cause: branch eviction runs before the superseded entry is removed
- confidence: sure

## Replacing a tuning during a drag makes the panel describe the wrong commit
- where: packages/routing/src/interactions/actions/lastOperation.ts:310 (LastOperationKeeper.ongoing)
- scenario: Start a replayable drag under a tuning with a static factor of 2. Release that tuning and register one with a factor of 3 before pointerup. An action reading its captured binding options on commit, as the stretch action in lastOperation.ongoing.test.tsx does, commits with factor 2. The keeper reads the live registration at release and shows 3. Adjusting another field can then replay with factor 3 even though the user left the factor untouched.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: function
- cause: the keeper samples the live tuning list instead of the layers captured by the running invoker
- confidence: sure

## An immediate drop replay is gated as a point-only trigger
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:48 (createScopeOperationHost)
- scenario: A synchronous drop action accepts images only when its gate sees an image in `carried.items` and makes one undoable edit with adjustable placement params. The first drop commits. During adjustment the actual image is still in the saved run params, but rerun calls the ordinary trigger gate with no carried argument. The gate refuses and the keeper restores the original placement and dismisses the panel.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: design
- cause: immediate replays keep invocation params without their input gate context
- confidence: sure

## Files read

packages/routing/src/interactions/actions/invoker.ts
packages/routing/src/interactions/actions/keyOrder.ts
packages/routing/src/interactions/actions/lastOperation.ts
packages/routing/src/interactions/actions/lastOperationStack.ts
packages/routing/src/interactions/actions/lastOperationValues.ts
packages/routing/src/interactions/actions/modifierRoles.ts
packages/routing/src/interactions/actions/overlay.ts
packages/routing/src/interactions/actions/pressScope.ts
packages/routing/src/interactions/actions/previewItems.typetest.ts
packages/routing/src/interactions/actions/proposedNode.ts
packages/routing/src/interactions/actions/refusal.ts
packages/routing/src/interactions/actions/registry.ts
packages/routing/src/interactions/actions/runGates.ts
packages/routing/src/interactions/actions/runParams.ts
packages/routing/src/interactions/actions/scopeNode.ts
packages/routing/src/interactions/actions/scopeOperationHost.ts
packages/routing/src/interactions/actions/showPreview.ts
packages/routing/src/interactions/actions/toolOffhand.ts
packages/routing/src/interactions/actions/tunedForm.ts
packages/routing/src/interactions/actions/tuning.ts
packages/routing/src/interactions/actions/useCommand.ts
packages/routing/src/interactions/actions/useLastOperation.ts
packages/routing/src/interactions/actions/useOngoingAction.ts

<!-- done: 8 findings, files read: 23 -->
