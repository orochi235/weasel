## Resolving candidates evaluates params thunks twice
- where: packages/routing/src/interactions/dispatcher/walk.ts:306 (passVerdicts)
- scenario: Inspect bindings with thunked params such as the polygon tool's, with a matching binding ahead of them. The walk skips shadowed thunks by default, but resolveAll calls them anyway while preparing verdicts. Thunks on reached bindings run again and their second values can change which verdict is inherited.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/ranking.ts
- size: function
- cause: verdict generation resolves params independently of the walk
- confidence: sure

## Immediate bindings with different modifier roles are treated as duplicates
- where: packages/routing/src/interactions/dispatcher/walk.ts:192 (repeats)
- scenario: Bind one immediate action twice with the same params and different role mappings. Hold Shift on a gesture both specs accept. The first binding can return pass because its role is mapped to Alt. The second binding maps the role to Shift and would handle the input, but the walk skips it after the first attempt even though immediateRunParams would give it different roles.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: function
- cause: immediate deduplication ignores invocation options
- confidence: sure

## Starting a UI handle from a subscription notification can orphan it
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:133 (begin)
- scenario: A UI action's handle subscription immediately reports its initial state. A dispatcher subscriber responding to that notification starts the same action again, once. The nested begin installs its own handle before the outer begin records its handle in byAction. Both remain in flight and the next begin commits only the outer one, leaving the nested overlay or preview active.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: the action slot is published after subscription callbacks
- confidence: sure

## Auto-commit can erase a UI handle started by unsubscribe
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:44 (commitPrior)
- scenario: Begin a second scrub whose predecessor's unsubscribe starts another scrub for the same action. take detaches the old handle and calls unsubscribe. The nested begin installs its handle, then commitPrior deletes the slot when take returns. The outer begin's second commitPrior misses the nested handle, which stays live alongside the outer handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: action slot deleted after a reentrant callback
- confidence: sure

## A surface that removes its element can retain keyboard ownership
- where: packages/routing/src/interactions/dispatcher/useKeyLease.ts:13 (useKeyLease)
- scenario: Keep a dispatcher enabled under a stable canvasRef and conditionally remove its canvas after the user activates it. The surface-swap effect reattaches input with a null surface, but the lease's dependencies stay equal and dropKeys never runs. A registry with no remaining surface can retain its spot in key order.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: function
- cause: lease cleanup follows ref identity but ownership depends on its committed element
- confidence: sure

## An ongoing action can get stuck in flight on a one-shot key
- where: packages/routing/src/interactions/dispatcher/invokerFit.ts:20 (invokerFit)
- scenario: Bind a scrub-style ongoing action to an ordinary key such as J using a typed action or binding override. Press J once and release it. The action starts under ongoing-key, but the keyup is keyHeld and pumps a different gesture ID. Its overlay and engaged channel persist until another J press or a global cancel. A one-shot key needs a complete invocation or a rejected binding.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/actions/action.ts
- size: design
- cause: fit accepts an ongoing action for input with no continuation
- confidence: sure

## Hover prediction hides bindings that dispatch will also run
- where: packages/routing/src/interactions/dispatcher/predict.ts:58 (routed)
- scenario: Register two immediate hover actions on the same view, such as updating a hover highlight and independently updating a status readout. Real hover dispatch fans out to both, but resolveAll labels the second shadowed and explain predicts a single winner.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: design
- cause: prediction uses first-winner routing for a broadcast input
- confidence: sure

## An input consumed by a held keymap can be reserved using an action that cannot run
- where: packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)
- scenario: Open a keymap with a click binding to an action gated by offhandAllowed for a tool blocked in the current mode. The press is withheld from a canvas drag because bindsInKeymap sees a registered eligible action. The walk would decline the binding for the entire mode, so the keymap blocks a drag even though its click cannot run.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: binding probe bypasses variant-level mode restrictions
- confidence: likely

## Prediction hides Escape's outside binding while a keymap and gesture are active
- where: packages/routing/src/interactions/dispatcher/predict.ts:72 (routed)
- scenario: Open a held keymap, start a UI scrub, and bind Escape outside the keymap to an immediate action that leaves the scrub active. The dispatcher's keymap test covers this sequence and expects the outside action to run before the keymap closes. resolveOnly instead returns null and resolveAll returns an empty list because the prediction discards the pass after the keymap handles Escape.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: function
- cause: candidate reach is inferred from the final outcome instead of whether the outside pass ran
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/invokerFit.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/pressOpens.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/trackDispatchers.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 9 findings, files read: 19 -->
