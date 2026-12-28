## Adjusting an immediate operation can execute a replacement action
- where: packages/routing/src/interactions/actions/lastOperation.ts:245 (LastOperationKeeper.wrap)
- scenario: Run a parameterized immediate action that pushes one history entry, then register a different immediate action under the same id. Adjusting the old panel undoes the original edit and executes the replacement with the original action's parameters and selection. The old operation should decline adjustment when its registration has changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: immediate replay resolves by id without checking the original registration
- confidence: sure

## A tuning that replaces enabled loses earlier parameter defaults
- where: packages/routing/src/interactions/actions/tuning.ts:165 (tuneOnce)
- scenario: A root tuning sets a command's axis to y and a canvas tuning supplies an enabled predicate that admits axis y. Trigger without an explicit axis. The replacement predicate receives no axis and refuses, even though the invoker would receive y. A replacement predicate should see the same parameter defaults as the invoker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing the predicate also discards its earlier parameter layers
- confidence: sure

## Preview-only actions lose their tuned view when eligibility is checked
- where: packages/routing/src/interactions/actions/tuning.ts:128 (invokedParams)
- scenario: Register an action with preview and a view eligibility rule, but no invoker or enabled predicate. Tune its viewId to minimap and call registry.preview without explicit params. Eligibility reads the rule context's default view and can refuse the preview, even though the preview callback's wrapped params name minimap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parameter discovery for actions without an invoker only inspects enabled wrappers
- confidence: sure

## The last-operation panel can show params the ongoing action did not use
- where: packages/routing/src/interactions/actions/lastOperation.ts:310 (LastOperationKeeper.ongoing)
- scenario: Start a replayable drag whose axis comes from a registered tuning, then release that tuning and register a replacement with another axis before pointerup. The captured invoker and its binding-param resolver still use the original tuning at commit. The keeper reads the new registry tunings and shows the replacement axis. Adjusting another field then replays with the wrong axis.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: function
- cause: release reads live registration layers rather than the layers captured by the handle
- confidence: sure

## An ongoing drop or paste loses its items when the last-operation panel rechecks the gate
- where: packages/routing/src/interactions/actions/lastOperation.ts:302 (LastOperationKeeper.ongoing)
- scenario: A replayable one-shot drop action accepts image items by checking carried.items in enabled and commits one entry. The dispatcher supplies the items at admission and supplies the readable items in ctx.arrival on start. Adjusting the resulting panel calls enabled with carried undefined, so the action that accepted the image now refuses and the panel closes.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts
- size: function
- cause: saved gate context captures carry payloads but omits drop and paste items
- confidence: sure

## An immediate action's last-operation replay drops the original input gate context
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:46 (createScopeOperationHost)
- scenario: A parameterized immediate action bound to a file drop admits the drop through enabled's carried items and writes one entry. Its last-operation panel can display the edit, but adjustment asks the ordinary trigger gate, which passes undefined for carried, and refuses. The rerun still has the original file data in its params. A double-click action gated at the press likewise gets gated at the release on replay.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/runGates.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: design
- cause: immediate replay preserves run params without preserving admission facts
- confidence: sure

## Last-operation tracking gives end-only handles a move callback
- where: packages/routing/src/interactions/actions/lastOperation.ts:334 (LastOperationKeeper.ongoing)
- scenario: A replayable drag commits from the release position in onEnd and has no onMove. Adding a params form makes feedMove and settledInFlight report its pointer moves as handled, since they check callback presence. The same end-only action driven by a UI control also appears to consume updates: a control started with amount 2 and updated to 4 commits the captured 2, while the panel records 4. A tracking wrapper should preserve the absence of onMove and keep the params the handle actually received.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional move wrapper records updates even when the inner handle cannot receive them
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

<!-- done: 7 findings, files read: 23 -->
