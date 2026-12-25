## Clear can repopulate the table with input recorded before the click
- where: packages/devtools/src/views/DispatchView.tsx:63 (DispatchView)
- scenario: After the table has rows, pause delivery of a poll response and generate more input on the canvas after that response's slice was collected. Click Clear before the next poll. The next read starts with the new clear counter and appends the unread pre-clear input, so old input reappears in the cleared table. The cutoff needs to cover the canvas cursor at Clear.
- evidence: read
- severity: medium
- fix: packages/devtools/src/trace.ts, packages/devtools/src/page/handlers.ts
- size: design
- cause: Clear compares read start times and has no source-side cursor cutoff
- confidence: sure

## Coordinate pairs lose their alignment in the table
- where: packages/devtools/src/views/CoordTable.tsx:48 (show)
- scenario: Two conversion rows such as client points (9, 200) and (120, 200) place their second coordinate at different horizontal positions. The table collapses the ordinary spaces inserted by padStart, defeating the calculated field width.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/TraceTable.module.css
- size: line
- cause: collapsible whitespace carries numeric padding
- confidence: sure

## The decision summary omits actions fired by broadcast hover
- where: packages/devtools/src/views/DecisionPath.tsx:14 (DecisionPath)
- scenario: Two matching hover actions both fire. The dispatcher records both walk steps as fired, and the diagram highlights both rows, while the decision path shows only the first action and owner. The summary should indicate that the input reached multiple actions.
- evidence: read
- severity: medium
- size: function
- cause: first-match lookup assumes at most one firing
- confidence: sure

## Ranked rows lose the owner needed to identify duplicate bindings
- where: packages/devtools/src/views/FallthroughDiagram.tsx:173 (RankedStage)
- scenario: In the BareDragSelect story, the active select tool and the ambient contribution register the same areaSelect route. The ranked table marks one fired and the other duplicate but drops both owners. With several ambient contributions sharing a route and action, even the displayed tiers can be identical, leaving the user unable to correlate the results with the owners shown in Matched. Include the candidate owner with the ranked result.
- evidence: read
- severity: medium
- size: function
- cause: ranked rows omit candidate owner identity
- confidence: sure

## Broadcast hover marks multiple ranked rows as the current row
- where: packages/devtools/src/views/FallthroughDiagram.tsx:186 (RankedStage)
- scenario: A hover fires two actions, so both rows in the same ranked table get aria-current=true. Assistive technology gets multiple current rows in one set. The Walk cells already identify each fired action independently.
- evidence: read
- severity: low
- size: line
- cause: shared firing status is exposed as a singular current item
- confidence: sure

## A queued Frame read survives turning off FPS or leaving the tab
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: A slow get-frame request spans two poll ticks. Turn FPS off or switch tabs before its reply arrives. usePoll cancels future ticks, but coalesced still launches the queued get-frame after the reply. Polling should stop issuing requests when the view is inactive.
- evidence: read
- severity: low
- size: function
- cause: coalesced callback has no lifetime or enabled guard
- confidence: sure

## Frame layer figures render against the start of the column
- where: packages/devtools/src/views/FrameView.tsx:29 (COLUMNS)
- scenario: Paint several layers with different draw-call counts. The grid's cell selector overrides the figure class's text-align, leaving the counts start-aligned. DataGrid's numeric column option applies an alignment rule with sufficient specificity to line up the figures.
- evidence: read
- severity: low
- size: line
- cause: figure class loses to DataGrid's cell selector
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
