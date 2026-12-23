## A second overlay toggle can undo the first before its readback arrives
- where: packages/devtools/src/views/StateView.tsx:75 (StateView)
- scenario: With bounds and FPS both off, click bounds and then FPS before the get-state response updates the switches, as can happen with a remote panel. The controlled group still builds the second selection from the old snapshot, so it reports FPS alone. The pending bounds entry makes StateView explicitly send bounds false with that second request. Both switches should end up on.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/StateView.tsx
- size: function
- cause: pending writes track acknowledgement without tracking the intended switch values
- confidence: sure

## History-only changes leave Undo and Redo availability stale
- where: packages/devtools/src/views/RegistryView.tsx:43 (RegistryView)
- scenario: Keep Registry open while a caller records an already-applied operation through `scene.history.recordEntry`, as labkit's `sceneTrialHistory` does for standalone steps. The history cursor changes without a scene-content edit. The built-in Undo action reads `canUndo()`, but Registry ignores the history notice and keeps the old disabled status until an unrelated subscribed change.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/RegistryView.tsx
- size: line
- cause: missing history invalidation for action predicates
- confidence: sure

## A failed branch read silently closes an existing branch
- where: packages/devtools/src/views/useSceneTree.ts:55 (useSceneTree)
- scenario: Open a group, then let its refresh request fail while the group still exists, for example when the transport throws on that send. The client rejects the request and the hook treats it as node deletion, drops the last successful children and clears the user's expansion. A later successful scene refresh only reads the top level and other expanded branches, so this group stays closed with no indication that its read failed.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/useSceneTree.ts, packages/devtools/src/views/SceneView.tsx
- size: design
- cause: branch deletion and request failure share the same state transition
- confidence: sure

## Mode-switch rows create keyboard stops that have no action
- where: packages/devtools/src/views/TraceTable.tsx:105 (TraceTable)
- scenario: Switch modes several times and tab through the Dispatch table. Passing a grid-wide row click handler makes every mode row focusable. DataGrid consumes Enter and Space on those rows before TraceTable immediately returns, so keyboard users must traverse inert rows to reach dispatch details.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/TraceTable.tsx, packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: design
- cause: activation and focus are declared for the grid while activation is implemented only for dispatch rows
- confidence: sure

## Files read

packages/devtools/src/views/RegistryView.module.css
packages/devtools/src/views/RegistryView.tsx
packages/devtools/src/views/SceneView.module.css
packages/devtools/src/views/SceneView.tsx
packages/devtools/src/views/StateView.module.css
packages/devtools/src/views/StateView.tsx
packages/devtools/src/views/TraceTable.module.css
packages/devtools/src/views/TraceTable.tsx
packages/devtools/src/views/ValueView.module.css
packages/devtools/src/views/ValueView.tsx
packages/devtools/src/views/coalesced.ts
packages/devtools/src/views/formatAge.ts
packages/devtools/src/views/keyName.ts
packages/devtools/src/views/modLegends.ts
packages/devtools/src/views/note.module.css
packages/devtools/src/views/retainedExpansion.ts
packages/devtools/src/views/sequenced.ts
packages/devtools/src/views/useSceneTree.ts

<!-- done: 4 findings, files read: 18 -->
