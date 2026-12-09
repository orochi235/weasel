## writeSlots writes the new document even when removing the old dependents failed, leaving stale undo stacks beside it
- where: packages/editor/src/sessionStore.ts:163 (writeSlots)
- scenario: `writeSession(['doc', v2], [['doc.undo', stacks2]])` where the stored `doc.undo` (saved with v1) is in a cache whose flush of the delete fails (a separate per-key `localStorage` cache when no `records` is given, or an IndexedDB transaction error). `await flushAll(depSlots)` returns false and the result is ignored, so v2 is written and lands; the dependents' write that follows then fails too, and the fallback `replace(slot, value, ABSENT)` only clears what this call set. Storage ends up holding document v2 beside v1's undo stack, which replays against the wrong document — exactly what the function's docstring promises never happens. It should stop (return false, restore) when the deletes did not land.
- evidence: read
- severity: medium
- size: line
- cause: unchecked flushAll result
- confidence: likely

## A publisher re-publishing (new toolSets or registry) jumps ahead of a newer mounted publisher
- where: packages/editor/src/shortcutSheet.tsx:24 (usePublishEditorTools), :48 (ShortcutSheetHost publish)
- scenario: canvas A publishes, then canvas B mounts and publishes, so the sheet shows B. A's parent rerenders passing an inline `toolSets` array (or A's ToolsApi registry changes): A's effect withdraws and publishes again, appending at the end of `held`, so the sheet now shows A's tools though B is still mounted and newer. The docstring says the newest caller still mounted wins; the order is by latest publication, not by mount.
- evidence: read
- severity: low
- size: function
- cause: republish appends instead of replacing in place
- confidence: sure

## Files read
packages/editor/src/EditorShell.tsx
packages/editor/src/TextEditDepPublisher.tsx
packages/editor/src/contextMenus.ts
packages/editor/src/editorCommands.ts
packages/editor/src/editorPrefs.tsx
packages/editor/src/fileCommands.ts
packages/editor/src/fileWarnings.ts
packages/editor/src/index.ts
packages/editor/src/menuBar.ts
packages/editor/src/paperLayer.ts
packages/editor/src/pbt.fixture.ts
packages/editor/src/sessionSaveNotice.ts
packages/editor/src/sessionStore.ts
packages/editor/src/shortcutSheet.tsx

<!-- done: 2 findings, files read: 14 -->
