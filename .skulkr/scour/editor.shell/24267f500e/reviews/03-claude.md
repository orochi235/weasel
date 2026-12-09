## writeSlots writes the document even when removing its old dependents failed, leaving a stale undo stack beside a new document
- where: packages/editor/src/sessionStore.ts:181 (writeSlots)
- scenario: a save with dependents (undo stacks) where the delete of a dependent does not land (its cache's flush fails: storage throws, IndexedDB transaction aborts). `if (depSlots.some(pending)) await flushAll(depSlots)` discards its result, so the document is written regardless. If the later dependent write fails too, the rollback `replace(slot, value, ABSENT)` only re-queues a delete that again does not land, and storage holds the old undo stack beside the new document. That is the state the doc comment promises never to leave ("never holds a dependent beside a document it was not saved with"), and on reload the old stack replays against the wrong document. The save should stop, with false, when the dependents could not be removed, before it writes the document.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: line
- cause: flush result ignored
- confidence: likely

## A failed writeSession rollback can overwrite a newer save made through another localStorage cache
- where: packages/editor/src/sessionStore.ts:149 (replace), packages/editor/src/sessionStore.ts:186 (writeSlots failure path)
- scenario: `writeSession` without `records` opens a fresh `localStorage` cache for each key on every call (`sessionSlots`). Two overlapping calls, A then B, write the same key. A's document flush fails, and its rollback `replace(slot, next, was)` checks `stateOf` against A's own in-memory cache, which still shows A's `next`, so it writes A's `was`. If B's write landed in between, B's newer document (or B's dependents, through the dependent rollback) is overwritten with the state from before A. `replace` promises that "a later save's value is never written over with an older one", but that guard only covers writes made through the same cache object.
- evidence: read
- severity: low
- fix: packages/editor/src/sessionStore.ts
- size: function
- cause: staleness guard is per-cache, caches are per-call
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
