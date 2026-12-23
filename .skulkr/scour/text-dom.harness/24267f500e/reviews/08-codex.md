## Overlay readiness can return an overlay that has already been removed
- where: packages/text-dom/src/testing/overlayReady.ts:15 (overlayReady)
- scenario: Start waiting for an edit whose faces are loaded, then cancel or replace that edit during the two settling frames. The helper returns the originally captured element after teardown. A browser test awaiting the current overlay should only receive an element still mounted in the host and ready after those frames.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached element survives asynchronous settling without revalidation
- confidence: sure

## Tracking harness reopens the original runs after a committed edit
- where: packages/text-dom/src/testing/textEditHarness.ts:144 (makeTrackingHarness)
- scenario: Open an edit on tracked runs containing `abc`, append `d`, commit, and reopen the node to check tracking after a round trip. The harness records `abcd` in runCommits, but both readers still return the initial data and the overlay reopens on `abc`. This fixture cannot exercise committed tracking across successive edits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: writers do not update the backing data read on reopen
- confidence: sure

## The draft callback can report formatting that commit will discard
- where: packages/text-dom/src/textEditTypes.ts:149 (TextEditOptionsBase.onInput)
- scenario: A plain-text host supplies `setText` and `onInput` to mirror text on a path. Select a word and press the bold shortcut. The draft includes bold runs, so the mirror shows bold, but committing only invokes the plain-text setter and loses the formatting. The documented "what a commit would write now" contract needs to describe the writer-dependent payload or the hook needs to project the draft through the configured writers.
- evidence: read
- severity: low
- fix: packages/text-dom/src/useTextEdit.ts
- size: design
- cause: draft projection ignores the configured writers
- confidence: sure

## Starting a different edit can close a callback-opened edit without committing it
- where: packages/text-dom/src/useTextEdit.ts:60 (startEdit)
- scenario: While editing A, call `startEdit('b')`. A's `onEnd` synchronously calls `startEdit('c')` to continue editing another node. The outer call resumes from `commit()` and calls `setEditingId('b')` over C, so C gets an end notification despite never mounting or going through the commit path. The transition needs to account for an edit opened by its own callbacks before replacing the live session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: startEdit resumes after callbacks without rechecking session ownership
- confidence: sure

## Repeated startEdit silently ignores the requested caret on the active node
- where: packages/text-dom/src/useTextEdit.ts:61 (startEdit)
- scenario: Start editing A with the default whole-text selection, then use a host command that calls `startEdit('a', { caret: 'end' })` to continue writing at the end. The new caret value only goes into a ref. The same-id session setter returns immediately, and the existing selection remains over the whole string, so typing replaces it. The API needs to honor the requested caret or specify that starting an already active edit has no effect.
- evidence: read
- severity: low
- fix: packages/text-dom/src/textEditTypes.ts
- size: function
- cause: caret ref is only consumed when the overlay opens
- confidence: sure

## Switching nodes publishes the previous node's selection and formatting under the new ID
- where: packages/text-dom/src/useTextEdit.ts:143 (useTextEdit)
- scenario: Apply a pending bold style at A's caret, then open B. The first committed render with `editingId === 'b'` still returns A's selection, pending style and range style, and computes B's effective style using those values. A toolbar observing B in a layout effect reads A's formatting. The previous session's selection state needs to be excluded from the return value when the session changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection and style state are reset only during passive effect cleanup
- confidence: sure

## Files read

packages/text-dom/src/styleShortcuts.ts
packages/text-dom/src/testing/baselineDrop.ts
packages/text-dom/src/testing/overlayDirection.ts
packages/text-dom/src/testing/overlayReady.ts
packages/text-dom/src/testing/textEditHarness.ts
packages/text-dom/src/textEditTypes.ts
packages/text-dom/src/useTextEdit.ts
<!-- done: 6 findings, files read: 7 -->
