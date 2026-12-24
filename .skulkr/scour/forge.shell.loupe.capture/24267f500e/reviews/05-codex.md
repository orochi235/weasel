## The comparison label and menu disagree about DPR in Difference view
- where: packages/forge/src/shell/loupe/ForgeLoupe.tsx:92 (ForgeLoupe)
- scenario: Set a DPR comparison in Difference view, then lose access to the capture browser. LensChrome passes a null shown source with the failure, so the comparison label adds “Pixels only”. Reopen Compare and the DPR rows are still enabled, as intended by the menu's rule for Difference when a Pixels source exists. The label should use that same rule so a capture outage does not imply the DPR setting is inapplicable.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/CompareMenu.tsx, packages/labkit/src/loupe/lens/LensChrome.tsx, packages/labkit/src/loupe/sources/lensSource.ts
- size: function
- cause: label uses resolved source while the menu uses Difference settings
- confidence: sure

## A Live copy can stay at a clamped scroll position after its content grows
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:82 (AfterCommit)
- scenario: Aim a Live lens at a scrolled story whose content loads in a child component, after the main story has already loaded. The initial sync assigns the main scroll position to the still-short copy and the browser clamps it. When the copy's child adds the content from its own state update, its sibling AfterCommit does not run. A stationary lens can show the wrong rows until the main story scrolls again. The copy should retry the sync after its scrollable content grows.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/LiveCopies.tsx
- size: function
- cause: scroll sync is tied to a sibling commit
- confidence: likely

## Pixels capture can wait indefinitely for a stalled POST response
- where: packages/forge/src/shell/loupe/captureClient.ts:94 (createCaptureClient.take)
- scenario: Start a Pixels capture through a development proxy that stalls the POST or leaves its response body open. Status polls have a deadline, but the capture has none. A stationary lens with that payload retains the pending token and skips scheduling another request for the same key. The capture should settle with a timeout so the lens can surface the failure and allow a retry.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/captureClient.ts
- size: function
- cause: missing capture request deadline
- confidence: sure

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts

<!-- done: 3 findings, files read: 6 -->
