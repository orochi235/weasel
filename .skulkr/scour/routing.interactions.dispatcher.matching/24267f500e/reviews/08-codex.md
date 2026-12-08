## A reentrant UI begin from subscribe orphans a handle
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:132 (begin)
- scenario: An ongoing slider action synchronously publishes its initial state from subscribe. A listener calls begin for the same action. The first handle is already in flight but absent from byAction, so the nested begin opens a second handle. The outer begin overwrites the second handle's index entry, leaving it in flight when the outer control ends or another begin occurs. A same-action begin should retire the prior handle.
- evidence: read
- severity: medium
- size: function
- cause: action index installed after subscription callbacks
- confidence: sure

## UI auto-commit can orphan a handle opened by the commit callback
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:116 (begin)
- scenario: An action's start calls begin for itself once, and the resulting handle's commit callback opens another same-action handle. The outer begin commits the first nested handle at its second commitPrior call, which opens the replacement, then overwrites the replacement's byAction entry and leaves it in flight. The replacement needs to be ended or retain ownership of the action slot.
- evidence: read
- severity: low
- size: function
- cause: auto-commit assumes onEnd leaves the action slot empty
- confidence: sure

## Binding params can change between the gate and the action
- where: packages/routing/src/interactions/dispatcher/walk.ts:219 (walk)
- scenario: An immediate click binding computes a scheduled time from the clock in its params thunk. Its pure enabled callback checks whether that time is within the selected slot. If the clock ticks past the boundary before invocation, the second thunk call supplies a time the gate would have declined. resolveOnly can also report the second time as the one that passed. Both should use the params resolved for the gate.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: design
- cause: resolved params discarded after gating
- confidence: sure

## Shadowed bindings can throw out of a dispatch that already fired
- where: packages/routing/src/interactions/dispatcher/walk.ts:184 (walk)
- scenario: Two bindings match a click. The higher one fires successfully. The lower one's params thunk reads from an editor or selection that the winning click just closed, and throws. The dispatcher calls the thunk before checking whether the candidate is shadowed, so handleInput throws after the winner has already made changes. A normal walk should leave the shadowed thunk uncalled.
- evidence: read
- severity: medium
- size: line
- cause: params resolved before the stop check
- confidence: sure

## Distinct opaque params can suppress fallback bindings
- where: packages/routing/src/interactions/dispatcher/walk.ts:185 (walk)
- scenario: Two click bindings for the same action differ by a Date in params, such as two proposed schedule dates. The action declines the first date and would accept the second. sameParams compares only own enumerable keys and considers both Date instances equal, so the second date is never offered to enabled. The same failure occurs for distinct Maps or Sets.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/bindingOpts.ts
- size: function
- cause: structural equality ignores opaque object values
- confidence: sure

## A disabled held binding swallows an otherwise exempt key
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:138 (routeThroughKeymap)
- scenario: The open keymap binds only held Mod+S, and its registered action is eligible but disabled. An ambient immediate Mod+S binding would save. The held-spec probe withholds the immediate event before the Ctrl or Cmd exemption, then the held dispatch finds the action disabled and can only offer the held event to ambient bindings. The immediate save never runs even though the keymap could not take the chord.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: spec-only lookahead reserves both halves of a key
- confidence: sure

## A right-click-only keymap suppresses secondary drags
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:155 (routeThroughKeymap)
- scenario: With a context-menu binding in the open keymap and a secondary drag in the active tool, move beyond the drag threshold while holding the secondary button. The recognizer clears the buffered press before dispatching its drag-stage copy, so this press can no longer become a context menu. The router still reserves it on the strength of the context-menu binding. The drag never starts and release emits no menu.
- evidence: read
- severity: medium
- size: function
- cause: drag-stage input treated as a still-buffered press
- confidence: sure

## Reentrant cancellation from unsubscribe ends another handle twice
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:108 (takeAll)
- scenario: Two handles are in flight. While cancelAll removes the first, its unsubscribe runs a listener that calls cancelAll again. The nested call sees and ends the second handle. The outer call still returns the second handle from its snapshot, so the dispatcher calls its onEnd again. Each handle should exit flight once and receive one onEnd.
- evidence: read
- severity: medium
- size: function
- cause: unsubscribe callbacks run before the full snapshot is detached
- confidence: sure

## Canceling during subscribe and then throwing ends the same handle twice
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:90 (open)
- scenario: A new ongoing handle publishes synchronously from subscribe. A listener cancels the dispatcher, ending the handle. If the subscription then throws, open propagates that exception even though the handle is already gone. Both gesture and UI callers treat the throw as a signal that they still owe the handle an onEnd and cancel it a second time.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: subscription exception loses the already-ended outcome
- confidence: sure

## An unhandled touch hold dismisses a keymap before the click it binds
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:166 (routeThroughKeymap)
- scenario: Tap a leader whose keymap binds a click, then touch the target and hold still past the long-press threshold. With no long-press or context-menu binding, the recognizer tries both and keeps the press buffered for the click on release. The router counts the unhandled long-press as a stroke and closes the keymap before that click can run.
- evidence: read
- severity: medium
- size: function
- cause: unhandled hold counted as a settled press
- confidence: sure

## Resolve-all drops declined candidates from the first keymap pass
- where: packages/routing/src/interactions/dispatcher/predict.ts:82 (resolveAll)
- scenario: An open keymap binds a wheel gesture to an action that declines, and an ambient wheel binding then wins. resolveAll returns the ambient winner alone because routed retains only the last pass for candidates. The API promises every matching candidate with a verdict, including the first pass's disabled candidate.
- evidence: read
- severity: low
- size: function
- cause: prediction retains candidates from one pass only
- confidence: sure

## Equal params suppress fallbacks with distinct gesture behaviors
- where: packages/routing/src/interactions/dispatcher/walk.ts:185 (walk)
- scenario: An active tool and an ambient action both bind a drag to the same ongoing action with equal params but different opts.behaviors. The invoker returns an empty handle for the active binding's behavior and can start with the ambient binding's behavior. The walk skips the latter because its deduplication records only the params. The same issue affects bindings distinguished by opts.roles or dragThresholdPx.
- evidence: read
- severity: medium
- size: function
- cause: attempt deduplication ignores invocation options
- confidence: sure

## A replacement surface inherits the old surface's pending double click
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:122 (useDispatcherIn)
- scenario: Click a drawing surface, replace its DOM element under the same hook and ref, then click the replacement at the same coordinates within the double-click interval. The element swap reattaches input, but the new recognizer gets the old ClickMemory and emits a double-click on the replacement even though it received only one click. Memory should survive listener reattachment to the same element and reset when the element changes.
- evidence: read
- severity: medium
- size: function
- cause: click memory follows the hook across surface identities
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 13 findings, files read: 16 -->
