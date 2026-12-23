## Folding a scene branch keeps refreshing its hidden descendants
- where: packages/devtools/src/views/useSceneTree.ts:84 (useSceneTree)
- scenario: Open a group and several nested groups, fold the outer group, then drag a node elsewhere in the canvas. Tree folding removes only the outer group's id from the expansion set. Every scene notice still reads each nested group behind the fold and keeps its child list in memory. The visible tree needs only the top level and reachable open branches. Remembering the nested fold preferences does not require keeping their readers active.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/SceneView.tsx
- size: design
- cause: remembered expansion doubles as the active subscription set
- confidence: sure

## A failed child-level refresh folds the branch and stops automatic retries
- where: packages/devtools/src/views/useSceneTree.ts:57 (useSceneTree)
- scenario: Expand a group, then have the transport throw while sending one get-children refresh, as DevtoolsClient allows for a failed send. The group still exists, but the rejection deletes its reader and removes it from expanded. When the transport works on the next scene notice, the root reloads and the branch stays closed. Preserve the user's expansion through a transient read failure and retry it on the next notice.
- evidence: read
- severity: medium
- size: function
- cause: all request failures are interpreted as node removal
- confidence: sure

## Trace row clicks and disclosure clicks apply different expansion rules
- where: packages/devtools/src/views/TraceTable.tsx:104 (TraceTable)
- scenario: Open two dispatch rows using their disclosure buttons. Both rows stay open because DataGrid adds each id to the expansion set. Click the body of either open row and both details close, since the row click clears the entire set. The two controls for the same row should follow the same expansion rule.
- evidence: read
- severity: low
- size: function
- cause: row activation replaces the set while disclosure toggles one member
- confidence: sure

## Toggling a second overlay can undo the first toggle before its snapshot arrives
- where: packages/devtools/src/views/StateView.tsx:75 (StateView)
- scenario: With bounds and fps both off, turn on bounds and then turn on fps before get-state reflects the first write. Each ordinary CheckboxGroup press builds its full selection from the rendered value. The second press supplies only fps, and StateView includes bounds in the write because it is still tracked as pending, sending bounds false. Both independent presses should stick.
- evidence: read
- severity: medium
- size: function
- cause: the checkbox group reads the stale snapshot while the write path treats its full selection as current
- confidence: sure

## The Registry tab can show stale Undo and Redo availability after history-only changes
- where: packages/devtools/src/views/RegistryView.tsx:43 (RegistryView)
- scenario: With an undoable scene edit and Registry open, clear the scene's history through scene.history.clear(), as sceneTrialHistory does. The undo action now reports disabled through canUndo(), and the root's history stream can signal the stack change. The registry query ignores history notices, and the scene content version does not change on this stack-only operation, so the availability shown stays stale until a different watched area changes.
- evidence: read
- severity: medium
- size: line
- cause: history is missing from the registry query's invalidation areas
- confidence: likely

## Mode records consume keyboard tab stops without an action
- where: packages/devtools/src/views/TraceTable.tsx:105 (TraceTable)
- scenario: Record mode changes alongside dispatches, then Tab through the trace. DataGrid makes every row focusable when onRowClick is provided. Mode rows have no disclosure and the callback immediately returns for them, so each creates a keyboard stop whose activation does nothing. Only rows that open a detail need a row activation stop.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: design
- cause: activation is enabled for the whole grid but handled only for dispatch rows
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

<!-- done: 6 findings, files read: 18 -->
