## writeSlots writes the document even when removing its old dependents failed, so a new document can sit beside an old undo stack
- where: packages/editor/src/sessionStore.ts:179 (writeSlots)
- scenario: a save with dependents (scene + undo stack) on storage whose delete of the old stack fails (IndexedDB transaction aborts, or a localStorage backend that throws): `await flushAll(depSlots)`'s answer is ignored and the scene is written anyway. If the page goes away after the scene lands and before the new stack does, or the new stack's write and its follow-up delete both fail, storage holds the new scene with the old stack, which the next load replays against the wrong document — the exact state the function's docs promise never happens. It should return false (after putting nothing over the document) when the dependents' removal did not land.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: line
- cause: unchecked flush result
- confidence: likely

## An unreadable entry kept aside overwrites an earlier unreadable copy still under `<key>:unreadable`
- where: packages/editor/src/sessionStore.ts:111 (keepUnreadable); also :132 (secureUnreadable)
- scenario: release 1 cannot read the stored document, so it is copied to `doc:unreadable` and saving resumes. Later a second incompatible release (or a downgrade) cannot read the newer document: `keepUnreadable` and `secureUnreadable` call `aside.records.set(aside.name, value)` over the first copy, so the first recovered document is lost without a word, although the contract is that a failed read never costs a stored document. Expected: keep the earlier copy (another name, or refuse) when the aside already holds a different value.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: function
- cause: single aside slot overwritten
- confidence: sure

## useOpenedPrefs opens a store that is never closed, and opens two under StrictMode
- where: packages/editor/src/editorPrefs.tsx:30 (useOpenedPrefs)
- scenario: `<EditorShell prefs={{ schema, storage, prefix }}>` under React StrictMode in development, or a shell that remounts (route change): the `useState` initializer runs `openPrefsSync` again for each mount (twice per mount in StrictMode), and no store it opened is ever closed, so each keeps its storage subscription and `onLeave` flush hook for the page's life, and two live stores over the same records can write over each other. Expected: open in a ref/effect with a close on unmount, or memoize per options.
- evidence: read
- severity: low
- size: function
- cause: store opened in render, no teardown
- confidence: likely

## A publisher passing a fresh `toolSets` array each render takes over the shortcut sheet from a newer publisher
- where: packages/editor/src/shortcutSheet.tsx:25 (usePublishEditorTools)
- scenario: two canvases publish tools; the older one calls `usePublishEditorTools(tools, [A, B])` with an inline array. Each of its renders reruns the effect: withdraw, then republish at the end of `held`, so the sheet now shows the older canvas's tools, contrary to "the newest caller still mounted wins". Expected: republish in place (replace the entry) rather than append, or key the effect on content.
- evidence: read
- severity: low
- size: function
- cause: republish appends instead of replacing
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

<!-- done: 4 findings, files read: 14 -->
