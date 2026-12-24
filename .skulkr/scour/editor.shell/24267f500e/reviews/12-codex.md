## A failed dependent migration is discarded on the next launch
- where: packages/editor/src/openSessionRecords.ts:74 (moveFromFallback)
- scenario: Draw migrates a newer fallback scene and its undo history. IndexedDB saves the scene but rejects the undo write. writeSession removes the destination dependents and reports success for the scene. The fallback stays because the undo record is absent. On the next open the scene stamps tie, so migration deletes the fallback undo history without retrying its write.
- evidence: read
- severity: medium
- fix: packages/editor/src/openSessionRecords.ts, packages/editor/src/sessionStore.ts
- size: design
- cause: scene-only success and timestamp comparison lose partial migration state
- confidence: sure

## A failed fallback scene read can delete its readable undo history
- where: packages/editor/src/openSessionRecords.ts:57 (moveFromFallback)
- scenario: An asynchronous fallback adapter temporarily rejects get for the scene key but returns its undo history. readFallback omits the scene and moveFromFallback deletes the readable history as an orphan. The next successful scene read has no matching history to migrate.
- evidence: read
- severity: medium
- fix: packages/editor/src/openSessionRecords.ts
- size: function
- cause: read failure treated as proven absence
- confidence: sure

## Migration can delete a newer fallback save made during the copy
- where: packages/editor/src/openSessionRecords.ts:93 (clearFallback)
- scenario: Draw reads fallback scene A and waits for its IndexedDB write. A second tab still using localStorage saves scene B under the same key before that write completes. Cleanup deletes the key regardless of its current value, so B disappears and the destination holds A.
- evidence: read
- severity: high
- fix: packages/editor/src/openSessionRecords.ts
- size: design
- cause: unconditional cleanup of a previously read key
- confidence: sure

## A stale page-tab menu can invoke Page Setup for a deleted page
- where: packages/editor/src/pageCommands.ts:116 (usePageSetupCommand)
- scenario: Open a tab's menu and remove that page through another route before invoking the menu item. The menu still carries the removed id, and both enabled and run accept any string. The app's setup callback receives a page that no longer exists. Delete Page checks the current document for the same stale target.
- evidence: read
- severity: low
- fix: packages/editor/src/pageCommands.ts
- size: function
- cause: setup target validated only for null
- confidence: likely

## Updating an older canvas's tool registry makes its tools replace the newer canvas's
- where: packages/editor/src/shortcutSheet.tsx:48 (usePublishEditorTools)
- scenario: Mount two publishing canvases in the same shell, then redefine a tool on the older canvas. useTools replaces that registry, and the publication effect withdraws and appends the older canvas. The sheet now lists the older canvas even though the newer caller is still mounted.
- evidence: read
- severity: medium
- fix: packages/editor/src/shortcutSheet.tsx
- size: function
- cause: registry updates recreate publications and change their order
- confidence: sure

## Re-enabling shortcuts can reopen a previously dismissed sheet without a command
- where: packages/editor/src/shortcutSheet.tsx:84 (ShortcutSheetHost)
- scenario: Open the sheet, set the shell's shortcuts prop to null so it disappears, then restore the options. The host kept sheetOpen true while the dialog was unmounted, so the dialog opens immediately when the command returns.
- evidence: read
- severity: low
- fix: packages/editor/src/shortcutSheet.tsx
- size: function
- cause: open state outlives the enabled dialog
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

<!-- done: 6 findings, files read: 21 -->
