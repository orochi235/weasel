## Changing one overlay can undo a newer edit to another
- where: packages/devtools/src/views/StateView.tsx:65 (StateView)
- scenario: Enable fps in State, then disable it for the same root from a second inspector's Frame tab. Before the first State tab polls again, toggle bounds there. Its request resends fps=true because fps was steered earlier and its snapshot still shows it on. Toggling bounds should preserve the newer fps setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sweep tracking persists across unrelated edits
- confidence: sure

## The scene reports itself empty while its first read is pending
- where: packages/devtools/src/views/SceneView.tsx:70 (SceneView)
- scenario: Open Scene on a populated canvas over the extension connection. The first render has no levels and no error, so the tree displays “The scene is empty” until the page replies. A pending initial read should display loading feedback.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/useSceneTree.ts
- size: line
- cause: unloaded top level treated as an empty result
- confidence: sure

## Scene expansion bookkeeping retains every branch ID ever opened
- where: packages/devtools/src/views/useSceneTree.ts:31 (useSceneTree)
- scenario: In a long editing session with Scene open, repeatedly create a group, open its branch, and delete it. The failed refresh removes the node from levels and expanded state, but each deleted ID remains in the request sequence map until the view unmounts. Bookkeeping should release IDs after their reads can no longer update the tree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: request generation entries are never retired
- confidence: sure

## A scene highlight can outlive the row that caused it
- where: packages/devtools/src/views/SceneView.tsx:56 (SceneView)
- scenario: Hover a child row, then fold its parent with the keyboard while the pointer stays inside the tree pane. The hovered row disappears without the pane receiving pointerleave. Until another pointer event updates it, the canvas can still highlight the child even though its tree row is gone. Folding away the hovered row should clear or recompute the highlight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover state follows pointer events but ignores row removal
- confidence: likely

## Populated top-level Map, Set, and array probes lose their type and size
- where: packages/devtools/src/views/ValueView.tsx:118 (ValueView)
- scenario: Register a probe returning a nonempty Set of selected IDs. State renders only numbered children, so a Set, array, or object with numeric keys and the same entries look identical. An empty Set shows Set(0), and the same populated Set nested in an object shows Set(n). A top-level populated container should retain its type and size too.
- evidence: read
- severity: low
- fix:
- size: function
- cause: populated roots bypass container summaries
- confidence: sure

## Switching tools leaves the Registry's reset-action status stale
- where: packages/devtools/src/views/RegistryView.tsx:44 (RegistryView)
- scenario: Open Registry with the default tool active, then switch to another tool on the canvas without changing the scene or selection. The built-in tool.resetToDefault action now has a target and is enabled, but the Registry still shows it disabled. Canvas inspection announces active-tool changes under tool, which this query ignores.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active-tool notices missing from query dependencies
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
packages/devtools/src/views/sequenced.ts
packages/devtools/src/views/useSceneTree.ts
<!-- done: 6 findings, files read: 17 -->
