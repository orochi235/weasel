## Readiness can return an overlay that has already closed
- where: packages/text-dom/src/testing/overlayReady.ts:14 (overlayReady)
- scenario: Call the helper for a loaded edit and switch the editing target or unmount it during either of the two settling frames. The helper resolves with the removed editable element, so the test can inspect or type into stale DOM. It should confirm the returned element still belongs to the host and is loaded after settling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readiness checked before yielding
- confidence: sure

## Shifted minus shortcuts fail on French AZERTY
- where: packages/text-dom/src/styleShortcuts.ts:39 (toggleForKey)
- scenario: On standard French AZERTY, the key that types "-" unshifted produces "6" with Shift. Ctrl+Shift on that key yields key "6" and code "Digit6". The subscript shortcut names the unshifted "-" but the matcher recognizes only literal "-" or the US shifted "_", so the chord does not toggle subscript.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: US-only shifted punctuation mapping
- confidence: likely

## The append helper bypasses the typing behavior it claims to exercise
- where: packages/text-dom/src/testing/textEditHarness.ts:35 (appendChar)
- scenario: In a commit test, arm bold at the end of plain text and use appendChar to simulate a keystroke. It inserts a DOM character directly, so pending bold never applies and onInput never runs. dispatchBeforeInput in the same harness exercises both paths. The helper should model a keystroke or explicitly expose itself as direct DOM seeding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM mutation bypasses input events
- confidence: sure

## Switching targets overwrites an edit opened by the commit callback
- where: packages/text-dom/src/useTextEdit.ts:60 (startEdit)
- scenario: Edit A, change its text, then call startEdit("b"). In A's onChange, call startEdit("c"), as the ownership tests already do with a replacement edit during a standalone commit. The nested call opens C and the commit correctly leaves it open, but the outer startEdit resumes and replaces it with B. C receives onStart and onEnd without ever opening an overlay. A replacement edit explicitly started by the commit callback should survive the original switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: switch resumes without checking session ownership
- confidence: sure

## Starting the active edit silently drops its requested caret
- where: packages/text-dom/src/useTextEdit.ts:59 (startEdit)
- scenario: Start editing A, then call startEdit("a", { caret: "end" }) while the text is selected. The call updates initialCaretRef, but useEditingId skips the same ID and no overlay work runs, so the next keystroke still replaces the selection. Apply the explicit caret request to the active overlay or document that a same-ID call ignores it.
- evidence: read
- severity: low
- fix: packages/text-dom/src/textEditTypes.ts
- size: function
- cause: caret option consumed only on session creation
- confidence: sure

## Files read

packages/text-dom/src/styleShortcuts.ts
packages/text-dom/src/testing/baselineDrop.ts
packages/text-dom/src/testing/overlayDirection.ts
packages/text-dom/src/testing/overlayReady.ts
packages/text-dom/src/testing/textEditHarness.ts
packages/text-dom/src/textEditTypes.ts
packages/text-dom/src/useTextEdit.ts

<!-- done: 5 findings, files read: 7 -->
