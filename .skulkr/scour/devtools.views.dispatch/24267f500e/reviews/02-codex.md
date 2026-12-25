## Decision path omits later actions from a broadcast
- where: packages/devtools/src/views/DecisionPath.tsx:14 (DecisionPath)
- scenario: Two different hover bindings both fire on a broadcast input. The decision path shows only the first owner and action, followed by “handled”, even though the dispatch ran both actions. The summary should show both or indicate that it is showing only the first.
- evidence: read
- severity: low
- size: function
- cause: first-winner lookup used for broadcast records
- confidence: sure

## Coordinate cells lose the padding that aligns their two values
- where: packages/devtools/src/views/CoordTable.tsx:48 (show)
- scenario: Record pointer positions with X values of 9 and 100. The cells right-align the combined text and HTML collapses the ASCII padding, so the X values end at different positions and the Y values can start at different positions as their widths vary. The two coordinates should align independently across rows.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/TraceTable.module.css
- size: line
- cause: alignment relies on collapsible spaces
- confidence: sure

## Ranked rows flatten separate keymap and fallback rankings into one
- where: packages/devtools/src/views/FallthroughDiagram.tsx:168 (RankedStage)
- scenario: Press 3 in the cascading keymap from dispatcher.keymapTrace.test.ts. The keymap action declines and the ambient action fires in a fresh pass. The diagram gives the latter rank 2 in one “highest first” list while labeling its placement “first”. It should mark the start of the fallback ranking and number its first candidate accordingly.
- evidence: read
- severity: low
- size: function
- cause: global row index across per-pass rankings
- confidence: sure

## Ranked rows cannot identify which contributor's binding won
- where: packages/devtools/src/views/FallthroughDiagram.tsx:189 (RankedStage)
- scenario: Two ambient contributions bind the same action to the same gesture. Both appear with their owners in Matched, but their Ranked rows omit owner. If one fires and the other is skipped as a duplicate, the winner highlight does not identify the winning contributor, and matcher order need not match rank order when the bindings differ in view scope.
- evidence: read
- severity: medium
- size: function
- cause: owner omitted from the table that reports the verdict
- confidence: sure

## A queued frame read can start after leaving the Frame tab
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: A get-frame request takes longer than the 500 ms poll interval, so the next tick queues a read. Switch tabs before the request completes. Its completion starts a new request from the retired view. The same happens when the FPS overlay turns off with a read queued. The queued request should be dropped when polling stops.
- evidence: read
- severity: low
- size: function
- cause: coalesced callback lacks a lifecycle guard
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

<!-- done: 5 findings, files read: 13 -->
