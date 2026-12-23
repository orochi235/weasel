## Registry action state can stay stale after a viewport change
- where: packages/devtools/src/views/RegistryView.tsx:43 (RegistryView)
- scenario: Register an action whose enabled predicate reads the view and enables it above a zoom threshold. Zoom across the threshold with the Registry open. The canvas emits a view notice, which this query ignores, leaving the old enabled state and badge visible until another subscribed change.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/RegistryView.tsx
- size: line
- cause: missing view subscription
- confidence: sure

## Folding a group leaves hidden descendants on the scene refresh list
- where: packages/devtools/src/views/useSceneTree.ts:84 (useSceneTree)
- scenario: Open a group and several nested groups, then close the outer group. Tree's toggle removes only the outer ID from the expanded set. Each subsequent scene edit still fetches every formerly visible nested level and retains its rows while the entire subtree is folded. Folded levels should stop generating reads, even if reopening restores their expansion.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/useSceneTree.ts
- size: function
- cause: refreshing expanded IDs without checking ancestor visibility
- confidence: sure

## Trace row activation and disclosure apply different expansion rules
- where: packages/devtools/src/views/TraceTable.tsx:104 (TraceTable)
- scenario: Open two dispatch rows using their disclosure buttons. Both remain open. Open a third dispatch row by clicking its body and both earlier details disappear. Activating that same third row through its disclosure would keep both earlier details open.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/TraceTable.tsx
- size: line
- cause: separate multi-row and single-row expansion handlers
- confidence: sure

## Two quick presses of the same overlay switch apply only one toggle
- where: packages/devtools/src/views/StateView.tsx:72 (StateView)
- scenario: With bounds off and a slow panel connection, click the bounds switch twice before the first refreshed snapshot arrives. CheckboxGroup computes both presses from the same controlled off value, and StateView sends bounds true both times. The second press should reverse the first. The pending-write map remembers which flags were touched but supplies no pending value to the control.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/StateView.tsx
- size: function
- cause: controls derive their next value from stale server state
- confidence: sure

## Distinct object keys can display as the same property name
- where: packages/devtools/src/views/ValueView.module.css:13 (row)
- scenario: Inspect a probe that returns counts keyed by imported CSV headers, including "Full Name" and "Full  Name". Entry renders each key as raw text, and inherited nowrap collapses the double space. The inspector displays identical labels beside different values even though the source keys differ.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/ValueView.module.css, packages/devtools/src/views/ValueView.tsx
- size: line
- cause: whitespace collapse in unquoted property labels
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
