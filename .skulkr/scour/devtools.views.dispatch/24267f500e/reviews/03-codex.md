## A late frame response from the previous connection can replace the current frame
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: Replace the transport while inspecting the same root ID with an FPS read pending. The panel keys the view by root ID, and the new client's poll can display its frame before the old request settles. The old callback can then overwrite the new frame or error. Even if their FPS spans differ, the stale callback overwrites the sole read slot and hides the valid frame until another poll. Only the current connection's results should update the tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous frame updates lack a client or root generation guard
- confidence: sure

## The Frame tab can send a queued request after polling has stopped
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: Leave the Frame tab after a slow read has spanned a second polling tick. The second tick queues a run in coalesced. Once the outstanding request settles, coalesced sends another get-frame even though the tab unmounted. The same thing happens after FPS is turned off. Poll teardown should suppress the queued request.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued reads outlive the poll that scheduled them
- confidence: sure

## The ranked stage reports a filter rejection when routing skips the walk
- where: packages/devtools/src/views/FallthroughDiagram.tsx:166 (RankedStage)
- scenario: Inspect a prediction for an input consumed by an in-flight gesture. The dispatcher builds an unwalked record that can contain matches with no filter drops and an empty ranked list. The diagram says “nothing survived the filters” even as both filter bands say they dropped nothing. It should describe the skipped walk.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: empty ranked list conflates filter exhaustion and a skipped walk
- confidence: sure

## Clear can permanently discard inputs made after the click
- where: packages/devtools/src/views/DispatchView.tsx:63 (DispatchView)
- scenario: With records visible, click Clear while a get-trace request is still on its way to the page. Use the canvas before the page takes the requested slice. The answer includes the new input, but the view drops the entire slice and followTrace advances its cursor past that input. The cleared table should retain inputs made after the click.
- evidence: read
- severity: low
- fix:
- size: design
- cause: clear uses request start as the boundary for every record in the response
- confidence: likely

## Ranked rows merge separate keymap passes into one ranking
- where: packages/devtools/src/views/FallthroughDiagram.tsx:168 (RankedStage)
- scenario: Reproduce dispatcher.keymapTrace.test.ts by pressing 3 with the Loupe keymap open, its action disabled, and an ambient binding that fires on the same key. Both passes supply a row marked first. The diagram numbers the ambient row second under “highest first” and displays both rows in one ranking. It should show that the ambient binding was ranked in a separate pass reached only after the keymap declined.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ranking pass boundaries are rendered as a global rank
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
