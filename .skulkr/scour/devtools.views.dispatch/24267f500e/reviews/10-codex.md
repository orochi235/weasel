## A replaced connection's Clear failure appears in the current Dispatch tab
- where: packages/devtools/src/views/DispatchView.tsx:101 (DispatchView)
- scenario: Press Clear, then replace DevtoolsPanel's transport while the same root ID and view stay mounted. If the previous client's tail request rejects after the follower changes, the rejection displays the disconnected client's error in the current tab. The new follower should only show its own errors.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Clear's rejection handler has no follower lifetime check
- confidence: sure

## An empty match list hides why the dispatcher handled the input
- where: packages/devtools/src/views/FallthroughDiagram.tsx:270 (FallthroughDiagram)
- scenario: Press Escape in an open keymap with no Escape binding and expand the handled trace row. The keymap closes without a binding walk, as exercised by dispatcher.keymapTrace.test.ts. The diagram only says nothing matched and hides the keymap explanation already defined in RankedStage.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: skipped walk explanation is gated on a nonempty match list
- confidence: sure

## Frame polling can restore an old measurement after the user switches FPS off
- where: packages/devtools/src/views/FrameView.tsx:60 (FrameView)
- scenario: With a measured frame visible, switch FPS off while the remote page's state acknowledgment is delayed. The switch turns off optimistically and the run ID invalidates the old read, but polling stays enabled by the old confirmed snapshot. A new frame request started in that interval can return the old measurement, which is accepted under the new run ID and displayed under the off switch. The disabled run should not accept or display FPS measurements.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the polling and display gates ignore the optimistic switch state
- confidence: sure

## The bare-drag story shows the wrong modifier requirements for all three bindings
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:31 (bareDragSelect)
- scenario: Open BareDragSelect to inspect the competing select, marquee contribution and pan routes. The story displays three routes without modifiers, which means unmodified input only. The select tool binding in usePickerSelectTool.ts and createAreaSelectContribution both allow optional Shift, and createDragPanContribution uses ANY_MODS. The displayed routes should describe the bindings named by the story.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hand-written routes omit the bindings' optional modifiers
- confidence: sure

## The default Escape story attributes deselection to the wrong action
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:9 (escapeInPathEdit)
- scenario: Open the default story to see why Escape falls through while editing a path. It identifies the declining candidate as escape, but the Escape preset registers deselect and dispatch.cancelAll. The idle binding whose gate returns not-applicable during anchor editing is deselect. The story also shows only a mode rule for leavePathEdit, though it is eligible when editing anchors even in normal mode.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixture diverged from the Escape preset's actions and eligibility
- confidence: sure

## The diagram-port story reports an incorrect specificity for its winning route
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:78 (claimDropped)
- scenario: Open ClaimDropped and compare the winning affordance route to the Ranked table. The table shows target specificity 1, which is the score of a body class or predicate. The shown affordance:layer:diagram-ports route has target specificity 4 under specificity.ts.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the named affordance fixture uses the predicate specificity
- confidence: sure

## The prediction story puts mutually exclusive modifier specs on one matched binding
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:100 (predictedHover)
- scenario: Open PredictedHover with the input showing no held modifiers. The winning binding lists both an unmodified route and a route requiring Shift as alternatives. routesForSpec computes modifiers once per spec and only varies the descriptor arguments across routes. If those were two bindings, the Shift-required one would not match this input. The fixture should show the matching spec, or a single optional-Shift spec if the same binding accepts both inputs.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the fixture models modifier variants as arguments of one binding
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

<!-- done: 7 findings, files read: 13 -->
