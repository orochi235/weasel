## A stalled capture response can leave the lens waiting indefinitely
- where: packages/forge/src/shell/loupe/captureClient.ts:95 (createCaptureClient.take)
- scenario: Open a Pixels lens while the dev server is reachable, then have the connection stall during the capture POST or PNG download. The capture remains pending even though the separate status poll has a deadline. The capture should settle with a retryable failure so the lens can request a new image.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/captureClient.ts
- size: function
- cause: capture requests have no deadline or cancellation
- confidence: sure

## Live copies can change the original trial's clock
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:54 (StoryCopy)
- scenario: A timeline story uses the documented useTimeline().setSpan control in an effect when one of its args changes. Open a Live lens and compare that arg. The copy's effect calls override on the original trial's ClockHandle, so choosing a comparison can change the original timeline instead of leaving the copy a reader of that clock. The copy role only suppresses CSF reporting and does not intercept timeline writes.
- evidence: read
- severity: medium
- fix: packages/forge/src/timeline/context.ts
- size: design
- cause: the copy receives the writable trial clock handle
- confidence: sure

## Seeking a paused timeline leaves a stationary Pixels lens on the old frame
- where: packages/forge/src/shell/loupe/CaptureInputs.tsx:33 (CaptureInputs)
- scenario: Park a Pixels lens over the Playhead story, pause it, then seek with the trial transport while leaving the lens and its reticle alone. The published playhead getter reads the new time if asked, but a seek changes neither the clock handle nor any publish effect dependency. The Pixels source gets no input-change notification to recapture the paused frame. The same issue applies when pausing after a capture was taken while playing.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/CaptureInputs.tsx
- size: function
- cause: publication follows clock identity without following capture-relevant clock changes
- confidence: sure

## The DPR menu treats an unavailable Difference capture as Pixels
- where: packages/forge/src/shell/loupe/CompareMenu.tsx:139 (showsPixels)
- scenario: Run the workshop dev server without a capture browser, choose a comparison and switch the lens to Difference. The Pixels source object exists, so the compare menu enables its DPR rows. The lens itself resolves to no source and the comparison label says Pixels only. Both should use the same availability decision for the active Difference view.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/CompareMenu.tsx
- size: function
- cause: the Difference shortcut checks source presence instead of capture availability
- confidence: sure

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts

<!-- done: 4 findings, files read: 6 -->
