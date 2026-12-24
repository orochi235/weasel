## Overlay readiness can return an overlay that has already closed
- where: packages/text-dom/src/testing/overlayReady.ts:14 (overlayReady)
- scenario: Begin waiting with a loaded overlay in the host, then commit, cancel, or switch nodes during the two settling frames. The helper resolves with the detached original element, so a browser test can inspect stale geometry or dispatch to an element whose listeners have been removed. It should resolve only for an overlay still in the host after settling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readiness checked only before yielding
- confidence: sure

## The test harness collapses a backward selection
- where: packages/text-dom/src/testing/textEditHarness.ts:64 (selectChars)
- scenario: Select from offset 3 back to offset 1 in "abcd" to exercise a backward selection. Setting the DOM range end before its start collapses the range at 1, so the hook receives a caret instead of the "bc" selection with focus at 1. The same loss occurs through selectCharsAndSettle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ordered Range setters used for directional selection
- confidence: sure

## Atomic and split commit writers can be supplied together
- where: packages/text-dom/src/textEditTypes.ts:218 (TextEditWriters)
- scenario: Migrate a host with an existing setText and setRuns to onChange by spreading its existing options and adding the atomic writer. The resulting options typecheck, although writeEdit calls only onChange and silently drops the existing writers. The types can require an exclusive writer choice so this migration is checked at compile time.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayDraft.ts, packages/text-dom/src/useTextEdit.session.test.ts
- size: design
- cause: fallback writers allowed in the atomic writer variant
- confidence: sure

## An edit switch can close a newer session opened by the outgoing commit callback
- where: packages/text-dom/src/useTextEdit.ts:60 (startEdit)
- scenario: Edit A, change its text, then request B. The onChange for A synchronously starts C, for example to open a linked text field after saving. The commit helper preserves C when it sees the session changed, but the original startEdit resumes and unconditionally replaces C with B. This emits onStart(C) and onEnd(C) even though C ordinarily never gets an overlay. The outer switch should respect the session change made during its commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer switch ignores reentrant session changes
- confidence: sure

## The formatting controls can report a new base style while the overlay still uses the old one
- where: packages/text-dom/src/useTextEdit.ts:175 (shownStyle)
- scenario: Open an edit with normal node weight, then update the node to bold from the host and rerender while leaving the edit open, with a caret in text with no run weight override. effectiveStyle reads the latest getStyle and reports bold, but the overlay was dressed from the opening style and the effect does not reapply the new weight. The control and the text the user types should agree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live base style in controls and opening snapshot in overlay
- confidence: sure

## The draft API promises fields the configured commit writers can discard
- where: packages/text-dom/src/textEditTypes.ts:146 (TextEditOptionsBase.onInput)
- scenario: Open a plain-text node with setText and onInput, without setRuns or onChange. Select text and bold it. The draft has styled runs, so a host following the documented "what a commit would write now" contract can preview bold text. The commit persists only the string and the bold preview disappears. The contract should distinguish overlay state from the fields the configured writers persist.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlay snapshot described as persisted output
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
