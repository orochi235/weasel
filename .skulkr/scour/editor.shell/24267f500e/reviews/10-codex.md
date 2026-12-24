## Migration can discard fallback history after a dependent write fails
- where: packages/editor/src/openSessionRecords.ts:79 (moveFromFallback)
- scenario: A newer fallback scene and its undo stack migrate to IndexedDB. The scene write lands, but the undo write fails. The first open keeps the fallback entries. The next open sees equal scene timestamps and clears the fallback undo stack even though the destination never received it.
- evidence: read
- severity: medium
- fix: packages/editor/src/sessionStore.ts
- size: design
- cause: scene timestamp doubles as migration completion marker
- confidence: sure

## A temporarily unreadable fallback record can be deleted or omitted during migration
- where: packages/editor/src/openSessionRecords.ts:89 (readFallback)
- scenario: A fallback adapter throws while reading the scene but returns the undo stack. Migration treats the scene as absent and deletes the readable stack. If only the undo read throws, migration can install the scene alone and later delete the original stack as an orphan. A failed read should leave the source session available for retry.
- evidence: read
- severity: medium
- size: function
- cause: read errors treated as missing records
- confidence: sure

## Opening a session already in localStorage can delete it
- where: packages/editor/src/openSessionRecords.ts:67 (moveFromFallback)
- scenario: Open a localStorage-backed session with storage set to localStorageAdapter, omitting prefix and fallback. Both sides read the same keys. The scene ties with itself, then fallback cleanup deletes the live scene and undo records. Reloading loses the session.
- evidence: read
- severity: high
- size: function
- cause: source and destination can address the same records
- confidence: sure

## Fallback cleanup can delete a newer save from another tab
- where: packages/editor/src/openSessionRecords.ts:93 (clearFallback)
- scenario: One tab reads the localStorage fallback scene and waits for its IndexedDB migration. A tab still using fallback saves a newer scene while that write is pending. Cleanup deletes the newer fallback by key, leaving only the older snapshot in IndexedDB.
- evidence: read
- severity: high
- fix: packages/storage/src/webStorage.ts
- size: design
- cause: unconditional deletion after an asynchronous migration
- confidence: sure

## Separate caches can save an undo stack beside the wrong scene
- where: packages/editor/src/sessionStore.ts:191 (savesOf)
- scenario: Two tabs autosave the same document through separately opened IndexedDB caches. Both remove the previous stack. Tab A writes scene A, tab B writes scene B and its stack, then tab A finishes writing stack A. Reload sees scene B beside stack A. Serializing per cache does not uphold the documented pairing across writers.
- evidence: read
- severity: high
- size: design
- cause: serialization keyed by cache identity
- confidence: likely

## Paper helpers can claim the default list contains only a caller's custom keys
- where: packages/editor/src/paper.ts:52 (isPaperKey, paperSetupOf, paperKeyOf, paperOptions)
- scenario: A custom paper menu calls paperOptions<'poster'>() without a list. Its options type guarantees every value is 'poster', but it returns the standard papers, including 'letter'. A handler using the narrowed value to index a poster-only table receives undefined. The other helpers allow the same false narrowing without an explicit list.
- evidence: read
- severity: low
- size: design
- cause: generic default list cast to Paper<never>
- confidence: sure

## Re-enabling shortcuts can reopen a sheet the shell removed
- where: packages/editor/src/shortcutSheet.tsx:79 (ShortcutSheetHost)
- scenario: Open the shortcut sheet, update the shell to shortcuts={null}, then restore shortcut options. The sheet opens immediately on restoration because its open state survives removal.
- evidence: read
- severity: low
- size: function
- cause: open state outlives the conditional sheet
- confidence: sure

## Page Setup accepts an id for a page that no longer exists
- where: packages/editor/src/pageCommands.ts:113 (usePageSetupCommand)
- scenario: A caller opens a page tab menu, then the document removes that page before the user invokes Page Setup. The action still reports itself enabled and passes the removed id to the host's setup callback. Delete Page checks the live page, and Page Setup should also require the page to exist.
- evidence: read
- severity: low
- size: function
- cause: explicit target accepted without checking page membership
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

<!-- done: 8 findings, files read: 21 -->
