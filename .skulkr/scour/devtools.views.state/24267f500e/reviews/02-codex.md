## A later overlay toggle can undo an external change to a previously steered flag
- where: packages/devtools/src/views/StateView.tsx:65 (StateView)
- scenario: Toggle bounds in State, then change bounds from the canvas or a second panel before State's next poll. Toggle an unrelated flag in State. The previous bounds value is resent because bounds stays in steered for the lifetime of the view, overwriting the external update even though this gesture only changed the other flag.
- evidence: read
- severity: medium
- size: function
- cause: sweep tracking persists across independent gestures
- confidence: sure

## A string can be clipped with no way to inspect its retained contents
- where: packages/devtools/src/views/ValueView.module.css:44 (.string)
- scenario: Inspect a node data field containing a 200-character string in the Scene tab's detail pane. The field's flex item can shrink and ellipsize inside a narrow pane. The scalar has no disclosure or full-value affordance, and scrolling the detail pane cannot reveal text clipped inside the span, even though the serializer retained it.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/ValueView.tsx
- size: line
- cause: overflow clipped inside the scalar
- confidence: sure

## Expanding trace rows with disclosure buttons accumulates IDs after records age out
- where: packages/devtools/src/views/TraceTable.tsx:104 (TraceTable)
- scenario: While recording, open rows using their disclosure buttons as the trace moves on. Each click adds to the controlled expanded set. Once a record is evicted from the retained trace, its sequence ID remains in that set indefinitely and is copied on each subsequent disclosure toggle. The rolling trace's record limit should bound the expansion state too.
- evidence: read
- severity: low
- size: function
- cause: only the live ID is pruned from controlled expansion state
- confidence: sure

## Showing an additional trace category can remove rows from a category that is still enabled
- where: packages/devtools/src/views/TraceTable.tsx:70 (TraceTable)
- scenario: Handle a click and then generate 100 unhandled pointer moves. The click is visible with handled enabled. Turn on unhandled as well and the click disappears because the combined display limit favors the newer pointer moves, although keepEach preserves the click and its filter remains enabled.
- evidence: read
- severity: low
- size: function
- cause: shared display cap applied after category filtering
- confidence: sure

## Scene reads can be continuously discarded while the canvas is changing
- where: packages/devtools/src/views/useSceneTree.ts:36 (useSceneTree)
- scenario: Open Scene through a transport whose response latency exceeds the interval between scene changes during a drag. Each scene notice launches a fresh read for the root and every expanded level. Every response can arrive after a newer request was issued and be discarded, leaving old rows or the initial empty tree throughout the drag. Completed reads should continue updating the tree while a newer read is outstanding.
- evidence: read
- severity: medium
- size: function
- cause: response freshness measured against the latest request issued
- confidence: sure

## The scene tree remembers request counters for removed groups indefinitely
- where: packages/devtools/src/views/useSceneTree.ts:35 (useSceneTree)
- scenario: Create a group, expand it in Scene and then delete it. The rejected reload sheds its rows and expansion, but its request counter stays in latest. Repeatedly creating, inspecting and deleting groups with fresh IDs grows this map for as long as the tab stays mounted even if the scene stays small.
- evidence: read
- severity: low
- size: function
- cause: per-parent request bookkeeping has no eviction
- confidence: sure

## Folding a group under a resting pointer can leave its child highlighted
- where: packages/devtools/src/views/SceneView.tsx:66 (SceneView)
- scenario: Hover a child and use the keyboard to collapse its parent while the pointer rests inside the tree pane. The child row can disappear without the pointer leaving the pane or a new pointerover being delivered. The canvas keeps highlighting the now-hidden child row's node until another pointer event or tab teardown.
- evidence: read
- severity: low
- size: function
- cause: highlight invalidation follows pointer events and view teardown only
- confidence: likely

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
packages/devtools/src/views/sequenced.ts
packages/devtools/src/views/useSceneTree.ts

<!-- done: 7 findings, files read: 17 -->
