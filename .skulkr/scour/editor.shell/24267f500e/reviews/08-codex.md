## Strict Mode can leave a discarded preferences store subscribed for the life of the page
- where: packages/editor/src/editorPrefs.tsx:30 (useOpenedPrefs)
- scenario: Mount EditorShell with the documented schema/storage options under React Strict Mode → the lazy state initializer opens two stores, and React discards one. Its storage subscription and page-leave handlers remain live because nothing closes that store. Only the retained store should remain subscribed.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: side-effectful store open in a replayable render initializer
- confidence: sure

## A menu title with a numeric key can move ahead of earlier titles
- where: packages/editor/src/menuBar.ts:50 (editorMenuBar)
- scenario: Pass custom menu titles in the order `file`, `2026`, with a contribution for both → MenuBar enumerates the schema's child keys and renders `2026` before File. It should preserve the caller's titles order.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MenuBar/menuBarTitles.ts
- size: design
- cause: integer property keys enumerate before other object keys
- confidence: sure

## A session save can delete an unreadable dependent before its backup lands
- where: packages/editor/src/sessionStore.ts:179 (writeSlots)
- scenario: Read a corrupt undo record with readStored while storage refuses the `undo:unreadable` backup, then save the scene with undo as a dependent → only the scene's unreadable hold is checked, so the original undo record can be deleted and replaced while its backup is still failing. The undo record should receive the same protection when written as a dependent that it receives when written as a primary.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unreadable protection checks only the primary slot
- confidence: sure

## Concurrent localStorage saves can pair a newer document with an older undo stack
- where: packages/editor/src/sessionStore.ts:195 (writeSlots)
- scenario: With no stored undo stack, start `writeSession(['doc', docA], [['undo', undoA]])` and immediately start `writeSession(['doc', docB], [['undo', undefined]])`, then await both → both localStorage document writes run before either dependent phase, so the document is B. A writes its undo stack, while B's separate undo cache saw no such record and treats deletion as a no-op. Same-tab writes do not refresh the other cache. Both calls resolve true and undo A remains beside document B.
- evidence: read
- severity: high
- fix: 
- size: design
- cause: overlapping saves use independent cache snapshots across save phases
- confidence: sure

## Unreadable localStorage values accumulate in memory after backup
- where: packages/editor/src/sessionStore.ts:109 (keepUnreadable)
- scenario: Read several damaged drafts at distinct localStorage keys, letting each backup land, and leave the drafts without saving them → the original payloads stay strongly referenced by the module's localHeld map after the temporary caches close. Even rereading once the backups exist leaves the holds in place. Completed backups should release the corresponding in-memory holds.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: only a subsequent save releases a held payload
- confidence: sure

## IndexedDB recovery can accept a backup containing different data
- where: packages/editor/src/sessionStore.ts:99 (keptAside)
- scenario: An IndexedDB record contains an unsupported legacy value such as `{ metadata: new Map([['font', 'A']]) }`, and its existing unreadable backup contains a different map → readStored's decoder throws, yet the JSON comparison serializes both maps as empty objects. A later save can replace the original even though the backup lacks its data. The recovery check should use the equality semantics of the underlying store.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: JSON equality used to verify a structured-clone backup
- confidence: sure

## Updating an older canvas's tool groups makes it take over the shortcut sheet
- where: packages/editor/src/shortcutSheet.tsx:23 (usePublishEditorTools)
- scenario: Mount canvas A, then mount canvas B so B's tools appear in the shortcut sheet. While B remains mounted, rerender A with a new toolSets array, such as after changing its tool-group labels → A's effect withdraws its old entry and appends a new one after B. The sheet switches to A even though B is still the newest mounted publisher.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: updating a publisher changes its position in the mount-order stack
- confidence: sure

## The preferences command stays active after its configuration is removed
- where: packages/editor/src/editorPrefs.tsx:31 (useOpenedPrefs)
- scenario: Mount EditorShell with inline preferences options, then remove the prefs prop on a rerender → useOpenedPrefs still returns the store created on mount, so Mod+, keeps opening the dialog and useEditorPrefs still exposes the old store. A shell with no prefs should expose no store or command, as it already does when a supplied PrefsStore is removed.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: an omitted prop falls back to the mount-time store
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

<!-- done: 8 findings, files read: 14 -->
