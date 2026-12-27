## A failed Clear can restore the records it appeared to remove
- where: packages/devtools/src/views/DispatchView.tsx:91 (clear)
- scenario: With records visible, press Clear when the transport rejects that request while a normal trace read is already in flight. Clear empties the table immediately, but the failed tail leaves the old cutoff in place. The normal read can repopulate the table with pre-Clear records and clears the failure alert as it applies the slice. A failed Clear should preserve the prior state or keep its failure visible instead of appearing to succeed.
- evidence: read
- severity: low
- size: function
- cause: optimistic clear has no rollback and shares its error state with polls
- confidence: sure

## A late Clear failure can show an old root's error on a new root
- where: packages/devtools/src/views/DispatchView.tsx:101 (clear)
- scenario: Press Clear and switch roots while its boundary request is pending. If the old root disappears, the client rejects its pending request. The rejection handler writes the old root's error into the active view, even though the success handler guards its updates by follower. The new root should show only its own errors.
- evidence: read
- severity: low
- size: function
- cause: unscoped asynchronous error update
- confidence: sure

## A coord slice can cross an off-on toggle while waiting for Clear
- where: packages/devtools/src/views/DispatchView.tsx:75 (DispatchView)
- scenario: Over a delayed connection, press Clear, then let a coord read containing post-boundary conversions arrive while the Clear reply is delayed. Turn coords off and back on before that reply arrives. The slice passed the follower's generation check on arrival but the view appends it after the toggle. The next read restarts from the oldest retained record, so the post-boundary conversions can appear twice with duplicate row ids.
- evidence: read
- severity: low
- size: function
- cause: coords generation checked before an asynchronous wait
- confidence: sure

## Closing a keymap can hide the reason Escape was handled
- where: packages/devtools/src/views/FallthroughDiagram.tsx:271 (FallthroughDiagram)
- scenario: Open a keymap with a binding for 2 and press Escape to close it, as in the routing package's dispatcher.keymapTrace test. The dispatcher records a handled event with skipped set to keymap and no matching bindings. The diagram renders only “Nothing matched this input” and the Decision path says “0 ranked, none fired” followed by “handled.” The inspector should show that the keymap settled the input, as it does for a skipped record with candidates.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/DecisionPath.tsx
- size: function
- cause: the no-match branch bypasses the skipped-walk explanation
- confidence: sure

## The diagram-port example shows the wrong target specificity
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:75 (portsConnect)
- scenario: Open the ClaimDropped story. Its ranked row shows target specificity 1 for the explicit affordance:layer:diagram-ports route. The engine assigns target specificity 4 to an affordance name. The example should display the same tuple as the dispatcher for that binding.
- evidence: read
- severity: low
- size: line
- cause: handwritten specificity uses the body-target rank
- confidence: sure

## Re-enabling fps can present a paint from before the switch was turned off
- where: packages/devtools/src/views/FrameView.tsx:60 (FrameView)
- scenario: Measure a frame, then turn fps off and on while the canvas cannot paint, for example while a split view has collapsed the canvas to zero width. Canvas painting exits before beginFrame, which is the hook that clears the sink's old measurement when fps is off. The new polling run accepts that same stored measurement from get-frame as a current frame. The tab should show that no paint was measured in the new run.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugSink.ts, packages/core/src/debug/useDebugSink.ts
- size: design
- cause: request generation has no association with measurement generation
- confidence: sure

## Files read

packages/devtools/src/views/Bindings.tsx
packages/devtools/src/views/CoordTable.tsx
packages/devtools/src/views/DecisionPath.tsx
packages/devtools/src/views/DispatchView.module.css
packages/devtools/src/views/DispatchView.tsx
packages/devtools/src/views/FallthroughDiagram.fixtures.ts
packages/devtools/src/views/FallthroughDiagram.module.css
packages/devtools/src/views/FallthroughDiagram.stories.tsx
packages/devtools/src/views/FallthroughDiagram.tsx
packages/devtools/src/views/FrameView.module.css
packages/devtools/src/views/FrameView.tsx
packages/devtools/src/views/GestureRoute.module.css
packages/devtools/src/views/GestureRoute.stories.module.css

<!-- done: 6 findings, files read: 13 -->
