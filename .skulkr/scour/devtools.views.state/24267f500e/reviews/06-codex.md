## Collapsed ancestors leave descendant groups polling
- where: packages/devtools/src/views/useSceneTree.ts:81 (useSceneTree)
- scenario: Expand a group and several nested groups, then collapse just the outer group. The tree toggle removes only that group's ID. Every subsequent scene change still fetches each hidden descendant level and retains its rows. Reload only levels reachable through open ancestors, while preserving fold preferences if needed.
- evidence: read
- severity: medium
- size: function
- cause: expansion membership is treated as visibility
- confidence: sure

## Rapid overlay clicks undo earlier independent clicks
- where: packages/devtools/src/views/StateView.tsx:75 (StateView)
- scenario: With Bounds and IDs off, click Bounds and then IDs before the next state reply. CheckboxGroup computes the second selection from the committed snapshot and returns only IDs. StateView includes pending Bounds in the second patch and sends it as false. Both switches should end up on.
- evidence: read
- severity: medium
- size: function
- cause: pending changes are written back from a stale controlled value
- confidence: sure

## Undo and Redo availability stays stale after a history-only change
- where: packages/devtools/src/views/RegistryView.tsx:43 (RegistryView)
- scenario: With Registry showing Undo as enabled, clear a connected canvas's history without changing the scene, tool, or selection. Undo's predicate reads canUndo and now returns disabled, but the root's history notice does not trigger a registry read. The entry should update when history changes.
- evidence: read
- severity: medium
- size: line
- cause: query omits the history area
- confidence: sure

## Pointer over space inside an open branch highlights its parent
- where: packages/devtools/src/views/SceneView.tsx:66 (SceneView)
- scenario: Move from a child row onto its open group's indentation or guide area beside the children. The nearest treeitem is the outer li wrapping the entire group, so its first node label is used and the canvas highlights the parent even though the pointer is outside the parent's row. Only hovering an actual row should highlight its node.
- evidence: read
- severity: low
- size: function
- cause: hover hit testing uses the subtree wrapper
- confidence: sure

## Mode switches add keyboard stops that do nothing
- where: packages/devtools/src/views/TraceTable.tsx:105 (TraceTable)
- scenario: Tab through a trace containing mode switches. DataGrid adds every row to the tab order because onRowClick is supplied. Enter or Space on a mode row is consumed and the callback immediately returns. Mode rows should be readable as table content without being presented as activation targets.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: design
- cause: row activation applies to the entire table
- confidence: sure

## Whitespace in object keys is lost in the value inspector
- where: packages/devtools/src/views/ValueView.tsx:88 (Entry)
- scenario: A registered probe returns a dictionary with distinct keys `New York` and `New  York`. Both appear as the same label because raw JSX text is rendered under white-space: nowrap, which collapses repeated spaces. The inspector should show the distinguishing whitespace, including for keys with a leading space.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/ValueView.module.css
- size: line
- cause: object keys are rendered with collapsible whitespace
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
