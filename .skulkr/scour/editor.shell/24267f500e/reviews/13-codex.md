## An older canvas can take over the shortcut sheet when its tool registry changes
- where: packages/editor/src/shortcutSheet.tsx:34 (usePublishEditorTools)
- scenario: Mount two canvases that publish tools under one shell, then replace the tools on the first canvas. The registry dependency withdraws and republishes the first canvas at the end of the list, so its tools replace the second canvas's even though the second is still the newest mounted caller.
- evidence: read
- severity: low
- size: function
- cause: registry update renews publication order
- confidence: sure

## An explicitly narrowed paper key guard still checks all built-in papers
- where: packages/editor/src/paper.ts:52 (isPaperKey)
- scenario: A Letter-only editor calls isPaperKey<'letter'>(value) on a saved paper name. It returns true for 'a4' and narrows the value to 'letter', even though the caller's Letter-only lookup cannot resolve it. A narrowed key type needs its matching paper list.
- evidence: read
- severity: low
- size: design
- cause: generic subset with full-list default
- confidence: sure

## A failed fallback scene read can permanently delete the fallback undo stack
- where: packages/editor/src/openSessionRecords.ts:57 (moveFromFallback)
- scenario: An asynchronous fallback adapter rejects its scene read temporarily but can still read the history key. readFallback treats the failed scene read as absence and the no-primary branch deletes history. When the scene becomes readable on the next visit, its undo stack is gone. A failed read should leave the migration inputs intact.
- evidence: read
- severity: medium
- size: function
- cause: read failure treated as missing record
- confidence: sure

## Migration can delete the session when both adapters address the same records
- where: packages/editor/src/openSessionRecords.ts:67 (moveFromFallback)
- scenario: An editor explicitly uses localStorageAdapter as its primary storage with the default empty prefix and leaves fallback at its default. On reopening an existing session, both reads see the same scene and stamp, so the tie goes to the destination, then clearFallback deletes the very scene and history it just chose to keep. Reopening in place should preserve those entries.
- evidence: read
- severity: medium
- size: function
- cause: assumed separation of backing stores
- confidence: sure

## Fallback cleanup can delete a newer save from another tab
- where: packages/editor/src/openSessionRecords.ts:90 (clearFallback)
- scenario: WeaselDraw migrates its localStorage session through asynchronous IndexedDB writes while another open tab is still saving to localStorage. If that tab saves a newer scene before migration finishes, cleanup deletes its new scene and dependents by key using the previous read's decision. Cleanup should leave entries that changed during migration.
- evidence: read
- severity: high
- size: design
- cause: unconditional deletion after asynchronous migration
- confidence: sure

## Page Setup enables commands for pages that no longer exist
- where: packages/editor/src/pageCommands.ts:113 (usePageSetupCommand)
- scenario: An app binds Page Setup to a particular page via the documented page param. After that page is deleted, enabled still returns true and invoking the command calls open with the deleted ID. Chart's setup dialog cannot display that page and closes immediately. The command should be unavailable for a missing page.
- evidence: read
- severity: low
- size: function
- cause: target ID accepted without checking membership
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
