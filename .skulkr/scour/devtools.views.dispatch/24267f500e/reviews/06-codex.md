## Clear can discard inputs that happen after the click
- where: packages/devtools/src/views/DispatchView.tsx:61 (DispatchView)
- scenario: With records already visible, click Clear while a get-trace request is still on its way to the page. Trigger a handled input before the page processes that request. The reply contains the new input, but the view drops the whole slice and the follower advances past it, so subsequent polls never show that post-clear input.
- evidence: read
- severity: medium
- fix: packages/devtools/src/trace.ts, packages/devtools/src/page/handlers.ts
- size: design
- cause: clearing by request generation while consuming the entire reply cursor
- confidence: sure

## Coordinate pairs lose their alignment in the grid
- where: packages/devtools/src/views/CoordTable.tsx:50 (show)
- scenario: Record client points (9, 20) and (100, 20). The cell string pads both values with ordinary spaces, which the grid collapses, so the second coordinate starts at different positions across the rows. The table computes a shared width to align both coordinates.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/TraceTable.module.css
- size: line
- cause: collapsible whitespace in padded cells
- confidence: sure

## The Escape story shows matcher results in ranked order
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:19 (escapeInPathEdit)
- scenario: Open Escape in Path Edit and compare the Matched and Ranked stages. Both show leavePathEdit before tool.resetToDefault. The dispatcher's matching test for this scenario records reset before leavePathEdit, then moves leavePathEdit ahead at ranking because its context rule holds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ranked order copied into the matcher fixture
- confidence: sure

## The ranked table hides which contribution supplied a binding
- where: packages/devtools/src/views/FallthroughDiagram.tsx:184 (RankedStage)
- scenario: Register two ambient contributions for the same gesture and action with identical params. One fires and the other is marked duplicate. The ranked table shows the action, route, tier and specificity for both, but drops their distinct owner IDs. The Matched table shows both owners in matcher order, which can differ from rank order when one binding names the routed view. The reader cannot reliably tell which contribution fired from the ranked rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ranked rows omit candidate ownership
- confidence: sure

## A queued frame read can run after FPS polling stops
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: Let a slow get-frame request stay pending across a poll tick, which queues a follow-up. Turn off FPS and wait for the view to confirm it, or leave the tab. When the pending request settles, the coalescer still issues another get-frame request. Poll cleanup cancels the frame loop, and the queued callback has no check for whether reading is still active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued request survives polling cleanup
- confidence: sure

## A queued read from the old connection can overwrite the current frame
- where: packages/devtools/src/views/FrameView.tsx:45 (FrameView)
- scenario: Replace the panel transport with a connection serving the same root ID while an old frame request has a follow-up queued. When the old coalescer starts that follow-up after the new connection has resumed FPS polling, it reads the current span ID through the shared ref but calls the old client. Its eventual error or frame can replace the new connection's frame because the span check accepts it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame result tagged with a shared span but no request owner
- confidence: likely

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
