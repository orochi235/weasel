## Page Setup accepts a page that has already been removed
- where: packages/editor/src/pageCommands.ts:113 (usePageSetupCommand)
- scenario: Keep a page ID in a toolbar or menu trigger and invoke Page Setup with that ID after undo removes the page. The command reports itself enabled and calls the setup callback with the missing ID. For the same stale target, Delete Page correctly reports that the command is unavailable.
- evidence: read
- severity: low
- size: function
- cause: target availability checks only for null
- confidence: sure

## Re-enabling shortcuts can reopen the sheet without a command
- where: packages/editor/src/shortcutSheet.tsx:79 (ShortcutSheetHost)
- scenario: Open the shortcut sheet, set the shell's shortcuts prop to null, then restore the options. The sheet reappears because the host retained its open state while the dialog was unmounted. It should stay closed until opened again.
- evidence: read
- severity: low
- size: function
- cause: open state outlives the enabled feature
- confidence: sure

## Updating an older publisher's tool registry takes over the shortcut sheet
- where: packages/editor/src/shortcutSheet.tsx:35 (usePublishEditorTools)
- scenario: Mount two publishers, then change the tools available in the first canvas while both publishers stay mounted. Its new registry causes withdrawal and republication, so it takes over the sheet from the more recently mounted publisher. Registry updates should preserve the mounted publisher's place just as tool-set updates do.
- evidence: read
- severity: medium
- size: function
- cause: registry changes recreate the publication
- confidence: sure

## A failed fallback scene read can delete its readable dependents
- where: packages/editor/src/openSessionRecords.ts:58 (moveFromFallback)
- scenario: The fallback adapter rejects the scene read temporarily but successfully reads the undo stack and document metadata. The rejected read is treated as absence, and orphan cleanup deletes the readable records even though they belong to the scene still in fallback. Cleanup should require a successful read confirming that the scene is absent.
- evidence: read
- severity: medium
- size: function
- cause: read failure conflated with absent data
- confidence: sure

## Retrying migration discards dependents that failed to transfer
- where: packages/editor/src/openSessionRecords.ts:62 (moveFromFallback)
- scenario: A newer fallback scene transfers successfully, but a destination write for its document metadata or undo history fails. The first open keeps the source records because a dependent is missing in the destination. On the next open, the matching scene stamp takes the losing-fallback branch, which deletes the source dependents without retrying them, even if the destination now accepts writes.
- evidence: read
- severity: medium
- size: design
- cause: equal scene stamps treated as proof of complete migration
- confidence: sure

## Opening a session on its own fallback namespace deletes the stored session
- where: packages/editor/src/openSessionRecords.ts:67 (moveFromFallback)
- scenario: Configure localStorage as the destination with the empty prefix and leave fallback at its localStorage default. The same scene is read through both paths. It ties with itself and passes the same-scene check, then fallback cleanup deletes the document and its dependents from the destination too.
- evidence: read
- severity: medium
- size: function
- cause: source and destination namespaces can alias
- confidence: sure

## Migration cleanup can delete a more recent fallback save
- where: packages/editor/src/openSessionRecords.ts:90 (clearFallback)
- scenario: One tab starts moving a fallback session to IndexedDB. While it awaits destination writes, another tab still using fallback saves a newer version under the same keys. Cleanup deletes by key from the old read, so the newer fallback save is lost. Cleanup should preserve values written after the migration read.
- evidence: read
- severity: medium
- size: design
- cause: unconditional deletion of previously read keys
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
