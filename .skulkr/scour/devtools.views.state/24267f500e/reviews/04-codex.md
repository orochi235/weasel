## Folding an ancestor keeps polling its hidden descendants
- where: packages/devtools/src/views/useSceneTree.ts:81 (useSceneTree)
- scenario: Open nested groups A and B, then fold A. Tree removes only A from the expansion set. Every subsequent scene notice still requests B's children and keeps their level cached although B cannot be seen. Doing this across multiple subtrees leaves background reads for all their previously opened descendants. Preserve their fold preferences while limiting background reads to reachable open branches.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/useSceneTree.ts
- size: function
- cause: expansion preference treated as visibility
- confidence: sure

## A failed branch read discards a newer queued refresh
- where: packages/devtools/src/views/useSceneTree.ts:57 (useSceneTree)
- scenario: With a group open, delete it and undo the deletion while the first refresh is in flight. If the missing-node reply arrives after the undo notice has queued a follow-up, the rejection deletes the reader and removes the expansion. The queued follow-up then fails the reader identity check, so the restored group closes even though a newer refresh could read it.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/coalesced.ts
- size: function
- cause: older failure invalidates newer queued read
- confidence: sure

## Two quick presses on an overlay switch can both turn it on
- where: packages/devtools/src/views/StateView.tsx:72 (StateView)
- scenario: With Bounds off, press its switch twice before a get-state reply reflects the first press. CheckboxGroup computes both toggles from the same controlled off value. The pending map records the two writes but never supplies their values to the switch, so both requests set Bounds to true and the second press fails to undo the first.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/StateView.tsx
- size: function
- cause: controlled switch value excludes pending writes
- confidence: sure

## Mode rows consume keyboard activation without an action
- where: packages/devtools/src/views/TraceTable.tsx:105 (TraceTable)
- scenario: With mode transitions in the trace, tab through the rows. DataGrid gives every row a tab stop and intercepts Enter and Space whenever onRowClick is present. The mode branch immediately returns, so keyboard users must traverse dead stops among the dispatch rows, and Space on those stops cannot scroll.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: design
- cause: grid-wide activation for rows with mixed capabilities
- confidence: sure

## View-dependent action state goes stale in the registry
- where: packages/devtools/src/views/RegistryView.tsx:43 (RegistryView)
- scenario: Register an action with a view dep whose enabled predicate permits it only at or above a particular zoom. The action API supplies this dep to predicates, as exercised by the view-reading predicate in packages/editing/src/integration/interactions/actions/planeInput.test.ts. Zoom the canvas past the cutoff with Registry open. Canvas notices the change as view, which the registry query ignores, so the action retains its old status until a different subscribed area changes.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/RegistryView.tsx
- size: line
- cause: missing view invalidation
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
<!-- done: 5 findings, files read: 18 -->
