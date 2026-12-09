# Findings: editor_1

## A republished older caller overrides a newer one on the shortcut sheet
- where: packages/editor/src/shortcutSheet.tsx:22 (usePublishEditorTools), :44 (ShortcutSheetHost publish)
- scenario: two components publish tools (say a main canvas, then a preview canvas mounted later, which is now the one shown). The main canvas's `registry` or `toolSets` identity changes, for example when a tool registers or a caller passes `toolSets` inline. Its effect withdraws the main canvas's entry and appends it again at the end of `held`, so the sheet now lists the older caller's tools. The docs say the newest caller still mounted wins.
- evidence: read
- severity: low
- fix: packages/editor/src/shortcutSheet.tsx
- size: function
- cause: a republish is handled as withdraw plus append, so the caller loses its original place in the order
- confidence: likely

## The document is written even when deleting its dependents failed, leaving stale dependents beside it
- where: packages/editor/src/sessionStore.ts:170 (writeSlots)
- scenario: the dependents' deletes are flushed, but `flushAll(depSlots)`'s result is ignored. If a delete does not land (a per-record failure, or a dependent's own localStorage cache that is not writable while the document's is), the new document is still written. Then the dependents' new writes fail and their rollback deletes fail too. Storage ends up holding the new document next to the old undo stacks. The function promises this never happens: it should return false, or restore, before writing the document.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: line
- cause: unchecked flush result
- confidence: likely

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
