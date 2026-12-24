## Overlay readiness can return an editor that closed during the settling frames
- where: packages/text-dom/src/testing/overlayReady.ts:13 (overlayReady)
- scenario: A test waits for readiness while the host switches edited nodes or moves the editor to another container. The helper finds a loaded overlay, waits two frames during which cleanup removes it, and returns that detached element. It should confirm the overlay still belongs to the host after waiting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readiness checked before asynchronous settling only
- confidence: sure

## The selection helper collapses backward selections
- where: packages/text-dom/src/testing/textEditHarness.ts:64 (selectChars)
- scenario: A test calls selectChars(overlay, 3, 1) on "abcd" to select "bc" with its focus at offset 1. Setting the Range end before its start collapses the range at offset 1, so a test of selection styling instead exercises pending caret styling. The helper should preserve both endpoints and their direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directed endpoints written into an ordered Range
- confidence: sure

## The pose's font-size instructions give the wrong size for screen-pixel text
- where: packages/text-dom/src/textEditTypes.ts:37 (TextEditScreenPose.fontSize)
- scenario: A host edits a label with style.fontSize of { px: 16 } at view scale 2. The documented formula treats the style as a number without zoom and calls for the world-unit style value with zoom. With zoom set to 2, using 16 for the stated style value renders 32px. The renderer's own caller in textEditScreenPose.ts resolves the screen length against the view scale first and supplies 8, which the overlay scales back to 16px. The instructions need to cover the supported screen-length variant.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pose contract assumes numeric font sizes
- confidence: sure

## Switching edits silently skips the commit of a session opened by the writer
- where: packages/text-dom/src/useTextEdit.ts:59 (startEdit)
- scenario: While editing A, a caller starts B. A's onChange opens C to advance to the next field after saving. The commit detects the new session and leaves C live, but the outer startEdit then replaces C with B directly. The host receives onStart(C) followed by onEnd(C) even though C never opened an overlay and had no opportunity to commit. The switch needs an explicit decision about which request wins when the commit callback starts another session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit switch continues after a reentrant session change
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
