## A Page Setup action can open for a deleted page
- where: packages/editor/src/pageCommands.ts:117 (usePageSetupCommand)
- scenario: Open a tab context menu, then remove that page before choosing Page Setup, for example through another command or undo. The menu holds the former id and Page Setup still reports enabled and calls the host with it. The target should be checked against the current pages before enabling and opening, as Delete Page checks its target.
- evidence: read
- severity: medium
- size: function
- cause: target id is checked only for null
- confidence: sure

## Re-enabling the shortcut sheet can reopen a previously dismissed surface
- where: packages/editor/src/shortcutSheet.tsx:84 (ShortcutSheetHost)
- scenario: Open the shortcut sheet, set the shell's shortcuts option to null, then provide options again. The sheet disappears while disabled but the host retains `sheetOpen`, so it opens again immediately without another invocation.
- evidence: read
- severity: low
- size: function
- cause: open state outlives the enabled sheet
- confidence: sure

## A partial fallback migration can permanently lose undo history and document settings
- where: packages/editor/src/openSessionRecords.ts:74 (moveFromFallback)
- scenario: WeaselDraw starts with a newer localStorage session. IndexedDB accepts the scene but rejects its history or document-settings write. `writeSession` rolls back the dependents and returns true, so the app opens IndexedDB with missing records. On the next open the scene stamps tie, and the still-intact fallback is deleted. The migration should retain the complete source and recover its dependents across a partial write.
- evidence: read
- severity: high
- fix: packages/editor/src/sessionStore.ts
- size: design
- cause: document save success treated as whole-session migration success
- confidence: sure

## Migration cleanup can delete a newer fallback save
- where: packages/editor/src/openSessionRecords.ts:93 (clearFallback)
- scenario: One WeaselDraw tab reads a localStorage session to move to IndexedDB. While the IndexedDB write is pending, another tab still using localStorage autosaves a newer scene. Cleanup deletes the keys it read without checking their current contents. The newer save should survive the older copy's migration.
- evidence: read
- severity: high
- size: design
- cause: unconditional deletion after asynchronous migration
- confidence: sure

## A failed fallback read can discard records from an intact session
- where: packages/editor/src/openSessionRecords.ts:57 (moveFromFallback)
- scenario: An asynchronous fallback adapter temporarily rejects the scene read but returns the undo stack and document settings. The scene is treated as absent and the successfully read dependents are deleted. A failed scene read should leave the fallback entries in place.
- evidence: read
- severity: medium
- size: function
- cause: failed reads collapsed into missing records
- confidence: sure

## The dependent preflight can accept a deletion that reached memory only
- where: packages/editor/src/sessionStore.ts:238 (writeNow)
- scenario: A host supplies separately owned record caches to `writeSlots` and closes the history cache while leaving the scene cache open. Deleting an existing history record on the closed cache changes memory and queues nothing, so the pending check skips validation and the new scene lands beside the old stored history. The scene write should wait for confirmation that every required deletion can land.
- evidence: read
- severity: medium
- size: function
- cause: no pending write treated as proof of durable deletion
- confidence: sure

## An empty omission report warns that zero shapes were left out
- where: packages/editor/src/pasteOmissions.ts:21 (reportPasteOmissions)
- scenario: A consumer forwards the omission array from a successful paste, including an empty array, to the exported reporting helper. It shows a warning saying “0 shapes were not pasted” with a blank explanation. A fully successful paste should produce no omission warning.
- evidence: read
- severity: low
- size: line
- cause: empty input reaches warning toast
- confidence: sure

## Files read

packages/editor/src/EditorShell.tsx
packages/editor/src/PageStrip.stories.tsx
packages/editor/src/PageStrip.tsx
packages/editor/src/TextEditDepPublisher.tsx
packages/editor/src/contextMenus.ts
packages/editor/src/downloadExport.ts
packages/editor/src/editorCommands.ts
packages/editor/src/editorPrefs.tsx
packages/editor/src/fileCommands.ts
packages/editor/src/fileWarnings.ts
packages/editor/src/index.ts
packages/editor/src/menuBar.ts
packages/editor/src/openSessionRecords.ts
packages/editor/src/pageCommands.ts
packages/editor/src/paper.ts
packages/editor/src/paperLayer.ts
packages/editor/src/pasteOmissions.ts
packages/editor/src/pbt.fixture.ts
packages/editor/src/sessionSaveNotice.ts
packages/editor/src/sessionStore.ts
packages/editor/src/shortcutSheet.tsx

<!-- done: 7 findings, files read: 21 -->
