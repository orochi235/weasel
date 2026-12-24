## Selection and armed style disappear while an edit waits for a replacement container
- where: packages/text-dom/src/useTextEdit.ts:85 (useTextEdit)
- scenario: A host selects a word or arms bold at a caret, temporarily passes container: null during a container swap, and keeps its editing controls mounted. Cleanup clears the selection and pending style. The next effect recovers the carried edit but returns before republishing either, so the controls show node-wide style for a session that is still open and still holds its selection and armed style.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: public selection state tied to overlay teardown
- confidence: sure

## Bold and italic documentation promises a persistence path without a run writer
- where: packages/text-dom/src/textEditTypes.ts:129 (TextEditOptionsBase.setStyle)
- scenario: A plain-text integration with only setText selects a word and presses the bold shortcut. The overlay styles the word, but commit writes only the plain string and reopening loses the bold span. The documentation says bold and italic need neither of the stated writers, although scoped formatting still needs setRuns or onChange to survive a commit.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: line
- cause: run expressibility conflated with persistence
- confidence: sure

## Styling-only test harness reopens committed text from the original runs
- where: packages/text-dom/src/testing/textEditHarness.ts:149 (makeTrackingHarness)
- scenario: Extend the overlay style suite's existing tracking-harness edit-and-commit flow to reopen the same node and check its text or formatting. The first commit records the changed runs in runCommits, but both readers still read the constructor argument, so the reopened overlay silently loses the committed edit.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: commit log disconnected from harness read state
- confidence: sure

## Overlay readiness can return an overlay removed during its settling frames
- where: packages/text-dom/src/testing/overlayReady.ts:16 (overlayReady)
- scenario: A browser test awaits readiness while the host switches edits or moves the current edit to a replacement container. If the first overlay already reports loaded, the helper captures it, waits two frames, and returns it even if teardown removed it during that wait. The caller receives a detached element instead of the current settled editor or a readiness failure.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: no containment or identity check after waiting
- confidence: sure

## Files read

packages/text-dom/src/styleShortcuts.ts
packages/text-dom/src/testing/baselineDrop.ts
packages/text-dom/src/testing/overlayDirection.ts
packages/text-dom/src/testing/overlayReady.ts
packages/text-dom/src/testing/textEditHarness.ts
packages/text-dom/src/textEditTypes.ts
packages/text-dom/src/useTextEdit.ts
<!-- done: 4 findings, files read: 7 -->
