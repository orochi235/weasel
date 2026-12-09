## writeSlots writes the new document even when deleting its old dependents failed, leaving a stale undo stack beside the new document
- where: packages/editor/src/sessionStore.ts:177 (writeSlots)
- scenario: `writeSession(['doc', v2], [['doc:undo', u2]], idbCache)` while storage rejects the delete of `doc:undo` (an IndexedDB transaction error or a transient adapter failure) but accepts the next write. `flushAll(depSlots)` resolves false and its result is ignored, so the code goes on to `replace(doc, …, v2)` and the doc flush lands. Storage now holds document v2 beside the v1 undo stack. If the page then goes away, or the dependent write fails too and its rollback delete also fails, a reload replays the old undo stack against the new document. That is the exact state the docstring says never happens. Expected: when the dependents' delete has not landed, return false (or restore them) before writing the document.
- evidence: read
- severity: medium
- fix: packages/editor/src/sessionStore.ts
- size: line
- cause: ignored flush result
- confidence: sure

## writeSlots with a document value of `undefined` still writes the dependents, leaving them orphaned
- where: packages/editor/src/sessionStore.ts:190 (writeSlots)
- scenario: `writeSession(['doc', undefined], [['doc:undo', stack]])`, a caller removing a draft through the same save path it uses to write one (useAutosave passes whatever `entries()` returns). The document is deleted, then `for (const [slot, value] of deps) replace(slot, ABSENT, value)` writes the undo stack with no document under it. The next document saved under `doc` without dependents ends up beside a stale stack. Expected: removing the document removes the dependents and never writes them.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: line
- cause: delete path not special-cased for dependents
- confidence: likely

## usePublishEditorTools re-appends a publication on every change to its deps, so an older publisher can take the sheet back from a newer one
- where: packages/editor/src/shortcutSheet.tsx:22 (usePublishEditorTools / ShortcutSheetHost.publish)
- scenario: two canvases in one shell each call `usePublishEditorTools`. The older one re-renders with a new `toolSets` array (an inline literal) or a new `ToolsApi.registry` object. Its effect withdraws and then calls `publish` again, which appends to the end of `held`, so the shortcut sheet now lists the older canvas's tools. The doc promises that "the newest caller still mounted wins". Expected: a republish from an existing caller replaces its entry in place.
- evidence: read
- severity: low
- fix: packages/editor/src/shortcutSheet.tsx
- size: function
- cause: republish treated as a new publication
- confidence: sure

## useOpenedPrefs opens a second store under StrictMode or a remount, and never stops either
- where: packages/editor/src/editorPrefs.tsx:31 (useOpenedPrefs)
- scenario: `<EditorShell prefs={{ schema, storage, prefix }}>` under `<StrictMode>`, or any remount of the shell (a route change). Each `useState` initializer call runs `openPrefsSync`, which opens a records cache with a storage subscription, an `onLeave` flush listener and a version watch. None of them is ever closed, so every mount leaks one more live store over the same prefix. The doc says the store is kept "for the page's life", but a remount opens another one rather than keeping the first.
- evidence: read
- severity: low
- fix: packages/editor/src/editorPrefs.tsx
- size: function
- cause: store opened in a render initializer with no teardown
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

<!-- done: 4 findings, files read: 14 -->
